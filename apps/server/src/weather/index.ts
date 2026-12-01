import type { WeatherError, WeatherQuery, WeatherToolOutput } from '@app/shared';
import { todayIn } from './dates.js';
import { geocode } from './geocoding.js';
import { fetchJson as defaultFetchJson, HttpError, type FetchJson } from './http.js';
import { buildWeatherUrl, parseWeatherResponse, WEATHER_TTL_MS } from './openMeteo.js';
import { planRequest } from './rules.js';

export { summarize, type WeatherSummary } from './summary.js';

type Deps = {
  /** Today's date (YYYY-MM-DD); defaults to today in Paris. */
  today?: string;
  fetchJson?: FetchJson;
};

/**
 * Validated query → chart data, or a typed error the LLM can explain.
 * Never throws: every failure becomes { ok: false, error }.
 */
export async function getWeather(query: WeatherQuery, deps: Deps = {}): Promise<WeatherToolOutput> {
  const { today = todayIn(), fetchJson = defaultFetchJson } = deps;

  const planned = planRequest(query, today);
  if (!planned.ok) return planned;
  const { plan } = planned;

  try {
    const places = await Promise.all(query.locations.map((location) => geocode(location, fetchJson)));

    const notFound = query.locations.filter((_, i) => !places[i]).map((l) => l.name);
    if (notFound.length > 0) {
      return fail({
        code: 'LOCATION_NOT_FOUND',
        message: `No place found for: ${notFound.join(', ')}.`,
        details: { names: notFound },
      });
    }
    const found = places.filter((p) => p !== null);

    const body = await fetchJson(buildWeatherUrl(plan, found), { ttlMs: WEATHER_TTL_MS[plan.source] });
    const { timezones, time, series } = parseWeatherResponse(plan, body, found.length);

    return {
      ok: true,
      result: {
        chart: query.chart,
        source: plan.source,
        granularity: plan.granularity,
        startDate: plan.startDate,
        endDate: plan.endDate,
        locations: found.map((place, i) => ({ ...place, timezone: timezones[i]! })),
        time,
        series,
        notes: plan.notes,
      },
    };
  } catch (error) {
    console.error('[weather] Open-Meteo request failed:', error);
    return fail({ code: 'UPSTREAM_ERROR', message: describeUpstreamError(error) });
  }
}

function fail(error: WeatherError): WeatherToolOutput {
  return { ok: false, error };
}

function describeUpstreamError(error: unknown): string {
  if (error instanceof HttpError) {
    const reason = (error.body as { reason?: unknown } | null)?.reason;
    return typeof reason === 'string'
      ? `The weather service rejected the request: ${reason}`
      : `The weather service answered with HTTP ${error.status}.`;
  }
  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return 'The weather service did not answer in time.';
  }
  return 'The weather service is unavailable right now.';
}
