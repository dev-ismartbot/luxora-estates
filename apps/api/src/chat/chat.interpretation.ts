import {
  ChatFiltersSchema,
  ChatPlanSchema,
  compareMoney,
  normalizeLocationName,
  type ChatFilters,
  type ChatPlan,
} from '@luxora/contracts';

export const emptyFilters = () => ChatFiltersSchema.parse({});
export const normalize = normalizeLocationName;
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
  if (
    /\b(?:exclude|avoid|without|no|only|not for)\b.{0,60}\b(?:muslims?|hindus?|christians?|jews?|black people|white people|foreigners|immigrants|disabled people|families with children)\b/.test(
      text,
    )
  )
    return {
      text: 'I cannot help exclude people or steer housing choices by protected personal characteristics. I can help with objective criteria such as budget, location, bedrooms and accessibility features.',
    };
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

export type Location = {
  city: string;
  country: string;
  company?: string | null;
  cityId?: string | null;
  region?: string | null;
  aliases?: string[];
};
export const locationName = (value: string) => {
  const name = normalize(value);
  return (
    (
      {
        bangalore: 'bengaluru',
        bombay: 'mumbai',
        madras: 'chennai',
        calcutta: 'kolkata',
        'united states of america': 'united states',
        usa: 'united states',
        us: 'united states',
        uk: 'united kingdom',
        uae: 'united arab emirates',
      } as Record<string, string>
    )[name] ?? name
  );
};
export const startsNewSearch = (message: string) =>
  /^(?:please\s+)?(?:find|search(?:\s+for)?|show)\s+(?:(?:me|the|some|available|cheapest|newest|latest)\s+)*(?:properties|homes|listings|villas?|apartments?|flats?|houses?|penthouses?|plots?|townhouses?)\b/i.test(
    message.trim(),
  );
