import { Inject, Injectable } from '@nestjs/common';
import {
  ChatFiltersSchema,
  ChatPlanSchema,
  type ChatEmit,
  type PropertyDetail,
} from '@luxora/contracts';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';
import { ChatSessions, type ChatTurn } from './chat.sessions.js';
import { ChatProvider } from './chat.provider.js';
import { ChatInventory, cardFromDetail } from './chat.inventory.js';
import {
  emptyFilters,
  filterConflict,
  localPlan,
  mergeFilters,
  ruleResponse,
} from './chat.interpretation.js';

export function factualAnswer(items: PropertyDetail[], intent: string, message: string) {
  if (!items.length)
    return 'No available listings match all of those requirements. I have kept your filters. You can change the budget, city, property type or required amenities.';
  const facts = items.map((p, index) => {
    const label = (value: string, limit = 120) => JSON.stringify(value.slice(0, limit));
    const price = p.price;
    const priceText =
      !price || price.mode === 'contact'
        ? 'Price: contact the builder'
        : price.mode === 'range'
          ? `Price range: ${price.currency} ${price.minimum}–${price.maximum}`
          : `${price.mode === 'starting' ? 'Starting price' : 'Price'}: ${price.currency} ${price.amount}`;
    return `${index + 1}. ${label(p.title, 160)} — ${label(p.city)}, ${label(p.country)}. ${p.bedrooms} bedrooms, ${p.bathrooms} bathrooms. ${priceText}.${
      intent === 'details' || intent === 'compare'
        ? ` Recorded amenities: ${
            p.features.length
              ? p.features
                  .slice(0, 12)
                  .map((v) => label(v, 80))
                  .join(', ')
              : 'not provided'
          }.${p.features.length > 12 ? ' See the property page for the full amenity list.' : ''}`
        : ''
    }`;
  });
  const missingFact =
    /\b(area|sq\.?\s*ft|square feet|construction|completion|furnished|rera|school|distance|commute|returns?|yield|sea view|ocean view)\b/i.test(
      message,
    )
      ? '\nThat additional detail is not verified in the structured listing data. Please confirm it with the builder.'
      : '';
  const caveat = items.some((p) => p.price?.mode === 'starting' || p.price?.mode === 'range')
    ? '\nFor starting and range prices, budget matching uses the stated lower amount; confirm the price of the specific unit with the builder.'
    : '';
  return `${intent === 'compare' ? 'Here is a comparison using recorded listing facts:' : intent === 'details' ? 'Here are the recorded details:' : `I found ${items.length} available ${items.length === 1 ? 'listing' : 'listings'} matching your filters:`}\n${facts.join('\n')}${missingFact}${caveat}`;
}

