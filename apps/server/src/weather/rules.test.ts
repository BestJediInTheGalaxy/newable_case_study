import type { WeatherQuery } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, todayIn } from './dates.js';
import { LIMITS, planRequest } from './rules.js';

const TODAY = '2026-12-01';

const query = (overrides: Partial<WeatherQuery> = {}): WeatherQuery => ({
  locations: [{ name: 'Lyon' }],
  startDate: TODAY,
  endDate: addDays(TODAY, 6),
  variables: ['temperature'],
  granularity: 'daily',
  chart: { type: 'auto', title: 'Test' },
  ...overrides,
});

const plan = (overrides: Partial<WeatherQuery>) => planRequest(query(overrides), TODAY);
const errorCode = (overrides: Partial<WeatherQuery>) => {
  const outcome = plan(overrides);
  return outcome.ok ? null : outcome.error.code;
};

describe('dates', () => {
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts days between dates', () => {
    expect(daysBetween('2026-12-01', '2026-12-08')).toBe(7);
    expect(daysBetween('2026-12-08', '2026-12-01')).toBe(-7);
  });

  it('gives today in Paris, not in UTC', () => {
    expect(todayIn('Europe/Paris', new Date('2026-12-01T23:30:00Z'))).toBe('2026-12-02');
  });
});

describe('planRequest', () => {
  it('sends this week to the forecast API', () => {
    expect(plan({})).toEqual({
      ok: true,
      plan: {
        source: 'forecast',
        startDate: TODAY,
        endDate: '2026-12-07',
        granularity: 'daily',
        variables: ['temperature'],
        notes: [],
      },
    });
  });

  it('rejects an end date before the start date', () => {
    expect(errorCode({ startDate: '2026-12-05', endDate: '2026-12-01' })).toBe('INVALID_DATE_RANGE');
  });

  it('accepts forecasts up to today + 15 days and rejects the day after', () => {
    expect(plan({ endDate: '2026-12-16' }).ok).toBe(true);

    const outcome = plan({ endDate: '2026-12-17' });
    expect(outcome).toMatchObject({
      ok: false,
      error: { code: 'TOO_FAR_IN_FUTURE', details: { lastAvailableDate: '2026-12-16' } },
    });
  });

  it('rejects dates before 1940', () => {
    expect(errorCode({ startDate: '1939-12-31', endDate: '1940-01-05' })).toBe('TOO_OLD');
  });

  it('uses the forecast API back to today − 92 days', () => {
    const outcome = plan({ startDate: addDays(TODAY, -LIMITS.forecastPastDays), endDate: TODAY });
    expect(outcome).toMatchObject({ ok: true, plan: { source: 'forecast' } });
  });

  it('uses the historical API for older periods that end before today', () => {
    const outcome = plan({ startDate: addDays(TODAY, -93), endDate: addDays(TODAY, -1) });
    expect(outcome).toMatchObject({ ok: true, plan: { source: 'archive' } });

    expect(plan({ startDate: '1990-07-01', endDate: '1990-07-31' })).toMatchObject({
      ok: true,
      plan: { source: 'archive' },
    });
  });

  it('rejects a period that needs both APIs', () => {
    expect(errorCode({ startDate: addDays(TODAY, -93), endDate: TODAY })).toBe('RANGE_SPANS_SOURCES');
  });

  it('keeps hourly data up to 14 days and switches to daily beyond', () => {
    expect(plan({ granularity: 'hourly', endDate: addDays(TODAY, 13) })).toMatchObject({
      ok: true,
      plan: { granularity: 'hourly', notes: [] },
    });
    expect(plan({ granularity: 'hourly', endDate: addDays(TODAY, 14) })).toMatchObject({
      ok: true,
      plan: { granularity: 'daily', notes: [{ code: 'GRANULARITY_SWITCHED_TO_DAILY', maxHourlyDays: 14 }] },
    });
  });

  it('switches daily periods of one or two days to hourly, without a note', () => {
    expect(plan({ granularity: 'daily', endDate: addDays(TODAY, 1) })).toMatchObject({
      ok: true,
      plan: { granularity: 'hourly', notes: [] },
    });
    expect(plan({ granularity: 'daily', endDate: addDays(TODAY, 2) })).toMatchObject({
      ok: true,
      plan: { granularity: 'daily' },
    });
  });

  it('accepts a year of daily data and rejects more', () => {
    expect(plan({ startDate: '2024-01-01', endDate: '2024-12-31' }).ok).toBe(true); // 366 days (leap year)
    expect(errorCode({ startDate: '2024-01-01', endDate: '2025-01-01' })).toBe('RANGE_TOO_LONG');
  });

  it('removes duplicate variables', () => {
    expect(plan({ variables: ['temperature', 'precipitation', 'temperature'] })).toMatchObject({
      ok: true,
      plan: { variables: ['temperature', 'precipitation'], notes: [{ code: 'DUPLICATE_VARIABLES_REMOVED' }] },
    });
  });
});
