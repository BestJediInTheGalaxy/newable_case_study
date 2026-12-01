import {
  VARIABLE_INFO,
  type ResolvedLocation,
  type SeriesStat,
  type WeatherNote,
  type WeatherResult,
  type WeatherVariable,
} from '@app/shared';

type Extreme = { value: number; time: string };

export type SeriesSummary = {
  location: string;
  variable: WeatherVariable;
  stat?: SeriesStat;
  unit: string;
  min?: Extreme;
  max?: Extreme;
  mean?: number;
  /** Only for quantities that add up over time (precipitation, snowfall, daily sums). */
  total?: number;
  missingValues?: number;
};

/**
 * What the LLM sees instead of the raw data: a few hundred tokens whatever the period length.
 * The model writes its comment from this; the numbers on screen come from the full result.
 */
export type WeatherSummary = {
  source: WeatherResult['source'];
  granularity: WeatherResult['granularity'];
  startDate: string;
  endDate: string;
  pointsPerSeries: number;
  locations: Array<{ asked: string; resolved: string; ambiguous: boolean }>;
  series: SeriesSummary[];
  notes: WeatherNote[];
};

const round = (n: number) => Math.round(n * 10) / 10;

export function describePlace(location: Pick<ResolvedLocation, 'name' | 'region' | 'country'>): string {
  return [location.name, location.region, location.country].filter(Boolean).join(', ');
}

export function summarize(result: WeatherResult): WeatherSummary {
  return {
    source: result.source,
    granularity: result.granularity,
    startDate: result.startDate,
    endDate: result.endDate,
    pointsPerSeries: result.time.length,
    locations: result.locations.map((l) => ({
      asked: l.query,
      resolved: describePlace(l),
      ambiguous: l.ambiguous,
    })),
    series: result.series.map((series) => {
      const summary: SeriesSummary = {
        location: result.locations[series.location]?.name ?? '?',
        variable: series.variable,
        ...(series.stat && { stat: series.stat }),
        unit: series.unit,
      };

      const points = series.values.flatMap((value, i) => (value === null ? [] : [{ value, time: result.time[i]! }]));
      const missing = series.values.length - points.length;
      if (missing > 0) summary.missingValues = missing;
      if (points.length === 0) return summary;

      let min = points[0]!;
      let max = points[0]!;
      let total = 0;
      for (const p of points) {
        if (p.value < min.value) min = p;
        if (p.value > max.value) max = p;
        total += p.value;
      }

      summary.min = { value: round(min.value), time: min.time };
      summary.max = { value: round(max.value), time: max.time };
      summary.mean = round(total / points.length);
      if (VARIABLE_INFO[series.variable].kind === 'accumulation' || series.stat === 'sum') {
        summary.total = round(total);
      }
      return summary;
    }),
    notes: result.notes,
  };
}
