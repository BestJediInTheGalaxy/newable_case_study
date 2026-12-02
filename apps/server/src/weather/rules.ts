import type {
  Granularity,
  WeatherError,
  WeatherNote,
  WeatherQuery,
  WeatherSource,
  WeatherVariable,
} from '@app/shared';
import { addDays, daysBetween } from './dates.js';

/** Open-Meteo limits, checked against the live APIs on 2026-12-01. */
export const LIMITS = {
  /** The forecast API accepts dates from today − 93 days; one day of margin for timezone differences. */
  forecastPastDays: 92,
  /** The forecast API accepts dates up to today + 15 days (16 days including today). */
  forecastFutureDays: 15,
  /** The historical API covers 1940 up to yesterday. */
  archiveFirstDate: '1940-01-01',
  /** Longer hourly periods are switched to daily: more points would not be readable on a chart. */
  maxHourlyDays: 14,
  /** Shorter daily periods are switched to hourly: one or two points make an empty chart. */
  minDailyDays: 3,
  maxDailyDays: 366,
} as const;

/** A validated query, ready to be turned into an Open-Meteo request. */
export type RequestPlan = {
  source: WeatherSource;
  startDate: string;
  endDate: string;
  granularity: Granularity;
  variables: WeatherVariable[];
  notes: WeatherNote[];
};

export type PlanOutcome = { ok: true; plan: RequestPlan } | { ok: false; error: WeatherError };

/**
 * Business rules that JSON Schema cannot express (they depend on today's date).
 * The query's shape has already been validated by zod.
 */
export function planRequest(query: WeatherQuery, today: string): PlanOutcome {
  const { startDate, endDate } = query;
  const fail = (error: WeatherError): PlanOutcome => ({ ok: false, error });

  if (endDate < startDate) {
    return fail({
      code: 'INVALID_DATE_RANGE',
      message: `The end date (${endDate}) is before the start date (${startDate}).`,
    });
  }

  const lastForecastDate = addDays(today, LIMITS.forecastFutureDays);
  if (endDate > lastForecastDate) {
    return fail({
      code: 'TOO_FAR_IN_FUTURE',
      message: `Forecasts only go up to ${lastForecastDate} (${LIMITS.forecastFutureDays} days after today, ${today}).`,
      details: { today, lastAvailableDate: lastForecastDate },
    });
  }

  if (startDate < LIMITS.archiveFirstDate) {
    return fail({
      code: 'TOO_OLD',
      message: `Historical data starts on ${LIMITS.archiveFirstDate}.`,
      details: { firstAvailableDate: LIMITS.archiveFirstDate },
    });
  }

  const notes: WeatherNote[] = [];
  const days = daysBetween(startDate, endDate) + 1;

  let granularity = query.granularity;
  if (granularity === 'hourly' && days > LIMITS.maxHourlyDays) {
    granularity = 'daily';
    notes.push({ code: 'GRANULARITY_SWITCHED_TO_DAILY', maxHourlyDays: LIMITS.maxHourlyDays });
  }
  // Models often pick "daily" for "demain". No note: the user gets more detail than asked, not less.
  if (granularity === 'daily' && days < LIMITS.minDailyDays) granularity = 'hourly';
  if (days > LIMITS.maxDailyDays) {
    return fail({
      code: 'RANGE_TOO_LONG',
      message: `The period is ${days} days long; the maximum is ${LIMITS.maxDailyDays} days.`,
      details: { days, maxDays: LIMITS.maxDailyDays },
    });
  }

  // Prefer the forecast API whenever it covers the whole period: recent past and future
  // then come from the same model. Older periods go to the historical API.
  const firstForecastDate = addDays(today, -LIMITS.forecastPastDays);
  const lastArchiveDate = addDays(today, -1);
  let source: WeatherSource;
  if (startDate >= firstForecastDate) {
    source = 'forecast';
  } else if (endDate <= lastArchiveDate) {
    source = 'archive';
  } else {
    return fail({
      code: 'RANGE_SPANS_SOURCES',
      message:
        `The period mixes historical data (available up to ${lastArchiveDate}) and recent or forecast data ` +
        `(available from ${firstForecastDate}). Ask for two separate periods.`,
      details: { lastArchiveDate, firstForecastDate },
    });
  }

  const variables = [...new Set(query.variables)];
  if (variables.length < query.variables.length) notes.push({ code: 'DUPLICATE_VARIABLES_REMOVED' });

  return { ok: true, plan: { source, startDate, endDate, granularity, variables, notes } };
}
