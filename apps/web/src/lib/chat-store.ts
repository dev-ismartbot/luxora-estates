import {
  ChatPresentationSchema,
  ChatRequestSchema,
  PropertyCardSchema,
  z,
} from '@luxora/contracts';
import { ChatTransportError, readChatStream, type ChatEvent } from './chat-stream.ts';

const TurnSchema = z.strictObject({
  id: z.string().max(100),
  question: z.string().max(500),
  text: z.string().max(32000),
  properties: z.array(PropertyCardSchema).max(8),
  suggestions: z.array(z.string().max(300)).max(4),
  presentation: ChatPresentationSchema.optional(),
  outcome: z.enum(['complete', 'streaming', 'interrupted', 'error']),
  error: z.string().max(500).optional(),
});
export type ChatTurn = z.infer<typeof TurnSchema> & { fromHistory?: boolean };
const CacheSchema = z.strictObject({
  version: z.literal(1),
  transport: z.literal('first-party').optional(),
  owner: z.string(),
  turns: z.array(TurnSchema).max(20),
  criteria: z.array(z.string().max(200)).max(24).default([]),
  sessionToken: z.string().max(4096).optional(),
  contextExpiresAt: z.iso.datetime().optional(),
});
export type ChatSnapshot = {
  owner: string | null;
  ready: boolean;
  turns: ChatTurn[];
  draft: string;
  busy: boolean;
  status: string;
  notice: string;
  announcement: string;
  criteria: string[];
  sessionToken?: string;
  contextExpiresAt?: string;
};
export const emptyChatSnapshot: ChatSnapshot = {
  owner: null,
  ready: false,
  turns: [],
  draft: '',
  busy: false,
  status: '',
  notice: '',
  announcement: '',
  criteria: [],
};
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function createChatStore(options: {
  request: (
    body: { message: string; sessionToken?: string; requestId?: string },
    signal: AbortSignal,
  ) => Promise<Response>;
  storage: () => Storage;
  transport?: 'first-party';
  timeoutMs?: number;
  now?: () => number;
  id?: () => string;
}) {
  let state = emptyChatSnapshot;
  const listeners = new Set<() => void>();
  const now = options.now ?? Date.now;
  let serial = 0;
  let active: AbortController | undefined;
  const key = (owner: string) => `luxora:chat:${owner}`;
  const publish = (patch: Partial<ChatSnapshot>) => {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  };
  const persist = () => {
    if (!state.owner) return;
    try {
      const value = CacheSchema.parse({
        version: 1,
        ...(options.transport ? { transport: options.transport } : {}),
        owner: state.owner,
        turns: state.turns.slice(-20).map(({ fromHistory: _fromHistory, ...turn }) => turn),
        criteria: state.criteria,
        sessionToken: state.sessionToken,
        contextExpiresAt: state.contextExpiresAt,
      });
      options.storage().setItem(key(state.owner), JSON.stringify(value));
    } catch {
      /* Storage denial/quota must not break an active conversation. */
    }
  };
  const changeTurn = (id: string, update: (turn: ChatTurn) => ChatTurn) =>
    publish({ turns: state.turns.map((turn) => (turn.id === id ? update(turn) : turn)) });
  const expire = () =>
    Boolean(state.contextExpiresAt && new Date(state.contextExpiresAt).getTime() <= now());
  function setOwner(owner: string) {
    if (state.owner === owner && state.ready) return;
    serial++;
    active?.abort();
    active = undefined;
    if (state.owner) {
      try {
        options.storage().removeItem(key(state.owner));
      } catch {
        /* Restricted storage. */
      }
    }
    try {
      const priorOwner = options.storage().getItem('luxora:chat:owner');
      if (priorOwner && priorOwner !== owner) options.storage().removeItem(key(priorOwner));
      options.storage().setItem('luxora:chat:owner', owner);
    } catch {
      /* Restricted storage. */
    }
    let patch: Partial<ChatSnapshot> = {};
    try {
      const raw = options.storage().getItem(key(owner));
      if (raw && raw.length <= 2_000_000) {
        const cached = CacheSchema.parse(JSON.parse(raw));
        if (owner === 'visitor' && options.transport && cached.transport !== options.transport)
          throw new Error('The cached conversation belongs to an earlier chat transport.');
        if (cached.owner === owner) {
          patch = {
            turns: cached.turns.map((turn) => ({
              ...turn,
              fromHistory: true,
              ...(turn.outcome === 'streaming'
                ? {
                    outcome: 'interrupted' as const,
                    error: 'This response was interrupted. You can resend the message.',
                  }
                : {}),
            })),
            sessionToken: cached.sessionToken,
            contextExpiresAt: cached.contextExpiresAt,
            criteria: cached.criteria,
          };
        }
      }
    } catch {
      try {
        options.storage().removeItem(key(owner));
      } catch {
        /* Restricted storage. */
      }
    }
    state = { ...emptyChatSnapshot, ...patch, owner, ready: true };
    if (expire()) {
      state.sessionToken = undefined;
      state.contextExpiresAt = undefined;
      state.notice = 'Earlier search context has expired. Your next message starts a new search.';
    }
    publish({});
  }
  async function send(input = state.draft, retryId?: string) {
    if (state.busy || !state.ready) return;
    const parsed = ChatRequestSchema.safeParse({ message: input });
    if (!parsed.success) {
      publish({ notice: 'Enter a message between 1 and 500 characters.' });
      return;
    }
    const message = parsed.data.message,
      owner = state.owner,
      generation = ++serial;
    if (expire())
      publish({
        sessionToken: undefined,
        contextExpiresAt: undefined,
        notice: 'Earlier search context has expired. This message starts a new search.',
      });
    const sentToken = state.sessionToken;
    const id = retryId ?? options.id?.() ?? `turn-${now()}-${generation}`;
    const turn: ChatTurn = {
      id,
      question: message,
      text: '',
      properties: [],
      suggestions: [],
      outcome: 'streaming',
    };
    publish({
      turns: retryId
        ? state.turns.map((item) => (item.id === id ? turn : item))
        : [...state.turns, turn].slice(-20),
      draft: retryId && state.draft !== message ? state.draft : '',
      busy: true,
      status: 'Connecting to your advisor…',
      announcement: 'Your message has been sent.',
    });
    persist();
    const abort = new AbortController();
    active = abort;
    let timedOut = false,
      serverFailure = '';
    const timer = setTimeout(() => {
      timedOut = true;
      abort.abort();
    }, options.timeoutMs ?? 100_000);
    const current = () => serial === generation && state.owner === owner;
    function onEvent(value: ChatEvent) {
      if (!current()) return;
      if (value.event === 'session') {
        const changed = Boolean(sentToken && value.data.sessionToken !== sentToken);
        publish({
          sessionToken: value.data.sessionToken,
          contextExpiresAt: value.data.contextExpiresAt,
          ...(changed
            ? { notice: 'The previous search context expired. This response starts a new search.' }
            : {}),
        });
        persist();
      } else if (value.event === 'criteria') publish({ criteria: value.data.items });
      else if (value.event === 'status')
        publish({ status: value.data.message, announcement: value.data.message });
      else if (value.event === 'presentation')
        changeTurn(id, (turn) => ({ ...turn, presentation: value.data }));
      else if (value.event === 'properties')
        changeTurn(id, (turn) => ({ ...turn, properties: value.data.items }));
      else if (value.event === 'delta')
        changeTurn(id, (turn) => ({ ...turn, text: turn.text + value.data.text }));
      else if (value.event === 'suggestions')
        changeTurn(id, (turn) => ({ ...turn, suggestions: value.data.items }));
      else if (value.event === 'error')
        serverFailure =
          value.data.code === 'CHAT_RATE_LIMITED'
            ? 'The AI provider is busy or its request allowance has been reached. Please wait before trying again.'
            : value.data.code === 'CHAT_UNAVAILABLE'
              ? 'The advisor is temporarily unavailable. Please try again later.'
              : value.data.code === 'CHAT_TIMEOUT'
                ? 'The advisor took too long. You can resend your message.'
                : 'The advisor could not finish. You can resend your message.';
      else if (value.event === 'done' && value.data.outcome === 'error' && !serverFailure)
        serverFailure = 'The advisor could not finish. You can resend your message.';
    }
    try {
      const response = await options.request(
        { message, requestId: id, ...(sentToken ? { sessionToken: sentToken } : {}) },
        abort.signal,
      );
      await readChatStream(response, onEvent, abort.signal);
      if (!current()) return;
      if (serverFailure) throw new ChatTransportError(serverFailure);
      changeTurn(id, (turn) => ({ ...turn, outcome: 'complete' }));
      const completed = state.turns.find((turn) => turn.id === id);
      publish({
        announcement: `Advisor response ready. ${completed?.properties.length ?? 0} properties. ${completed?.presentation ? (completed.presentation.kind === 'compare' ? 'Comparison ready.' : 'Listing cards ready.') : (completed?.text.slice(0, 1500) ?? '')}`,
      });
    } catch (error) {
      if (!current()) return;
      const message = timedOut
        ? 'The response timed out after 100 seconds. You can resend your message.'
        : abort.signal.aborted
          ? 'Response stopped. The server may have completed the turn. You can resend your message.'
          : error instanceof ChatTransportError
            ? error.message
            : 'The connection was interrupted. Check your connection, then resend your message.';
      const expired = error instanceof ChatTransportError && error.status === 401;
      changeTurn(id, (turn) => ({
        ...turn,
        outcome: abort.signal.aborted ? 'interrupted' : 'error',
        error: message,
      }));
      publish({
        draft: state.draft || parsed.data.message,
        announcement: message,
        ...(expired
          ? {
              sessionToken: undefined,
              contextExpiresAt: undefined,
              notice: 'Start a new conversation to reset the expired session.',
            }
          : {}),
      });
    } finally {
      clearTimeout(timer);
      if (current()) {
        active = undefined;
        publish({ busy: false, status: '' });
        persist();
      }
    }
  }
  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => state,
    setOwner,
    setDraft: (draft: string) => publish({ draft }),
    send,
    retry: () => {
      const last = state.turns.at(-1);
      if (last && last.outcome !== 'complete') return send(last.question, last.id);
    },
    stop: () => active?.abort(),
    reset: () => {
      serial++;
      active?.abort();
      active = undefined;
      publish({
        turns: [],
        criteria: [],
        draft: '',
        busy: false,
        status: '',
        sessionToken: undefined,
        contextExpiresAt: undefined,
        notice: 'New conversation. Tell me what you’re looking for.',
        announcement: 'New conversation started.',
      });
      persist();
    },
    dispose: () => {
      serial++;
      active?.abort();
      listeners.clear();
    },
  };
}

export function chatWhatsAppUrl(
  phone: string,
  property: { id: string; title: string },
  origin: string,
) {
  const digits = phone.replace(/\D/g, '');
  if (!/^\d{7,15}$/.test(digits)) return null;
  const link = new URL(`/property/${property.id}`, origin);
  return `https://wa.me/${digits}?text=${encodeURIComponent(`I am interested in ${property.title}: ${link.toString()}`)}`;
}
