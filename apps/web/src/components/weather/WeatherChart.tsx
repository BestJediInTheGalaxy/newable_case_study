import type { WeatherResult } from '@app/shared';
import { useMemo } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatAxisValue, formatTick, formatTimeLong, formatValue } from '../../lib/format';
import { describeSeries, toRows } from './series';

const MAX_VISIBLE_AXES = 2;

/** Keeps the server's series order (min, mean, max) instead of Recharts' alphabetical sort. */
const bySeriesIndex = (item: { dataKey?: unknown }) => Number(String(item.dataKey).slice(1));

// Loaded lazily: Recharts is most of the JavaScript and only needed once a chart is shown.
export default function WeatherChart({ result }: { result: WeatherResult }) {
  const series = useMemo(() => describeSeries(result), [result]);
  const rows = useMemo(() => toRows(result), [result]);
  const units = [...new Set(series.map((s) => s.unit))];
  const unitOf = new Map(series.map((s) => [s.key, s.unit]));

  return (
    <div className="h-72 text-zinc-500 dark:text-zinc-400">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="currentColor" strokeOpacity={0.15} vertical={false} />
          <XAxis
            dataKey="time"
            tickFormatter={formatTick}
            minTickGap={24}
            tick={{ fill: 'currentColor', fontSize: 12 }}
            stroke="currentColor"
            strokeOpacity={0.3}
          />
          {units.map((unit, i) => (
            <YAxis
              key={unit}
              yAxisId={unit}
              orientation={i === 0 ? 'left' : 'right'}
              hide={i >= MAX_VISIBLE_AXES}
              tickFormatter={(value: number) => formatAxisValue(value, unit)}
              tick={{ fill: 'currentColor', fontSize: 12 }}
              stroke="currentColor"
              strokeOpacity={0.3}
              width={64}
            />
          ))}
          <Tooltip
            labelFormatter={(label) => formatTimeLong(String(label))}
            itemSorter={bySeriesIndex}
            formatter={(value, _name, item) => formatValue(Number(value), unitOf.get(String(item.dataKey)) ?? '')}
            contentStyle={{
              backgroundColor: 'var(--chart-tooltip-bg)',
              borderColor: 'var(--chart-tooltip-border)',
              borderRadius: 8,
              fontSize: 13,
            }}
            labelStyle={{ color: 'var(--chart-tooltip-text)', marginBottom: 4 }}
          />
          <Legend wrapperStyle={{ fontSize: 13 }} itemSorter={bySeriesIndex} />
          {series.map((s) => {
            const common = { key: s.key, dataKey: s.key, name: s.label, yAxisId: s.axisId, isAnimationActive: false };
            if (s.mark === 'bar') return <Bar {...common} fill={s.color} fillOpacity={0.8} />;
            if (s.mark === 'area')
              return <Area {...common} type="monotone" stroke={s.color} fill={s.color} fillOpacity={0.15} strokeWidth={2} />;
            return (
              <Line
                {...common}
                type="monotone"
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                dot={false}
              />
            );
          })}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
