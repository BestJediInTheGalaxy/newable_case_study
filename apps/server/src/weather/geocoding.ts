import type { LocationQuery, ResolvedLocation } from '@app/shared';
import { z } from 'zod';
import type { FetchJson } from './http.js';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const TTL_MS = 24 * 60 * 60 * 1000;

/** A homonym counts as a real alternative only if it is at least this big relative to the top result. */
const AMBIGUITY_POPULATION_RATIO = 0.1;

const GeocodingResponse = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        country: z.string().optional(),
        country_code: z.string().optional(),
        admin1: z.string().optional(),
        population: z.number().optional(),
      }),
    )
    .optional(),
});

/** A place found by geocoding. Its timezone comes later, from the weather response. */
export type GeocodedPlace = Omit<ResolvedLocation, 'timezone'>;

export function buildGeocodingUrl(location: LocationQuery): string {
  // Models sometimes write "Paris, France" despite the schema description; the API wants just "Paris".
  const name = location.name.split(',')[0]!.trim();
  const params = new URLSearchParams({ name, count: '10', language: 'fr', format: 'json' });
  if (location.countryCode) params.set('countryCode', location.countryCode);
  return `${GEOCODING_URL}?${params}`;
}

/** Takes the top result (Open-Meteo ranks by relevance and population). Returns null if nothing matches. */
export function pickPlace(location: LocationQuery, body: unknown): GeocodedPlace | null {
  const results = GeocodingResponse.parse(body).results ?? [];
  const [top, ...others] = results;
  if (!top) return null;

  const sameName = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0;
  const ambiguous = others.some(
    (other) =>
      sameName(other.name, top.name) &&
      (other.country_code !== top.country_code || other.admin1 !== top.admin1) &&
      (!top.population || (other.population ?? 0) >= top.population * AMBIGUITY_POPULATION_RATIO),
  );

  return {
    query: location.name,
    name: top.name,
    region: top.admin1,
    country: top.country,
    countryCode: top.country_code,
    latitude: top.latitude,
    longitude: top.longitude,
    ambiguous,
  };
}

export async function geocode(location: LocationQuery, fetchJson: FetchJson): Promise<GeocodedPlace | null> {
  const body = await fetchJson(buildGeocodingUrl(location), { ttlMs: TTL_MS });
  return pickPlace(location, body);
}
