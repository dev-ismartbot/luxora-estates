import { Inject, Injectable } from '@nestjs/common';
import {
  ChatFiltersSchema,
  ChatPlanSchema,
  type ChatEmit,
  type ChatFilters,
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
  startsNewSearch,
  amenity,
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
    const area = p.specifications?.areas
      .map((a) => `${a.amount} ${a.unit} (${a.basis.replaceAll('_', ' ')})`)
      .join(', ');
    const provenance = p.builder.company || p.builder.name;
    return `${index + 1}. ${label(p.title, 160)} — ${label(p.city)}, ${label(p.country)}. ${p.bedrooms} bedrooms, ${p.bathrooms} bathrooms. ${priceText}. Listed by ${label(provenance)}.${area ? ` Recorded area: ${area}.` : ''}${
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
    /\b(construction|completion|furnished|rera|school|distance|commute|returns?|yield|sea view|ocean view)\b/i.test(
      message,
    )
      ? '\nThat additional detail is not verified in the structured listing data. Please confirm it with the builder.'
      : '';
  const caveat = items.some((p) => p.price?.mode === 'starting' || p.price?.mode === 'range')
    ? '\nFor starting and range prices, budget matching uses the stated lower amount; confirm the price of the specific unit with the builder.'
    : '';
  return `${intent === 'compare' ? 'Here is a comparison using recorded listing facts:' : intent === 'details' ? 'Here are the recorded details:' : `I found ${items.length} available ${items.length === 1 ? 'listing' : 'listings'} matching your filters:`}\n${facts.join('\n')}${missingFact}${caveat}`;
}

export function searchCriteria(filters: ChatFilters) {
  const labels: string[] = [];
  if (filters.city || filters.country)
    labels.push([filters.city, filters.country].filter(Boolean).join(', '));
  if (filters.propertyType) labels.push(filters.propertyType);
  if (filters.listingType) labels.push(filters.listingType === 'sale' ? 'For sale' : 'For rent');
  if (filters.company) labels.push('Company: ' + filters.company);
  if (filters.minBedrooms !== undefined || filters.maxBedrooms !== undefined)
    labels.push('Bedrooms: ' + (filters.minBedrooms ?? '0') + '–' + (filters.maxBedrooms ?? 'any'));
  if (filters.minBathrooms !== undefined || filters.maxBathrooms !== undefined)
    labels.push(
      'Bathrooms: ' + (filters.minBathrooms ?? '0') + '–' + (filters.maxBathrooms ?? 'any'),
    );
  if (filters.minPriceInr || filters.maxPriceInr)
    labels.push(
      'Budget: ' +
        (filters.budgetCurrency ?? 'INR') +
        ' ' +
        (filters.minPriceInr ?? '0') +
        '–' +
        (filters.maxPriceInr ?? 'any'),
    );
  if (filters.minArea || filters.maxArea)
    labels.push(
      'Area: ' +
        (filters.minArea ?? '0') +
        '–' +
        (filters.maxArea ?? 'any') +
        ' ' +
        (filters.areaUnit ?? '?') +
        ' (' +
        (filters.areaBasis ?? '?') +
        ')',
    );
  for (const category of ['required', 'preferred', 'excluded'] as const)
    if (filters[category].length) labels.push(category + ': ' + filters[category].join(', '));
  if (filters.sort) labels.push('Sort: ' + filters.sort.replaceAll('_', ' '));
  return labels.map((v) => v.slice(0, 200)).slice(0, 24);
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
  async run(
    turn: ChatTurn,
    message: string,
    emit: ChatEmit,
    signal: AbortSignal,
    requestId?: string,
  ) {
    let filters = ChatFiltersSchema.parse(turn.state.filters);
    let pending = turn.state.locality.pending
      ? ChatFiltersSchema.parse(turn.state.locality.pending)
      : undefined;
    const freshSearch = startsNewSearch(message);
    let unsupportedTravel = !freshSearch && Boolean(turn.state.locality.unsupportedTravel);
    const travelRequest =
      /\b(?:within|near|minutes? from|walking distance|commute)\b.*\b(?:airport|minutes?|station|school|office)\b|\bairport\b.*\bminutes?\b/i.test(
        message,
      );
    if (travelRequest) unsupportedTravel = true;
    const workingFilters = freshSearch
      ? emptyFilters()
      : pending
        ? ChatFiltersSchema.parse(pending)
        : filters;
    let seenIds = turn.state.locality.seenIds ?? [];
    let answer = '';
    let items: PropertyDetail[] = [];
    let focus = turn.state.focusIds;
    let reset = false;
    let recordResults = false;
    let suggestions: string[] = [];
    let calls = 0;
    const search = async (criteria: ChatFilters, excluded: string[] = []) => {
      try {
        return await this.inventory.search(criteria, excluded);
      } catch (error) {
        if (!(error instanceof Error) || error.message !== 'chat_fx_unavailable') throw error;
        answer =
          'Currency conversion is temporarily unavailable, so I could not verify your budget accurately. Your requirements are kept. Try again later, or remove the budget filter to browse original listing prices.';
        return [];
      }
    };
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
    if (requestId && turn.state.locality.lastRequestId === requestId) {
      const previous = turn.state.messages.at(-2);
      if (previous?.content !== message) throw new ApiException('CONFLICT');
      const ids = turn.state.locality.lastResultIds ?? [];
      const fresh = ids.length ? await this.inventory.details(ids) : [];
      const text = ids.length
        ? factualAnswer(fresh, 'details', message)
        : (turn.state.messages.at(-1)?.content ?? '');
      if (fresh.length) {
        await emit('presentation', { kind: 'details', matches: [], details: fresh, notes: [] });
        await emit('properties', { items: fresh.map(cardFromDetail) });
      }
      await emit('delta', { text });
      await emit('criteria', { items: searchCriteria(filters) });
      await emit('suggestions', { items: ['New search'] });
      await emit('done', { outcome: 'success' });
      return;
    }
    const rule =
      travelRequest ||
      (unsupportedTravel && !/^(new search|reset|start over)$/i.test(message.trim()))
        ? {
            text: 'I cannot verify airport proximity or travel times from the recorded listing data. I will not treat general city results as meeting a travel-time requirement. To browse without that requirement, start an explicit search such as “Find properties in Hyderabad”.',
            reset: travelRequest,
          }
        : ruleResponse(message);
    if (rule) {
      answer = rule.text;
      reset = Boolean(rule.reset);
      if (reset) {
        filters = emptyFilters();
        focus = [];
        pending = undefined;
        seenIds = [];
        if (!travelRequest) unsupportedTravel = false;
      }
    } else {
      await emit('status', {
        code: 'interpreting',
        message: 'Understanding your property request…',
      });
      const locations = await this.inventory.locations();
      signal.throwIfAborted();
      const exactIds = await this.inventory.exactTitleIds(message);
      let plan = exactIds.length
        ? ChatPlanSchema.parse(
            exactIds.length === 1
              ? { intent: 'details', filters: {} }
              : {
                  intent: 'clarify',
                  filters: {},
                  question:
                    'More than one available property has that exact title. Which city or builder do you mean?',
                },
          )
        : localPlan(message, locations, workingFilters);

      if (!plan) {
        if (!this.provider.configured()) {
          throw new ApiException('DEPENDENCY_UNAVAILABLE');
        } else
          plan = ChatPlanSchema.parse(
            await modelCall(() =>
              this.provider.plan(message, workingFilters, turn.state.messages, signal),
            ),
          );
      }
      if (plan) {
        if (plan.intent === 'unrelated')
          answer =
            'I can help with property searches and real estate questions. Which city or property topic would you like to explore?';
        else if (plan.intent === 'clarify') {
          pending = mergeFilters(workingFilters, plan);
          answer =
            plan.question ||
            'Please clarify your city, budget or requirement so I can search accurately.';
        } else if (plan.intent === 'general') {
          await emit('status', { code: 'answering', message: 'Preparing real estate guidance…' });
          answer = await modelCall(() =>
            this.provider.general(message, turn.state.messages, signal),
          );
        } else {
          const isReference = ['details', 'compare', 'similar'].includes(plan.intent);
          if (isReference) {
            const last = turn.state.resultHistory.at(-1)?.propertyIds ?? [];
            const refs =
              exactIds.length === 1
                ? exactIds
                : plan.references.length
                  ? plan.references
                      .map((n) => last[n - 1])
                      .filter((id): id is string => Boolean(id))
                  : focus;
            if (
              (plan.references.length && refs.length !== plan.references.length) ||
              !refs.length ||
              (plan.intent === 'compare' && refs.length !== 2)
            )
              answer = !last.length
                ? 'There are no property results to refer to yet. Run a property search first, then choose a result number.'
                : plan.intent === 'compare'
                  ? 'Choose two numbers from the most recent property results to compare.'
                  : 'Choose a property number from the most recent results.';
            else {
              items = await this.inventory.details(refs);
              signal.throwIfAborted();
              if (items.length !== refs.length) {
                answer =
                  'One of those listings is no longer available. Please start a fresh search to see current options.';
                items = [];
              } else {
                if (exactIds.length === 1) {
                  // Explicit title lookup starts a detail context, not an old search-filter match.
                  filters = emptyFilters();
                  pending = undefined;
                  seenIds = [];
                  unsupportedTravel = false;
                }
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
                    items = await search(next, refs);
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
            const merged = mergeFilters(workingFilters, plan);
            const conflict =
              filterConflict(merged) ??
              (await this.inventory.validateLocation(merged, locations)) ??
              (await this.inventory.validateAmenities(merged));
            if (conflict) {
              answer = conflict;
              pending = merged;
            } else {
              await emit('status', {
                code: 'searching',
                message: 'Checking available listings and your requirements…',
              });
              const seen =
                plan.intent === 'more'
                  ? seenIds.length
                    ? seenIds
                    : [...new Set(turn.state.resultHistory.flatMap((v) => v.propertyIds))]
                  : [];
              if (seen.length >= 256) {
                answer =
                  'You have reached the end of this result window. Refine your search to explore more listings.';
              } else items = await search(merged, seen);
              seenIds = [...seen, ...items.map((item) => item.id)];
              filters = merged;
              pending = undefined;
              focus = [];
              recordResults = true;
            }
          }
          signal.throwIfAborted();
          if (!answer) {
            // A fresh public-visibility query runs immediately before serialization/streaming.
            items = await this.inventory.recheck(items);
            signal.throwIfAborted();
            await emit('presentation', {
              kind:
                plan.intent === 'compare'
                  ? 'compare'
                  : plan.intent === 'details'
                    ? 'details'
                    : 'search',
              details: items,
              matches: items.map((item) => ({
                propertyId: item.id,
                labels: [
                  ...filters.required.map((name) => `Required: ${name}`),
                  ...filters.preferred.map(
                    (name) =>
                      `${name}: ${item.features.some((feature) => amenity(feature) === amenity(name)) ? 'preferred match' : 'not recorded'}`,
                  ),
                ].slice(0, 12),
              })),
              notes: items.some((p) => p.price?.mode === 'starting' || p.price?.mode === 'range')
                ? [
                    'Starting and range prices use the lower listed amount for budget matching. Confirm the specific unit price with the builder.',
                  ]
                : [],
            });
            await emit('properties', { items: items.map(cardFromDetail) });
            answer = factualAnswer(items, plan.intent, message);
            answer += await this.inventory.conversionNote(filters, items);
            suggestions = items.length
              ? [
                  'Show details for the first property',
                  ...(items.length > 1 ? ['Compare the first and second properties'] : []),
                  ...(items.length === 8 ? ['Show more'] : []),
                  'New search',
                ]
              : [...new Map(locations.map((v) => [v.city + ':' + v.country, v])).values()]
                  .filter((v) => v.city !== filters.city)
                  .slice(0, 2)
                  .map((v) => `Find properties in ${v.city}, ${v.country}`)
                  .filter((v) => v.length <= 300);
          }
        }
      }
    }
    if (!items.length && !suggestions.length && !rule) {
      if (/measurement basis/.test(answer))
        suggestions = ['carpet', 'built up', 'saleable', 'plot'];
      else if (/one city/.test(answer))
        suggestions = [
          ...new Set(
            (await this.inventory.locations())
              .filter((v) => message.toLowerCase().includes(v.city.toLowerCase()))
              .map((v) => v.city),
          ),
        ].slice(0, 3);
      else if (/Currency conversion/.test(answer)) suggestions = ['Remove budget', 'New search'];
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
      pending,
      requestId,
      seenIds,
      unsupportedTravel,
    );
    signal.throwIfAborted();
    await emit('session', { sessionToken: turn.token, contextExpiresAt: expiresAt.toISOString() });
    // Facts are rendered from verified records, never streamed directly from model-generated listing prose.
    for (const text of answer.match(/[\s\S]{1,240}/g) ?? []) {
      signal.throwIfAborted();
      await emit('delta', { text });
    }
    await emit('criteria', { items: searchCriteria(filters) });
    await emit('suggestions', { items: suggestions });
    await emit('done', { outcome: 'success' });
  }
}
