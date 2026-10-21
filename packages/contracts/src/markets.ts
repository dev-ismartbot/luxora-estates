// Stable identities for supported aliases. Unknown local labels remain intact.
const countries: Record<string, [string, string]> = {
  india: ['IN', 'India'],
  in: ['IN', 'India'],
  usa: ['US', 'United States'],
  us: ['US', 'United States'],
  'united states': ['US', 'United States'],
  'united states of america': ['US', 'United States'],
  uk: ['GB', 'United Kingdom'],
  gb: ['GB', 'United Kingdom'],
  'united kingdom': ['GB', 'United Kingdom'],
  uae: ['AE', 'United Arab Emirates'],
  ae: ['AE', 'United Arab Emirates'],
  'united arab emirates': ['AE', 'United Arab Emirates'],
  spain: ['ES', 'Spain'],
  es: ['ES', 'Spain'],
  canada: ['CA', 'Canada'],
  ca: ['CA', 'Canada'],
  australia: ['AU', 'Australia'],
  au: ['AU', 'Australia'],
  singapore: ['SG', 'Singapore'],
  sg: ['SG', 'Singapore'],
  france: ['FR', 'France'],
  fr: ['FR', 'France'],
  germany: ['DE', 'Germany'],
  de: ['DE', 'Germany'],
};
export function canonicalCountry(value: string) {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  const known = countries[trimmed.toLowerCase()];
  if (known) return { code: known[0], label: known[1] };
  if (/^[A-Za-z]{2}$/.test(trimmed)) {
    const code = trimmed.toUpperCase();
    const label = new Intl.DisplayNames(['en'], { type: 'region' }).of(code);
    if (label && label !== code) return { code, label };
  }
  return { code: null, label: trimmed };
}
const types: Record<string, string> = {
  flat: 'Apartment',
  apartment: 'Apartment',
  condo: 'Apartment',
  condominium: 'Apartment',
  villa: 'Villa',
  house: 'House',
  'independent house': 'House',
  penthouse: 'Penthouse',
  land: 'Land',
  plot: 'Land',
  townhouse: 'Townhouse',
  studio: 'Studio',
};
export const propertyTypeOptions = [
  'Apartment',
  'Villa',
  'House',
  'Penthouse',
  'Land',
  'Townhouse',
  'Studio',
];
export function canonicalPropertyType(value: string) {
  return types[value.trim().toLowerCase()] ?? value.trim().replace(/\s+/g, ' ');
}
export function canonicalFeatures(values: string[]) {
  const seen = new Map<string, string>();
  for (const item of values) {
    const trimmed = item.trim().replace(/\s+/g, ' ');
    if (!trimmed) continue;
    const alias: Record<string, string> = {
      'swimming pool': 'Pool',
      pool: 'Pool',
      gymnasium: 'Gym',
      gym: 'Gym',
      parking: 'Parking',
      garden: 'Garden',
      elevator: 'Lift',
      lift: 'Lift',
    };
    const label = alias[trimmed.toLowerCase()] ?? trimmed;
    if (!seen.has(label.toLowerCase())) seen.set(label.toLowerCase(), label);
  }
  return [...seen.values()];
}
export function validPostcode(country: string, postcode: string) {
  if (!postcode.trim()) return true;
  const code = canonicalCountry(country).code;
  if (code === 'IN') return /^[1-9][0-9]{5}$/.test(postcode.trim());
  if (code === 'US') return /^\d{5}(?:-\d{4})?$/.test(postcode.trim());
  return true;
}
