import { STAT_LABELS, VARIABLE_INFO, type WeatherResult } from '@app/shared';

// Mid-tone colours, readable on light and dark backgrounds.
const PALETTE = ['#3b82f6', '#f97316', '#10b981', '#a855f7'];

export type Mark = 'line' | 'bar' | 'area';

export type SeriesView = {
  key: string;
  label: string;
  unit: string;
  color: string;
  mark: Mark;
  /** min and max are drawn dashed around a solid mean (a lone daily max stays solid). */
  dashed: boolean;
  /** One axis per unit; only the first two are shown. */
  axisId: string;
};

export function describeSeries(result: WeatherResult): SeriesView[] {
  const multipleCities = result.locations.length > 1;
  const variables = [...new Set(result.series.map((s) => s.variable))];

  return result.series.map((series, index) => {
    const info = VARIABLE_INFO[series.variable];
    const city = multipleCities ? `${result.locations[series.location]?.name ?? '?'} · ` : '';
    const stat = series.stat && series.stat !== 'sum' ? ` ${STAT_LABELS[series.stat]}` : '';
    const colorIndex = multipleCities ? series.location : variables.indexOf(series.variable);
    const mark: Mark =
      result.chart.type === 'auto' ? (info.kind === 'accumulation' ? 'bar' : 'line') : result.chart.type;

    return {
      key: `s${index}`,
      label: `${city}${info.label}${stat}`,
      unit: series.unit,
      color: PALETTE[colorIndex % PALETTE.length]!,
      mark,
      dashed:
        (series.stat === 'min' || series.stat === 'max') &&
        result.series.some((s) => s.location === series.location && s.variable === series.variable && s.stat === 'mean'),
      axisId: series.unit,
    };
  });
}

export type Row = { time: string } & Record<string, number | null | string>;

/** One row per point in time, one column per series (keyed s0, s1…). */
export function toRows(result: WeatherResult): Row[] {
  return result.time.map((time, i) => {
    const row: Row = { time };
    result.series.forEach((series, index) => {
      row[`s${index}`] = series.values[i] ?? null;
    });
    return row;
  });
}
