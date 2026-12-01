import { z } from 'zod';

export const WEATHER_VARIABLES = [
  'temperature',
  'apparent_temperature',
  'precipitation',
  'snowfall',
  'wind_speed',
  'humidity',
  'cloud_cover',
  'solar_radiation',
] as const;

export const WeatherVariable = z.enum(WEATHER_VARIABLES);
export type WeatherVariable = z.infer<typeof WeatherVariable>;

/** "accumulation" variables (rain, snow) are summed over time and drawn as bars by default. */
export type VariableKind = 'instant' | 'accumulation';

/** UI-facing description of each variable. Open-Meteo parameter names stay on the server. */
export const VARIABLE_INFO: Record<WeatherVariable, { label: string; kind: VariableKind }> = {
  temperature: { label: 'Température', kind: 'instant' },
  apparent_temperature: { label: 'Température ressentie', kind: 'instant' },
  precipitation: { label: 'Précipitations', kind: 'accumulation' },
  snowfall: { label: 'Chutes de neige', kind: 'accumulation' },
  wind_speed: { label: 'Vitesse du vent', kind: 'instant' },
  humidity: { label: 'Humidité relative', kind: 'instant' },
  cloud_cover: { label: 'Couverture nuageuse', kind: 'instant' },
  solar_radiation: { label: 'Rayonnement solaire', kind: 'instant' },
};

/** How a daily value is aggregated from the hourly ones. Hourly series have no stat. */
export const SeriesStat = z.enum(['min', 'mean', 'max', 'sum']);
export type SeriesStat = z.infer<typeof SeriesStat>;

export const STAT_LABELS: Record<SeriesStat, string> = {
  min: 'min.',
  mean: 'moy.',
  max: 'max.',
  sum: 'cumul',
};

export const Granularity = z.enum(['hourly', 'daily']);
export type Granularity = z.infer<typeof Granularity>;

export const ChartType = z.enum(['auto', 'line', 'bar', 'area']);
export type ChartType = z.infer<typeof ChartType>;

// ---------------------------------------------------------------------------
// WeatherQuery: the JSON the LLM fills in (tool input).
// The .describe() texts are sent to the model as the tool's documentation.
// Only constraints JSON Schema can express live here; date logic lives in the server's rules.
// ---------------------------------------------------------------------------

const IsoDate = z.iso.date();

export const LocationQuery = z.object({
  name: z
    .string()
    .min(1)
    .max(100)
    .describe('Place name as the user wrote it, without region or country, e.g. "Lyon" or "New York".'),
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional()
    .describe('ISO 3166-1 alpha-2 country code, only when the user states or clearly implies the country, e.g. "FR".'),
});
export type LocationQuery = z.infer<typeof LocationQuery>;

export const WeatherQuery = z.object({
  locations: z
    .array(LocationQuery)
    .min(1)
    .max(4)
    .describe('One entry per place. Several places are compared on the same chart.'),
  startDate: IsoDate.describe('First day of the period, YYYY-MM-DD. Resolve relative dates from today’s date.'),
  endDate: IsoDate.describe('Last day of the period (inclusive), YYYY-MM-DD.'),
  variables: z
    .array(WeatherVariable)
    .min(1)
    .max(3)
    .describe(
      'Weather variables to fetch. temperature, apparent_temperature in °C; precipitation in mm; snowfall in cm; ' +
        'wind_speed in km/h; humidity and cloud_cover in %; solar_radiation (sunlight energy).',
    ),
  granularity: Granularity.describe('"hourly" for periods of up to 3 days, "daily" for longer periods.'),
  chart: z.object({
    type: ChartType.describe(
      '"auto" picks lines for temperatures and bars for precipitation. Use another value only if the user asks for it.',
    ),
    title: z.string().min(1).max(80).describe('Short chart title in the user’s language.'),
  }),
});
export type WeatherQuery = z.infer<typeof WeatherQuery>;



export const WeatherSource = z.enum(['forecast', 'archive']);
export type WeatherSource = z.infer<typeof WeatherSource>;

export const ResolvedLocation = z.object({
  query: z.string(),
  name: z.string(),
  region: z.string().optional(),
  country: z.string().optional(),
  countryCode: z.string().optional(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  /** Another place with the same name exists elsewhere; the most likely one was picked. */
  ambiguous: z.boolean(),
});
export type ResolvedLocation = z.infer<typeof ResolvedLocation>;

export const WeatherSeries = z.object({
  /** Index into WeatherResult.locations. */
  location: z.number().int().nonnegative(),
  variable: WeatherVariable,
  stat: SeriesStat.optional(),
  unit: z.string(),
  /** Aligned with WeatherResult.time. null where Open-Meteo has no value. */
  values: z.array(z.number().nullable()),
});
export type WeatherSeries = z.infer<typeof WeatherSeries>;

export const WeatherNote = z.discriminatedUnion('code', [
  z.object({ code: z.literal('GRANULARITY_SWITCHED_TO_DAILY'), maxHourlyDays: z.number() }),
  z.object({ code: z.literal('DUPLICATE_VARIABLES_REMOVED') }),
]);
export type WeatherNote = z.infer<typeof WeatherNote>;

export const WeatherResult = z.object({
  chart: z.object({ type: ChartType, title: z.string() }),
  source: WeatherSource,
  granularity: Granularity,
  startDate: IsoDate,
  endDate: IsoDate,
  locations: z.array(ResolvedLocation),
  /** Local time of each point: "YYYY-MM-DD" (daily) or "YYYY-MM-DDTHH:mm" (hourly), each place in its own timezone. */
  time: z.array(z.string()),
  series: z.array(WeatherSeries),
  notes: z.array(WeatherNote),
});
export type WeatherResult = z.infer<typeof WeatherResult>;

// ---------------------------------------------------------------------------
// Errors: returned (not thrown) so the LLM can explain them to the user.
// ---------------------------------------------------------------------------

export const WeatherErrorCode = z.enum([
  'INVALID_DATE_RANGE',
  'TOO_FAR_IN_FUTURE',
  'TOO_OLD',
  'RANGE_SPANS_SOURCES',
  'RANGE_TOO_LONG',
  'LOCATION_NOT_FOUND',
  'UPSTREAM_ERROR',
]);
export type WeatherErrorCode = z.infer<typeof WeatherErrorCode>;

export const WeatherError = z.object({
  code: WeatherErrorCode,
  /** English explanation for the model, which rephrases it for the user. */
  message: z.string(),
  details: z.record(z.string(), z.union([z.string(), z.number(), z.array(z.string())])).optional(),
});
export type WeatherError = z.infer<typeof WeatherError>;

export const WeatherToolOutput = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), result: WeatherResult }),
  z.object({ ok: z.literal(false), error: WeatherError }),
]);
export type WeatherToolOutput = z.infer<typeof WeatherToolOutput>;