@Injectable()
export class ChatService {
  constructor(
    @Inject(ApiConfig) private readonly config: ApiConfig,
    @Inject(ChatSessions) private readonly sessions: ChatSessions,
    @Inject(ChatInventory) private readonly inventory: ChatInventory,
    @Inject(ChatProvider) private readonly provider: ChatProvider,
  ) {}
  readiness() {
    const env = this.config.values;
    return {
      configured: this.sessions.configured() && Boolean(env.DATABASE_URL),
      providerConfigured: this.provider.configured(),
      provider: env.CHAT_PROVIDER,
      model: env.CHAT_PROVIDER === 'groq' ? env.GROQ_MODEL : env.OLLAMA_MODEL,
    };
  }
  async run(turn: ChatTurn, message: string, emit: ChatEmit, signal: AbortSignal) {
    let filters = ChatFiltersSchema.parse(turn.state.filters);
    let answer = '';
    let items: PropertyDetail[] = [];
    let focus = turn.state.focusIds;
    let reset = false;
    let recordResults = false;
    let suggestions: string[] = [];
    let calls = 0;
    const modelCall = async <T>(work: () => Promise<T>) => {
      signal.throwIfAborted();
      if (++calls > this.config.values.CHAT_MODEL_CALL_LIMIT) throw new Error('model call limit');
      const value = await work();
      signal.throwIfAborted();
      return value;
    };
    signal.throwIfAborted();
    await emit('session', {
      sessionToken: turn.token,
      contextExpiresAt: turn.state.contextExpiresAt.toISOString(),
    });
    const rule = ruleResponse(message);
    if (rule) {
      answer = rule.text;
      reset = Boolean(rule.reset);
      if (reset) {
        filters = emptyFilters();
        focus = [];
      }
    } else {
      await emit('status', {
        code: 'interpreting',
        message: 'Understanding your property request…',
      });
      const locations = await this.inventory.locations();
      signal.throwIfAborted();
      let plan = localPlan(message, locations, filters);
      const interpretedLocally = Boolean(plan);
      if (!plan) {
        if (!this.provider.configured()) {
          throw new ApiException('DEPENDENCY_UNAVAILABLE');
        } else
          plan = ChatPlanSchema.parse(
            await modelCall(() =>
              this.provider.plan(message, filters, turn.state.messages, signal),
            ),
          );
      }
      if (plan) {
        if (plan.intent === 'unrelated')
          answer =
            'I can help with property searches and real estate questions. Which city or property topic would you like to explore?';
        else if (plan.intent === 'clarify')
          answer =
            interpretedLocally && plan.question
              ? plan.question
              : 'Please clarify your city, budget or requirement so I can search accurately.';
        else if (plan.intent === 'general') {
          await emit('status', { code: 'answering', message: 'Preparing real estate guidance…' });
          answer = await modelCall(() =>
            this.provider.general(message, turn.state.messages, signal),
          );
        } else {
          const isReference = ['details', 'compare', 'similar'].includes(plan.intent);
          if (isReference) {
            const last = turn.state.resultHistory.at(-1)?.propertyIds ?? [];
            const refs = plan.references.length
              ? plan.references.map((n) => last[n - 1]).filter((id): id is string => Boolean(id))
              : focus;
            if (
              (plan.references.length && refs.length !== plan.references.length) ||
              !refs.length ||
              (plan.intent === 'compare' && refs.length !== 2)
            )
              answer =
                'Please identify the property using its number in the most recent results. Choose two numbers for a comparison.';
            else {
              items = await this.inventory.details(refs);
              signal.throwIfAborted();
              if (items.length !== refs.length) {
                answer =
                  'One of those listings is no longer available. Please start a fresh search to see current options.';
                items = [];
              } else {
                if (plan.intent === 'similar') {
                  const selected = items[0]!;
                  const next = mergeFilters(
                    {
                      ...filters,
                      city: selected.city,
                      country: selected.country,
                      propertyType: selected.propertyType,
                      listingType:
                        selected.listingType === 'rent' ? ('rent' as const) : ('sale' as const),
                    },
                    plan,
                  );
                  const conflict =
                    filterConflict(next) ??
                    (await this.inventory.validateLocation(next, locations)) ??
                    (await this.inventory.validateAmenities(next));
                  if (conflict) {
                    answer = conflict;
                    items = [];
                  } else {
                    items = await this.inventory.search(next, refs);
                    filters = next;
                  }
                }
                if (!answer) {
                  focus = refs.slice(0, 2);
                  recordResults = true;
                }
              }
            }
          } else {
            const merged = mergeFilters(filters, plan);
            const conflict =
              filterConflict(merged) ??
              (await this.inventory.validateLocation(merged, locations)) ??
              (await this.inventory.validateAmenities(merged));
            if (conflict) answer = conflict;
            else {
              await emit('status', {
                code: 'searching',
                message: 'Checking available listings and your requirements…',
              });
              items = await this.inventory.search(merged);
              filters = merged;
              focus = [];
              recordResults = true;
            }
          }
          signal.throwIfAborted();
          if (!answer) {
            // A fresh public-visibility query runs immediately before serialization/streaming.
            items = await this.inventory.recheck(items);
            signal.throwIfAborted();
            await emit('properties', { items: items.map(cardFromDetail) });
            answer = factualAnswer(items, plan.intent, message);
            suggestions = items.length
              ? [
                  'Show details for the first property',
                  ...(items.length > 1 ? ['Compare the first and second properties'] : []),
                  'New search',
                ]
              : locations
                  .filter((v) => v.city !== filters.city)
                  .slice(0, 2)
                  .map((v) => `Find properties in ${v.city}, ${v.country}`)
                  .filter((v) => v.length <= 300);
          }
        }
      }
    }
    signal.throwIfAborted();
    const expiresAt = await this.sessions.save(
      turn,
      message,
      answer,
      filters,
      items.map((v) => v.id),
      focus,
      reset,
      recordResults,
    );
    signal.throwIfAborted();
    await emit('session', { sessionToken: turn.token, contextExpiresAt: expiresAt.toISOString() });
    // Facts are rendered from verified records, never streamed directly from model-generated listing prose.
    for (const text of answer.match(/[\s\S]{1,240}/g) ?? []) {
      signal.throwIfAborted();
      await emit('delta', { text });
    }
    await emit('suggestions', { items: suggestions });
    await emit('done', { outcome: 'success' });
  }
}
