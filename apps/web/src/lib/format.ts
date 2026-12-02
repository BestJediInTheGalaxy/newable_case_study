import type { ResolvedLocation, WeatherError, WeatherNote } from '@app/shared';

// Times from the API are local to each place ("2026-12-03T14:00"). They are parsed as UTC and
// formatted in UTC, so the browser's own timezone never shifts them.
const UTC = 'UTC';
const NBSP = ' ';

export function parseTime(time: string): Date {
  const [date, clock = '00:00'] = time.split('T');
  return new Date(`${date}T${clock}:00Z`);
}

const numberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
// Axis ticks can fall on quarters (0,25 mm): one decimal would round them misleadingly.
const tickNumberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const shortDay = new Intl.DateTimeFormat('fr-FR', { timeZone: UTC, day: 'numeric', month: 'short' });
const longDay = new Intl.DateTimeFormat('fr-FR', { timeZone: UTC, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const weekdayShort = new Intl.DateTimeFormat('fr-FR', { timeZone: UTC, weekday: 'short' });
const weekdayLong = new Intl.DateTimeFormat('fr-FR', { timeZone: UTC, weekday: 'long', day: 'numeric', month: 'long' });
const periodFormat = new Intl.DateTimeFormat('fr-FR', { timeZone: UTC, day: 'numeric', month: 'long', year: 'numeric' });

const hour = (date: Date) => `${date.getUTCHours()}${NBSP}h`;

export function formatAxisValue(value: number, unit: string): string {
  return `${tickNumberFormat.format(value)}${NBSP}${unit}`;
}

export function formatValue(value: number | null | undefined, unit: string): string {
  return value == null ? '–' : `${numberFormat.format(value)}${NBSP}${unit}`;
}

/** Axis tick: "3 déc." (daily) or "jeu. 14 h" (hourly). */
export function formatTick(time: string): string {
  const date = parseTime(time);
  return time.includes('T') ? `${weekdayShort.format(date)} ${hour(date)}` : shortDay.format(date);
}

/** Tooltip and table: "jeudi 3 décembre 2026" or "jeudi 3 décembre, 14 h". */
export function formatTimeLong(time: string): string {
  const date = parseTime(time);
  return time.includes('T') ? `${weekdayLong.format(date)}, ${hour(date)}` : longDay.format(date);
}

export function formatPeriod(startDate: string, endDate: string): string {
  const start = parseTime(startDate);
  return startDate === endDate ? longDay.format(start) : periodFormat.formatRange(start, parseTime(endDate));
}

/** "Lyon", "New York (États-Unis)", or with the region when the name is ambiguous. */
export function formatPlace(location: ResolvedLocation): string {
  if (location.ambiguous) {
    const where = [location.region !== location.name ? location.region : undefined, location.country].filter(Boolean);
    return where.length > 0 ? `${location.name} (${where.join(', ')})` : location.name;
  }
  return location.countryCode === 'FR' || !location.country ? location.name : `${location.name} (${location.country})`;
}

export function noteText(note: WeatherNote): string {
  switch (note.code) {
    case 'GRANULARITY_SWITCHED_TO_DAILY':
      return `Données journalières${NBSP}: le détail horaire est limité à ${note.maxHourlyDays}${NBSP}jours.`;
    case 'DUPLICATE_VARIABLES_REMOVED':
      return 'Les variables en double ont été ignorées.';
  }
}

export function errorText(error: WeatherError): string {
  const details = error.details ?? {};
  switch (error.code) {
    case 'INVALID_DATE_RANGE':
      return 'La période demandée n’est pas valide.';
    case 'TOO_FAR_IN_FUTURE':
      return typeof details.lastAvailableDate === 'string'
        ? `Les prévisions s’arrêtent au ${periodFormat.format(parseTime(details.lastAvailableDate))}.`
        : 'Les prévisions ne vont pas aussi loin.';
    case 'TOO_OLD':
      return 'Les données historiques commencent en 1940.';
    case 'RANGE_SPANS_SOURCES':
      return 'La période mélange historique et prévisions, ce qui n’est pas encore pris en charge.';
    case 'RANGE_TOO_LONG':
      return 'La période dépasse un an.';
    case 'LOCATION_NOT_FOUND':
      return Array.isArray(details.names)
        ? `Lieu introuvable${NBSP}: ${details.names.join(', ')}.`
        : 'Lieu introuvable.';
    case 'UPSTREAM_ERROR':
      return 'Le service météo ne répond pas pour le moment.';
  }
}
