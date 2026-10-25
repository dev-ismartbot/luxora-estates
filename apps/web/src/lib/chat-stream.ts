import { ChatEventSchemas, type ChatEventName, type z } from '@luxora/contracts';

export type ChatEvent = {
  [K in ChatEventName]: { event: K; data: z.infer<(typeof ChatEventSchemas)[K]> };
}[ChatEventName];
export class ChatTransportError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

export function createChatRequest(options: {
  baseUrl: string;
  endpoint?: string;
  getSession: () => { accessToken: string; user: { id: string } } | null;
  refresh: () => Promise<unknown>;
  fetcher?: typeof fetch;
}) {
  const fetcher = options.fetcher ?? fetch;
  return async (
    body: { message: string; sessionToken?: string; requestId?: string },
    signal: AbortSignal,
  ) => {
    const owner = options.getSession()?.user.id;
    const send = () => {
      const current = options.getSession();
      return fetcher(options.endpoint ?? `${options.baseUrl}/rag/recommend`, {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        signal,
        headers: {
          Accept: 'text/event-stream',
          'Content-Type': 'application/json',
          ...(current ? { Authorization: `Bearer ${current.accessToken}` } : {}),
        },
        body: JSON.stringify(body),
      });
    };
    let response = await send();
    if (response.status === 401 && owner && options.getSession()?.user.id === owner) {
      await response.body?.cancel();
      signal.throwIfAborted();
      await options.refresh();
      signal.throwIfAborted();
      if (options.getSession()?.user.id !== owner)
        throw new ChatTransportError('Your account changed. Start a new conversation.', 401);
      response = await send();
    }
    return response;
  };
}

// POST SSE needs fetch rather than EventSource so cookies, bearer auth and cancellation share one request.
export async function readChatStream(
  response: Response,
  onEvent: (event: ChatEvent) => void,
  signal: AbortSignal,
) {
  if (!response.ok) {
    await response.body?.cancel();
    const messages: Record<number, string> = {
      401: 'This conversation has expired or your account changed. Start a new conversation.',
      409: 'Another response is still being prepared. Wait a moment before resending.',
      429: 'Too many requests. Please wait a minute before trying again.',
      503: 'The advisor is temporarily unavailable. Please try again later.',
    };
    throw new ChatTransportError(
      messages[response.status] ?? 'The advisor could not complete your request. Please try again.',
      response.status,
    );
  }
  if (
    !response.headers.get('content-type')?.toLowerCase().startsWith('text/event-stream') ||
    !response.body
  )
    throw new ChatTransportError('The advisor returned an unexpected response. Please try again.');
  const reader = response.body.getReader();
  const cancel = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal.addEventListener('abort', cancel, { once: true });
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let line = '',
    eventName = '',
    data: string[] = [],
    bytes = 0,
    done = false,
    failed = false,
    sawSession = false,
    answerLength = 0;
  const dispatch = () => {
    if (!data.length) {
      eventName = '';
      return;
    }
    if (done) throw new ChatTransportError('The response continued after completion.');
    if (!Object.hasOwn(ChatEventSchemas, eventName))
      throw new ChatTransportError('The advisor sent an unsupported response.');
    const event = eventName as ChatEventName;
    const parsed = ChatEventSchemas[event].safeParse(JSON.parse(data.join('\n')));
    if (!parsed.success) throw new ChatTransportError('The advisor sent an invalid response.');
    const value = { event, data: parsed.data } as ChatEvent;
    if (value.event === 'session') sawSession = true;
    else if (!sawSession && value.event !== 'error' && value.event !== 'done')
      throw new ChatTransportError('The conversation could not be verified.');
    if (value.event === 'delta') {
      answerLength += value.data.text.length;
      if (answerLength > 32000)
        throw new ChatTransportError('The response exceeded its display limit.');
    }
    if (value.event === 'error') failed = true;
    if (value.event === 'done') {
      done = true;
      if (value.data.outcome === 'success' && (failed || !sawSession || !answerLength))
        throw new ChatTransportError('The response did not complete successfully.');
    }
    onEvent(value);
    eventName = '';
    data = [];
  };
  const acceptLine = () => {
    if (line === '') dispatch();
    else if (!line.startsWith(':')) {
      const colon = line.indexOf(':');
      const field = colon < 0 ? line : line.slice(0, colon);
      let value = colon < 0 ? '' : line.slice(colon + 1);
      if (value.startsWith(' ')) value = value.slice(1);
      if (field === 'event') eventName = value;
      else if (field === 'data') data.push(value);
    }
    line = '';
  };
  let previousCR = false;
  try {
    while (!done) {
      signal.throwIfAborted();
      const part = await reader.read();
      signal.throwIfAborted();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > 2_000_000)
        throw new ChatTransportError('The response exceeded its display limit.');
      for (const character of decoder.decode(part.value, { stream: true })) {
        if (character === '\n' && previousCR) {
          previousCR = false;
          continue;
        }
        previousCR = character === '\r';
        if (character === '\r' || character === '\n') acceptLine();
        else line += character;
        if (line.length > 262144)
          throw new ChatTransportError('The response exceeded its display limit.');
      }
    }
    if (!done)
      throw new ChatTransportError(
        'The connection ended before the response completed. You can resend your message.',
      );
  } finally {
    signal.removeEventListener('abort', cancel);
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