export function localPlan(
  message: string,
  locations: Location[],
  previous: ChatFilters,
): ChatPlan | undefined {
  let text = normalize(message).replace(/\bswimming pools?\b/g, 'pool');
  const nameTargets = new Map<string, Set<string>>();
  for (const location of locations) {
    for (const alias of location.aliases ?? []) {
      if (alias.length < 3 || normalize(alias) === normalize(location.city)) continue;
      const targets = nameTargets.get(alias) ?? new Set<string>();
      targets.add(location.city);
      nameTargets.set(alias, targets);
    }
  }
  for (const [alias, targets] of [...nameTargets].sort((a, b) => b[0].length - a[0].length)) {
    if (
      targets.size !== 1 ||
      locations.some((location) => normalize(location.city) === normalize(alias))
    )
      continue;
    text = text.replace(
      new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(alias)}(?![\\p{L}\\p{N}])`, 'giu'),
      normalize([...targets][0]!),
    );
  }
  for (const alias of ['bangalore', 'bombay', 'madras', 'calcutta', 'usa', 'us', 'uk', 'uae']) {
    const canonical = locations
      .flatMap((v) => [v.city, v.country])
      .find((v) => locationName(v) === locationName(alias));
    if (canonical)
      text = text.replace(new RegExp('\\b' + alias + '\\b', 'g'), normalize(canonical));
  }
  if (previous.minArea && /^(carpet|built[ _-]up|saleable|plot)[.!?]*$/.test(text))
    return ChatPlanSchema.parse({
      intent: 'refine',
      filters: { areaBasis: text.replace(/[.!?]/g, '').replace(/[ -]/, '_') },
    });
  if (/^(show more|more results|next results|next page|more properties)[.!?]*$/.test(text))
    return ChatPlanSchema.parse({ intent: 'more', filters: {} });
  const removal = text.match(
    /^(?:remove|forget|drop) (?:the )?(.+?)(?: requirement| filter)?[.!?]*$/,
  );
  if (removal && !/budget/.test(removal[1]!))
    return ChatPlanSchema.parse({
      intent: 'refine',
      filters: {},
      removeAmenities: removal[1]!.split(/,| and /).map(amenity),
    });
  const filters: Partial<ChatFilters> = {};
  for (const region of [
    ...new Set(locations.map((v) => v.region).filter((v): v is string => !!v)),
  ]) {
    if (locations.some((location) => normalize(location.city) === normalize(region))) continue;
    const pattern = new RegExp(`(?:^|\\W)${escapeRegExp(region)}(?:$|\\W)`, 'i');
    if (pattern.test(text)) {
      filters.region = region;
      text = text.replace(pattern, ' ');
      break;
    }
  }
  const bathrooms = text.match(
    /(?:(at least|minimum|min|exactly|only|at most|maximum|max)\s+)?(\d{1,2})\s*bathrooms?\b/,
  );
  if (bathrooms) {
    const amount = Number(bathrooms[2]);
    if (/at most|maximum|max/.test(bathrooms[1] ?? '')) filters.maxBathrooms = amount;
    else filters.minBathrooms = amount;
    if (/exactly|only/.test(bathrooms[1] ?? '')) filters.maxBathrooms = amount;
    text = text.replace(bathrooms[0], ' ');
  }
  const company = [
    ...new Set(locations.map((v) => v.company).filter((v): v is string => Boolean(v))),
  ].find((v) => text.includes(normalize(v)));
  if (company) {
    filters.company = company;
    text = text.replace(normalize(company), ' ').replace(/\b(company|by)\b/g, ' ');
  }
  if (/\b(cheapest|lowest price|price ascending)\b/.test(text)) {
    filters.sort = 'price_asc';
    text = text.replace(/\b(cheapest|lowest price|price ascending)\b/g, ' ');
  }
  if (/\b(most expensive|highest price|price descending)\b/.test(text)) {
    filters.sort = 'price_desc';
    text = text.replace(/\b(most expensive|highest price|price descending)\b/g, ' ');
  }
  if (/\b(newest|latest)\b/.test(text)) {
    filters.sort = 'newest';
    text = text.replace(/\b(newest|latest)\b/g, ' ');
  }

  const clear: ChatPlan['clear'] = [];
  const area =
    text.match(
      /(?:(carpet|built[- ]up|saleable|plot)\s+)?area\s+(?:(?:between|from)\s+)?(\d[\d,]*(?:\.\d+)?)\s*(?:(?:and|to|-)\s*(\d[\d,]*(?:\.\d+)?))?\s*(square feet|square meters|sqft|sqm|acres?|hectares?)/,
    ) ??
    text.match(
      /(?:above|over|at least|minimum)\s+(\d[\d,]*(?:\.\d+)?)\s*(square feet|square meters|sqft|sqm|acres?|hectares?)/,
    );
  if (area) {
    if (area.length === 5) {
      filters.minArea = area[2]!.replaceAll(',', '');
      if (area[3]) filters.maxArea = area[3].replaceAll(',', '');
      if (area[1]) filters.areaBasis = area[1].replace(/[- ]/, '_') as ChatFilters['areaBasis'];
      const unit = area[4]!;
      filters.areaUnit = /feet|sqft/.test(unit)
        ? 'sqft'
        : /meters|sqm/.test(unit)
          ? 'sqm'
          : /acre/.test(unit)
            ? 'acre'
            : 'hectare';
    } else {
      filters.minArea = area[1]!.replaceAll(',', '');
      filters.areaUnit = /feet|sqft/.test(area[2]!)
        ? 'sqft'
        : /meters|sqm/.test(area[2]!)
          ? 'sqm'
          : /acre/.test(area[2]!)
            ? 'acre'
            : 'hectare';
    }
    text = text.replace(area[0], ' ');
  }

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
    new RegExp(`(?:^|\\W)${escapeRegExp(normalize(city))}(?:$|\\W)`, 'i').test(text),
  );
  if (cityMatches.length > 1) return clarify('Which one city should I search first?');
  if (cityMatches[0]) filters.city = cityMatches[0];
  const countries = [...new Set(locations.map((v) => v.country))].filter((v) =>
    new RegExp(`(?:^|\\W)${escapeRegExp(normalize(v))}(?:$|\\W)`, 'i').test(text),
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
  const currency =
    text.match(/\b(usd|eur|gbp|aed|inr)\b/)?.[1]?.toUpperCase() ??
    (text.includes('€') ? 'EUR' : text.includes('£') ? 'GBP' : undefined);
  if (currency === 'INR') filters.budgetCurrency = 'INR';
  if (text.includes('$') && !currency)
    return clarify('Which dollar currency do you mean? I support USD, INR, EUR, GBP and AED.');
  if (currency && currency !== 'INR') {
    const clean = text
      .replace(/[$€£]/g, '')
      .replace(/\b(usd|eur|gbp|aed)\b/g, '')
      .trim();
    const parsed = localPlan(clean, locations, previous);
    return parsed
      ? ChatPlanSchema.parse({
          ...parsed,
          filters: { ...parsed.filters, ...filters, budgetCurrency: currency },
        })
      : undefined;
  }
  if (
    /\b(dollars?|dirhams?|bathrooms?|sqft|sqm|square feet|square meters|acres?|hectares?|company|cheapest|expensive|newest)\b/.test(
      text,
    )
  )
    return undefined;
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
    const after = text.slice(found.index + found[0].length);
    const postfixOptional = /^\s+(?:is\s+)?(?:optional|preferred|nice to have)\b/.test(after);
    const modifier =
      [
        ...before.matchAll(
          /\b(without|exclude|excluding|no|not|prefer|preferably|ideally|nice to have|optional|with|must|required)\b/g,
        ),
      ].at(-1)?.[1] ?? '';
    const category = /^(without|exclude|excluding|no|not)$/.test(modifier)
      ? 'excluded'
      : postfixOptional || /^(prefer|preferably|ideally|nice to have|optional)$/.test(modifier)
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
    .replace(/\b(is|now)\b/g, ' ')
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
      intent: startsNewSearch(message) ? 'search' : 'refine',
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
  if (
    plan.clear.includes('city') ||
    plan.clear.includes('country') ||
    (plan.filters.country &&
      normalize(plan.filters.country) !== normalize(previous.country ?? '') &&
      !plan.filters.region)
  )
    delete next.region;
  if (
    plan.filters.city ||
    plan.filters.country ||
    plan.filters.region ||
    plan.clear.includes('city') ||
    plan.clear.includes('country') ||
    plan.clear.includes('region')
  )
    delete next.cityId;
  if (
    plan.filters.city &&
    normalize(plan.filters.city) !== normalize(previous.city ?? '') &&
    !plan.filters.region
  )
    delete next.region;
  if (
    plan.filters.budgetCurrency &&
    plan.filters.budgetCurrency !== (previous.budgetCurrency ?? 'INR')
  ) {
    delete next.minPriceInr;
    delete next.maxPriceInr;
  }
  for (const key of plan.clear) delete next[key];
  for (const category of ['required', 'preferred', 'excluded'] as const)
    next[category] = (next[category] ?? []).filter(
      (v) => !plan.removeAmenities.map(amenity).includes(amenity(v)),
    );
  for (const category of ['required', 'preferred', 'excluded'] as const) {
    const moved = (plan.filters[category] ?? []).map(amenity);
    for (const other of ['required', 'preferred', 'excluded'] as const)
      if (other !== category) next[other] = next[other].filter((v) => !moved.includes(amenity(v)));
  }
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
  if ((filters.minArea || filters.maxArea) && (!filters.areaUnit || !filters.areaBasis))
    return 'Which area unit and measurement basis should I use: carpet, built-up, saleable or plot area?';
  if (filters.minArea && filters.maxArea && compareMoney(filters.minArea, filters.maxArea) > 0)
    return 'Your minimum area exceeds your maximum. What area range should I use?';
  if (
    filters.minBathrooms !== undefined &&
    filters.maxBathrooms !== undefined &&
    filters.minBathrooms > filters.maxBathrooms
  )
    return 'Your bathroom range conflicts. How many bathrooms do you need?';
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
