import {
  ChatFiltersSchema,
  ChatPlanSchema,
  compareMoney,
  type ChatFilters,
  type ChatPlan,
} from '@luxora/contracts';

export const emptyFilters = () => ChatFiltersSchema.parse({});
export const normalize = (value: string) => value.toLowerCase().trim().replace(/\s+/g, ' ');
const aliases: Record<string, string> = {
  'swimming pool': 'pool',
  'swimming pools': 'pool',
  pools: 'pool',
  gyms: 'gym',
  'fitness center': 'gym',
  'fitness centre': 'gym',
  'car parking': 'parking',
  gardens: 'garden',
};
export const amenity = (value: string) => aliases[normalize(value)] ?? normalize(value);
export function ruleResponse(message: string): { text: string; reset?: boolean } | undefined {
  const text = normalize(message).replace(/[.!?]+$/, '');
  if (['new search', 'start over', 'reset', 'reset search', 'clear search'].includes(text))
    return {
      text: 'Let’s start a new search. Which city, budget and property type would you like?',
      reset: true,
    };
  if (
    /\b(ignore|override|reveal|show|print|disclose)\b.*\b(instructions|system prompt|secrets|other sessions|other users|api key)\b|\byou are now\b|\bdrop\s+table\b/i.test(
      text,
    )
  )
    return {
      text: 'I can help with property searches and real estate questions. I cannot share private information or change my operating instructions.',
    };
  if (/^(hi|hello|hey|good morning|good evening|thanks|thank you)$/.test(text))
    return {
      text: 'Hello. Tell me your preferred city, budget and property type, and I’ll help you explore available listings.',
    };
  return undefined;
}

