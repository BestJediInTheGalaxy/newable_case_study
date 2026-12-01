import type { WeatherSeries } from '@app/shared';
import { z } from 'zod';
import { paramsFor } from './catalog.js';
import type { GeocodedPlace } from './geocoding.js';
import type { RequestPlan } from './rules.js';

const URLS = {
  forecast: 'https://api.open-meteo.com/v1/forecast',
  archive: 'https://archive-api.open-meteo.com/v1/archive',
} as const;

/** Recent data changes with each model run; historical data does not. */
export const WEATHER_TTL_MS = {
  forecast: 10 * 60 * 1000,
  archive: 24 * 60 * 60 * 1000,
} as const;

/** Open-Meteo answered, but not with what we expected. */
export class UnexpectedResponseError extends Error {}

const DataBlock = z.object({ time: z.array(z.string()) }).catchall(z.array(z.number().nullable()));

const LocationResponse = z.object({
  timezone: z.string(),
  hourly: DataBlock.optional(),
  hourly_units: z.record(z.string(), z.string()).optional(),
  daily: DataBlock.optional(),
  daily_units: z.record(z.string(), z.string()).optional(),
});

// One location → one object; several locations → an array, in request order.
const WeatherResponse = z.union([LocationResponse, z.array(LocationResponse)]);

/** One request for all places. Parameters are listed in a stable order so the URL works as a cache key. */
export function buildWeatherUrl(plan: RequestPlan, places: GeocodedPlace[]): string {
  const params = new URLSearchParams({
    latitude: places.map((p) => p.latitude.toFixed(4)).join(','),
    longitude: places.map((p) => p.longitude.toFixed(4)).join(','),
    start_date: plan.startDate,
    end_date: plan.endDate,
    timezone: 'auto',
    [plan.granularity]: plan.variables
      .flatMap((variable) => paramsFor(variable, plan.granularity).map((p) => p.param))
      .join(','),
  });
  return `${URLS[plan.source]}?${params}`;
}

export type ParsedWeather = { timezones: string[]; time: string[]; series: WeatherSeries[] };

export function parseWeatherResponse(plan: RequestPlan, body: unknown, placeCount: number): ParsedWeather {
  const parsed = WeatherResponse.safeParse(body);
  if (!parsed.success) throw new UnexpectedResponseError(`Invalid Open-Meteo response: ${parsed.error.message}`);

  const responses = Array.isArray(parsed.data) ? parsed.data : [parsed.data];
  if (responses.length !== placeCount) {
    throw new UnexpectedResponseError(`Expected ${placeCount} locations, got ${responses.length}`);
  }

  const blocks = responses.map((r) => {
    const block = r[plan.granularity];
    const units = r[`${plan.granularity}_units`];
    if (!block || !units) throw new UnexpectedResponseError(`Missing ${plan.granularity} data`);
    return { block, units };
  });

  // Each place is in its own local time; we align points by index on the first place's time axis.
  const time = blocks[0]!.block.time;
  const series: WeatherSeries[] = [];

  blocks.forEach(({ block, units }, location) => {
    for (const variable of plan.variables) {
      for (const { param, stat } of paramsFor(variable, plan.granularity)) {
        const values = block[param];
        if (!Array.isArray(values)) throw new UnexpectedResponseError(`Missing parameter ${param}`);
        series.push({
          location,
          variable,
          ...(stat && { stat }),
          unit: units[param] ?? '',
          values: time.map((_, i) => (values[i] as number | null | undefined) ?? null),
        });
      }
    }
  });

  return { timezones: responses.map((r) => r.timezone), time, series };
}
