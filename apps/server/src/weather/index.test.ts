import type { WeatherQuery } from '@app/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TtlCache } from './cache.js';
import { HttpError, type FetchJson } from './http.js';
import { getWeather } from './index.js';

const TODAY = '2026-12-01';

const query: WeatherQuery = {
  locations: [{ name: 'Lyon' }],
  startDate: '2026-12-01',
  endDate: '2026-12-03',
  variables: ['precipitation'],
  granularity: 'daily',
  chart: { type: 'auto', title: 'Pluie à Lyon' },
};

const lyon = {
  results: [{ name: 'Lyon', latitude: 45.76, longitude: 4.83, country: 'France', country_code: 'FR', admin1: 'Auvergne-Rhône-Alpes' }],
};

const lyonRain = {
  timezone: 'Europe/Paris',
  daily_units: { time: 'iso8601', precipitation_sum: 'mm' },
  daily: { time: ['2026-12-01', '2026-12-02', '2026-12-03'], precipitation_sum: [1.2, 0, 3.4] },
};

/** Fake fetch that answers by host, and records the URLs it was asked for. */
function fakeFetch(responses: { geocoding?: unknown; weather?: unknown | Error }) {
  const urls: string[] = [];
  const fetchJson: FetchJson = async (url) => {
    urls.push(url);
    const response = url.includes('geocoding-api') ? responses.geocoding : responses.weather;
    if (response instanceof Error) throw response;
    return response;
  };
  return { fetchJson, urls };
}

describe('getWeather', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('geocodes, fetches and returns chart data', async () => {
    const { fetchJson } = fakeFetch({ geocoding: lyon, weather: lyonRain });
    const output = await getWeather(query, { today: TODAY, fetchJson });

    expect(output).toEqual({
      ok: true,
      result: {
        chart: { type: 'auto', title: 'Pluie à Lyon' },
        source: 'forecast',
        granularity: 'daily',
        startDate: '2026-12-01',
        endDate: '2026-12-03',
        locations: [
          {
            query: 'Lyon',
            name: 'Lyon',
            region: 'Auvergne-Rhône-Alpes',
            country: 'France',
            countryCode: 'FR',
            latitude: 45.76,
            longitude: 4.83,
            timezone: 'Europe/Paris',
            ambiguous: false,
          },
        ],
        time: ['2026-12-01', '2026-12-02', '2026-12-03'],
        series: [{ location: 0, variable: 'precipitation', stat: 'sum', unit: 'mm', values: [1.2, 0, 3.4] }],
        notes: [],
      },
    });
  });

  it('stops before any request when the rules reject the query', async () => {
    const { fetchJson, urls } = fakeFetch({});
    const output = await getWeather({ ...query, endDate: '2027-01-15' }, { today: TODAY, fetchJson });

    expect(output).toMatchObject({ ok: false, error: { code: 'TOO_FAR_IN_FUTURE' } });
    expect(urls).toEqual([]);
  });

  it('names the places it could not find', async () => {
    const { fetchJson } = fakeFetch({ geocoding: { results: [] } });
    const output = await getWeather(query, { today: TODAY, fetchJson });

    expect(output).toEqual({
      ok: false,
      error: { code: 'LOCATION_NOT_FOUND', message: 'No place found for: Lyon.', details: { names: ['Lyon'] } },
    });
  });

  it('passes on the reason Open-Meteo gives when it rejects a request', async () => {
    const rejection = new HttpError(400, { error: true, reason: "Parameter 'start_date' is out of allowed range" });
    const { fetchJson } = fakeFetch({ geocoding: lyon, weather: rejection });
    const output = await getWeather(query, { today: TODAY, fetchJson });

    expect(output).toMatchObject({
      ok: false,
      error: { code: 'UPSTREAM_ERROR', message: expect.stringContaining('out of allowed range') },
    });
  });

  it('turns network failures into an error instead of throwing', async () => {
    const { fetchJson } = fakeFetch({ geocoding: lyon, weather: new TypeError('fetch failed') });
    await expect(getWeather(query, { today: TODAY, fetchJson })).resolves.toMatchObject({
      ok: false,
      error: { code: 'UPSTREAM_ERROR' },
    });
  });
});

describe('TtlCache', () => {
  it('expires entries and evicts the oldest when full', () => {
    let now = 0;
    const cache = new TtlCache<string>(2, () => now);

    cache.set('a', 'A', 100);
    now = 99;
    expect(cache.get('a')).toBe('A');
    now = 100;
    expect(cache.get('a')).toBeUndefined();

    cache.set('b', 'B', 1000);
    cache.set('c', 'C', 1000);
    cache.set('d', 'D', 1000);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('d')).toBe('D');
  });
});
