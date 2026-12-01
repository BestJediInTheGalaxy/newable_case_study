import { describe, expect, it } from 'vitest';
import type { GeocodedPlace } from './geocoding.js';
import { buildWeatherUrl, parseWeatherResponse, UnexpectedResponseError } from './openMeteo.js';
import type { RequestPlan } from './rules.js';

const place = (name: string, latitude: number, longitude: number): GeocodedPlace => ({
  query: name,
  name,
  latitude,
  longitude,
  ambiguous: false,
});

const dailyPlan: RequestPlan = {
  source: 'forecast',
  startDate: '2026-12-01',
  endDate: '2026-12-02',
  granularity: 'daily',
  variables: ['temperature', 'precipitation'],
  notes: [],
};

const dailyResponse = (timezone: string, offset: number) => ({
  timezone,
  daily_units: {
    time: 'iso8601',
    temperature_2m_min: '°C',
    temperature_2m_mean: '°C',
    temperature_2m_max: '°C',
    precipitation_sum: 'mm',
  },
  daily: {
    time: ['2026-12-01', '2026-12-02'],
    temperature_2m_min: [1 + offset, 2 + offset],
    temperature_2m_mean: [4 + offset, 5 + offset],
    temperature_2m_max: [7 + offset, 8 + offset],
    precipitation_sum: [0, null],
  },
});

describe('buildWeatherUrl', () => {
  it('requests every place and parameter in one call', () => {
    const url = new URL(buildWeatherUrl(dailyPlan, [place('Paris', 48.85, 2.35), place('Marseille', 43.3, 5.37)]));
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast');
    expect(url.searchParams.get('latitude')).toBe('48.8500,43.3000');
    expect(url.searchParams.get('longitude')).toBe('2.3500,5.3700');
    expect(url.searchParams.get('daily')).toBe(
      'temperature_2m_min,temperature_2m_mean,temperature_2m_max,precipitation_sum',
    );
    expect(url.searchParams.get('timezone')).toBe('auto');
  });

  it('uses the historical API and hourly names when planned so', () => {
    const url = new URL(
      buildWeatherUrl({ ...dailyPlan, source: 'archive', granularity: 'hourly', variables: ['wind_speed'] }, [
        place('Lyon', 45.76, 4.83),
      ]),
    );
    expect(url.origin + url.pathname).toBe('https://archive-api.open-meteo.com/v1/archive');
    expect(url.searchParams.get('hourly')).toBe('wind_speed_10m');
  });
});

describe('parseWeatherResponse', () => {
  it('turns a multi-location response into one series per place, variable and stat', () => {
    const parsed = parseWeatherResponse(
      dailyPlan,
      [dailyResponse('Europe/Paris', 0), dailyResponse('Europe/Paris', 10)],
      2,
    );

    expect(parsed.time).toEqual(['2026-12-01', '2026-12-02']);
    expect(parsed.timezones).toEqual(['Europe/Paris', 'Europe/Paris']);
    expect(parsed.series).toHaveLength(8);
    expect(parsed.series[0]).toEqual({
      location: 0,
      variable: 'temperature',
      stat: 'min',
      unit: '°C',
      values: [1, 2],
    });
    expect(parsed.series[7]).toEqual({
      location: 1,
      variable: 'precipitation',
      stat: 'sum',
      unit: 'mm',
      values: [0, null],
    });
  });

  it('accepts the single-object form used for one location', () => {
    const parsed = parseWeatherResponse(dailyPlan, dailyResponse('Europe/Paris', 0), 1);
    expect(parsed.series).toHaveLength(4);
  });

  it('rejects responses that do not match the request', () => {
    expect(() => parseWeatherResponse(dailyPlan, dailyResponse('Europe/Paris', 0), 2)).toThrow(
      UnexpectedResponseError,
    );
    const missingParam = dailyResponse('Europe/Paris', 0);
    delete (missingParam.daily as Partial<typeof missingParam.daily>).precipitation_sum;
    expect(() => parseWeatherResponse(dailyPlan, missingParam, 1)).toThrow(/precipitation_sum/);
    expect(() => parseWeatherResponse(dailyPlan, { error: true, reason: 'nope' }, 1)).toThrow(
      UnexpectedResponseError,
    );
  });
});
