import type { WeatherResult } from '@app/shared';
import { lazy, memo, Suspense, useState } from 'react';
import { formatPeriod, formatPlace, noteText } from '../../lib/format';
import { WeatherTable } from './WeatherTable';

export const loadWeatherChart = () => import('./WeatherChart');
const WeatherChart = lazy(loadWeatherChart);

type View = 'chart' | 'table';

const SOURCE_LABELS: Record<WeatherResult['source'], string> = {
  forecast: 'Prévisions',
  archive: 'Historique',
};

type Props = { id: string; result: WeatherResult };

// A tool result never changes once received, but the message around it is re-created on every
// streamed token: compare by id so the chart is not re-rendered while the answer streams.
export const WeatherCard = memo(
  function WeatherCard({ result }: Props) {
    const [view, setView] = useState<View>('chart');
    const ambiguous = result.locations.some((l) => l.ambiguous);

    return (
      <section className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h2 className="font-medium">{result.chart.title}</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {result.locations.map(formatPlace).join(', ')} · {formatPeriod(result.startDate, result.endDate)}
              <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {SOURCE_LABELS[result.source]}
              </span>
            </p>
          </div>
          <div role="tablist" className="flex rounded-lg bg-zinc-100 p-0.5 text-sm dark:bg-zinc-800">
            {(['chart', 'table'] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={`rounded-md px-2.5 py-1 ${view === v ? 'bg-white shadow-sm dark:bg-zinc-950' : 'text-zinc-500 dark:text-zinc-400'}`}
              >
                {v === 'chart' ? 'Graphique' : 'Tableau'}
              </button>
            ))}
          </div>
        </header>

        {view === 'chart' ? (
          <Suspense fallback={<div className="h-72 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />}>
            <WeatherChart result={result} />
          </Suspense>
        ) : (
          <WeatherTable result={result} />
        )}

        {(result.notes.length > 0 || ambiguous) && (
          <ul className="space-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {ambiguous && <li>Plusieurs lieux portent ce nom&nbsp;: le plus probable a été retenu.</li>}
            {result.notes.map((note) => (
              <li key={note.code}>{noteText(note)}</li>
            ))}
          </ul>
        )}
      </section>
    );
  },
  (prev, next) => prev.id === next.id,
);