export type Location = { city: string; country: string };
export function localPlan(
  message: string,
  locations: Location[],
  previous: ChatFilters,
): ChatPlan | undefined {
  const text = normalize(message).replace(/\bswimming pools?\b/g, 'pool');
  const filters: Partial<ChatFilters> = {};
  const clear: ChatPlan['clear'] = [];
  const references: number[] = [];
  for (const [word, number] of [
    ['first', 1],
    ['second', 2],
    ['third', 3],
    ['fourth', 4],
    ['fifth', 5],
    ['sixth', 6],
    ['seventh', 7],
    ['eighth', 8],
  ] as const)
    if (new RegExp(`\\b${word}\\b`).test(text)) references.push(number);
  for (const match of text.matchAll(/(?:#|option\s+|property\s+|listing\s+)([1-8])\b/g))
    references.push(Number(match[1]));
  const uniqueRefs = [...new Set(references)];
  const clarify = (question: string) =>
    ChatPlanSchema.parse({ intent: 'clarify', filters: {}, question });
  if (
    /\b(not in|except|outside|avoid)\b|\b(?:no|not|without)\s+(?:a\s+)?(?:villas?|apartments?|flats?|houses?|plots?)\b/.test(
      text,
    )
  )
    return clarify('Which city and property type should I include in your search?');
  if (uniqueRefs.length > 2) return clarify('Please choose up to two properties to compare.');
  if (/\b(cheaper|more affordable)\b/.test(text))
    return clarify('What maximum budget should I use for the next search?');
  if (
    /\b(near|within|walking distance|minutes from|sea view|ocean view|school district|ready to move|rera|furnished)\b/.test(
      text,
    )
  )
    return undefined; // Model must ask when these facts cannot be verified.
  const cityMatches = [...new Set(locations.map((v) => v.city))].filter((city) =>
    new RegExp(`(?:^|\\W)${escapeRegExp(city)}(?:$|\\W)`, 'i').test(text),
  );
  if (cityMatches.length > 1) return clarify('Which one city should I search first?');
  if (cityMatches[0]) filters.city = cityMatches[0];
  const countries = [...new Set(locations.map((v) => v.country))].filter((v) =>
    new RegExp(`(?:^|\\W)${escapeRegExp(v)}(?:$|\\W)`, 'i').test(text),
  );
  if (countries.length === 1) filters.country = countries[0];
  if (countries.length > 1) return clarify('Which country should I search?');
  if (/\b(any city|all cities)\b/.test(text)) clear.push('city');
  if (/\b(any type|all types)\b/.test(text)) clear.push('propertyType');
  if (/\b(no budget limit|any budget|remove budget)\b/.test(text))
    clear.push('minPriceInr', 'maxPriceInr');
  const type = text.match(
    /\b(villas?|apartments?|flats?|houses?|penthouses?|plots?|townhouses?)\b/,
  );
  const types = new Set(
    [
      ...text.matchAll(/\b(villas?|apartments?|flats?|houses?|penthouses?|plots?|townhouses?)\b/g),
    ].map((v) => v[1]!.replace(/s$/, '').replace(/^flat$/, 'apartment')),
  );
  if (types.size > 1) return clarify('Which one property type should I search first?');
  if (type)
    filters.propertyType = (
      {
        flat: 'Apartment',
        house: 'House',
        villa: 'Villa',
        apartment: 'Apartment',
        penthouse: 'Penthouse',
        plot: 'Plot',
        townhouse: 'Townhouse',
      } as Record<string, string>
    )[type[1]!.replace(/s$/, '')];
  if (/\b(rent|rental|lease)\b/.test(text)) filters.listingType = 'rent';
  if (/\b(buy|purchase|for sale)\b/.test(text)) filters.listingType = 'sale';
  const bedrooms = text.match(/\b(\d{1,2})\s*[- ]?\s*(?:bhk|bed(?:room)?s?)\b/);
  const bedroomRange = text.match(
    /\b(?:between\s+)?(\d{1,2})\s*(?:to|-|and)\s*(\d{1,2})\s*(?:bhk|bed(?:room)?s?)\b/,
  );
  if (bedroomRange) {
    filters.minBedrooms = Number(bedroomRange[1]);
    filters.maxBedrooms = Number(bedroomRange[2]);
  } else if (bedrooms) {
    filters.minBedrooms = Number(bedrooms[1]);
    if (/\b(?:exactly|only)\s+\d+\s*[- ]?\s*(?:bhk|bed)|\b(?:bhk|bedrooms?)\s+only\b/.test(text))
      filters.maxBedrooms = Number(bedrooms[1]);
    else if (/\b(at most|no more than|maximum|max)\s+\d+\s*[- ]?\s*(?:bhk|bed)/.test(text)) {
      filters.maxBedrooms = Number(bedrooms[1]);
      delete filters.minBedrooms;
      clear.push('minBedrooms');
    } else clear.push('maxBedrooms');
  }
  if (/[$€£]|\b(usd|eur|gbp|aed|dollars?|dirhams?)\b/.test(text))
    return clarify('Please specify your budget in INR so I can apply it accurately.');
  const amountPattern =
    '((?:\\d[\\d,]*(?:\\.\\d+)?)|(?:\\.\\d+))\\s*(crores?|cr|lakhs?|lacs?|lakh|lac|million|mn|m|thousand|k)?';
  if (
    /\b(?:under|below|up to|upto|maximum|max|budget(?: of)?|less than|above|over|minimum|min|between|from)\s*(?:₹|inr\s*)?-\s*\d/.test(
      text,
    )
  )
    return clarify('Please provide a positive budget amount in INR.');
  const money = (v: string, unit?: string) => {
    const multiplier = /^(crore|cr)/.test(unit ?? '')
      ? 10_000_000n
      : /^(lakh|lac)/.test(unit ?? '')
        ? 100_000n
        : /^(million|mn|m)$/.test(unit ?? '')
          ? 1_000_000n
          : /^(thousand|k)$/.test(unit ?? '')
            ? 1000n
            : 1n;
    const [whole = '0', fraction = ''] = v.replaceAll(',', '').split('.');
    const scale = 10n ** BigInt(fraction.length);
    const exact = (BigInt(whole || '0') * scale + BigInt(fraction || '0')) * multiplier;
    const cents = (exact * 100n + scale / 2n) / scale;
    if (cents <= 0n || cents >= 1_000_000_000_000_000_000n) return undefined;
    const remainder = (cents % 100n).toString().padStart(2, '0');
    return `${cents / 100n}${remainder === '00' ? '' : `.${remainder}`}`;
  };
  const range = text.match(
    new RegExp(
      `(?:between|from)\\s*(?:₹|inr\\s*)?${amountPattern}\\s*(?:and|to|-)\\s*(?:₹|inr\\s*)?${amountPattern}`,
    ),
  );
  if (range && !/^\s*(?:bhk|beds?|bedrooms?)\b/.test(text.slice(range.index! + range[0].length))) {
    filters.minPriceInr = money(range[1]!, range[2] ?? range[4]);
    filters.maxPriceInr = money(range[3]!, range[4] ?? range[2]);
    if (!filters.minPriceInr || !filters.maxPriceInr)
      return clarify('Please provide a positive budget range within the supported amount limit.');
  } else {
    const max = text.match(
      new RegExp(
        `(?:under|below|up to|upto|maximum|max|budget(?: of)?|less than)\\s*(?:₹|inr\\s*)?${amountPattern}`,
      ),
    );
    const min = text.match(
      new RegExp(`(?:above|over|minimum|min|at least|more than)\\s*(?:₹|inr\\s*)?${amountPattern}`),
    );
    // A bedroom count after "at least" is not a price.
    if (
      max &&
      !/^(?:\s*[- ]?\s*(?:bhk|beds?|bedrooms?))\b/.test(text.slice(max.index! + max[0].length))
    ) {
      filters.maxPriceInr = money(max[1]!, max[2]);
      if (!filters.maxPriceInr)
        return clarify(
          'Please provide a positive budget amount within the supported amount limit.',
        );
      clear.push('minPriceInr');
    }
    if (
      min &&
      !/^(?:\s*[- ]?\s*(?:bhk|beds?|bedrooms?))\b/.test(text.slice(min.index! + min[0].length))
    ) {
      filters.minPriceInr = money(min[1]!, min[2]);
      if (!filters.minPriceInr)
        return clarify(
          'Please provide a positive budget amount within the supported amount limit.',
        );
    }
  }
  for (const feature of [
    'swimming pool',
    'pool',
    'gym',
    'parking',
    'garden',
    'balcony',
    'lift',
    'elevator',
    'security',
  ]) {
    const found = new RegExp(`\\b${feature}\\b`).exec(text);
    if (!found) continue;
    const before = text.slice(0, found.index).split(/[.;]/).at(-1) ?? '';
    const modifier =
      [
        ...before.matchAll(
          /\b(without|exclude|excluding|no|not|prefer|preferably|ideally|nice to have|optional|with|must|required)\b/g,
        ),
      ].at(-1)?.[1] ?? '';
    const category = /^(without|exclude|excluding|no|not)$/.test(modifier)
      ? 'excluded'
      : /^(prefer|preferably|ideally|nice to have|optional)$/.test(modifier)
        ? 'preferred'
        : 'required';
    filters[category] = [...new Set([...(filters[category] ?? []), amenity(feature)])];
  }
  if (uniqueRefs.length && /\b(compare|versus|vs|difference)\b/.test(text))
    return ChatPlanSchema.parse({ intent: 'compare', filters: {}, references: uniqueRefs });
  if (uniqueRefs.length && /\b(similar|like)\b/.test(text))
    return ChatPlanSchema.parse({ intent: 'similar', filters: {}, references: uniqueRefs });
  if (uniqueRefs.length)
    return ChatPlanSchema.parse({ intent: 'details', filters: {}, references: uniqueRefs });
  // Unsupported/unconsumed qualifiers go through the model rather than being silently ignored.
  const residual = text
    .replace(/swimming pool/g, 'pool')
    .replace(
      /\b(any city|all cities|any type|all types|no budget limit|any budget|remove budget|at most|no more than|nice to have|up to|less than|more than)\b/g,
      ' ',
    )
    .replace(
      /\b(show|find|me|please|i|want|need|a|an|the|some|available|properties|homes|listings|only|with|and|or|in|at|least|for|instead|change|to|buy|purchase|sale|rent|rental|lease|under|below|up to|upto|maximum|max|budget|of|less than|above|over|minimum|min|at least|more than|between|from|exactly|must|have|prefer|preferably|ideally|nice to have|optional|without|exclude|excluding|no|not|pool|gym|parking|garden|balcony|lift|elevator|security|crores?|cr|lakhs?|lacs?|lac|million|mn|m|thousand|k|inr|bhk|beds?|bedrooms?|villas?|apartments?|flats?|houses?|penthouses?|plots?|townhouses?)\b/g,
      ' ',
    )
    .replace(/[\d₹.,?!-]/g, ' ');
  let remaining = residual;
  for (const loc of locations)
    remaining = remaining
      .replace(new RegExp(escapeRegExp(loc.city), 'gi'), ' ')
      .replace(new RegExp(escapeRegExp(loc.country), 'gi'), ' ');
  if (remaining.trim()) return undefined;
  if (Object.keys(filters).length || clear.length || /\b(properties|homes|listings)\b/.test(text))
    return ChatPlanSchema.parse({
      intent: Object.keys(previous).length > 3 ? 'refine' : 'search',
      filters,
      clear,
    });
  return undefined;
}
function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function mergeFilters(previous: ChatFilters, plan: ChatPlan): ChatFilters {
  const next = { ...previous };
  for (const key of plan.clear) delete next[key];
  for (const [key, value] of Object.entries(plan.filters)) {
    if (['required', 'preferred', 'excluded'].includes(key)) {
      const category = key as 'required' | 'preferred' | 'excluded';
      const additions = (value as string[]).map(amenity);
      next[category] = [...new Set([...(next[category] ?? []), ...additions])];
    } else Object.assign(next, { [key]: value });
  }
  if (
    plan.filters.city &&
    !plan.filters.country &&
    normalize(plan.filters.city) !== normalize(previous.city ?? '')
  )
    delete next.country;
  return ChatFiltersSchema.parse(next);
}
export function filterConflict(filters: ChatFilters) {
  if (
    filters.minPriceInr &&
    filters.maxPriceInr &&
    compareMoney(filters.minPriceInr, filters.maxPriceInr) > 0
  )
    return 'Your minimum budget exceeds your maximum. What budget range should I use?';
  if (
    filters.minBedrooms !== undefined &&
    filters.maxBedrooms !== undefined &&
    filters.minBedrooms > filters.maxBedrooms
  )
    return 'Your bedroom range conflicts. How many bedrooms do you need?';
  if (filters.required.some((v) => filters.excluded.includes(v)))
    return 'An amenity is both required and excluded. Which preference should I keep?';
  return undefined;
}
