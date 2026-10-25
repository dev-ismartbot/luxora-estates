import { z } from 'zod';

export function normalizeLocationName(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export const CityLocationSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  region: z.string(),
  country: z.string(),
  countryCode: z.string().length(2),
});
export type CityLocation = z.infer<typeof CityLocationSchema>;
export const CityLocationsSchema = z.array(CityLocationSchema);
export const CountryLocationSchema = z.strictObject({
  name: z.string(),
  countryCode: z.string().length(2),
});
export type CountryLocation = z.infer<typeof CountryLocationSchema>;
export const CountryLocationsSchema = z.array(CountryLocationSchema);
