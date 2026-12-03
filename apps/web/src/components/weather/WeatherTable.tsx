import type { WeatherResult } from '@app/shared';
import { useMemo } from 'react';
import { formatTimeLong, formatValue } from '../../lib/format';
import { describeSeries, toRows } from './series';

export function WeatherTable({ result }: { result: WeatherResult }) {
  const series = useMemo(() => describeSeries(result), [result]);
  const rows = useMemo(() => toRows(result), [result]);

  return (
    <div className="max-h-72 overflow-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-zinc-50 text-left dark:bg-zinc-900">
          <tr>
            <th className="px-3 py-2 font-medium">{result.granularity === 'hourly' ? 'Heure' : 'Jour'}</th>
            {series.map((s) => (
              <th key={s.key} className="px-3 py-2 text-right font-medium whitespace-nowrap">
                <span className="mr-1.5 inline-block size-2 rounded-full" style={{ backgroundColor: s.color }} />
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {rows.map((row) => (
            <tr key={row.time}>
              <td className="px-3 py-1.5 whitespace-nowrap text-zinc-500 dark:text-zinc-400">{formatTimeLong(row.time)}</td>
              {series.map((s) => (
                <td key={s.key} className="px-3 py-1.5 text-right tabular-nums whitespace-nowrap">
                  {formatValue(row[s.key] as number | null, s.unit)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
