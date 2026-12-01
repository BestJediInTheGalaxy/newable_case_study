/**
 * Runs the weather service against the live Open-Meteo APIs, without the LLM.
 * Usage: npm run smoke:weather -w @app/server
 */
import type { WeatherQuery } from '@app/shared';
import { addDays, todayIn } from '../src/weather/dates.js';
import { getWeather, summarize } from '../src/weather/index.js';

const today = todayIn();
const chart = { type: 'auto', title: 'Smoke test' } as const;

const cases: Array<[label: string, query: WeatherQuery]> = [
  [
    'Lyon, cette semaine, température horaire',
    { locations: [{ name: 'Lyon' }], startDate: today, endDate: addDays(today, 6), variables: ['temperature'], granularity: 'hourly', chart },
  ],
  [
    'Paris vs Marseille, pluie des 3 derniers jours',
    { locations: [{ name: 'Paris' }, { name: 'Marseille' }], startDate: addDays(today, -3), endDate: addDays(today, -1), variables: ['precipitation'], granularity: 'daily', chart },
  ],
  [
    'Paris vs New York (deux fuseaux), température journalière',
    { locations: [{ name: 'Paris' }, { name: 'New York' }], startDate: today, endDate: addDays(today, 2), variables: ['temperature'], granularity: 'daily', chart },
  ],
  [
    'Londres, juillet 1990 (API historique)',
    { locations: [{ name: 'Londres', countryCode: 'GB' }], startDate: '1990-07-01', endDate: '1990-07-31', variables: ['temperature', 'precipitation'], granularity: 'daily', chart },
  ],
  [
    'Paris dans 30 jours (doit être refusé)',
    { locations: [{ name: 'Paris' }], startDate: addDays(today, 30), endDate: addDays(today, 31), variables: ['temperature'], granularity: 'daily', chart },
  ],
  [
    'Lieu inexistant',
    { locations: [{ name: 'Qwertzuiopville' }], startDate: today, endDate: today, variables: ['temperature'], granularity: 'daily', chart },
  ],
];

console.log(`Today (Paris): ${today}\n`);
for (const [label, query] of cases) {
  const started = performance.now();
  const output = await getWeather(query);
  const ms = Math.round(performance.now() - started);

  console.log(`■ ${label}  (${ms} ms)`);
  if (!output.ok) {
    console.log(`  error ${output.error.code}: ${output.error.message}\n`);
    continue;
  }
  const { result } = output;
  const summary = summarize(result);
  console.log(`  ${result.source} · ${result.granularity} · ${result.time.length} points · ${result.series.length} series`);
  for (const l of result.locations) console.log(`  place: ${l.name}, ${l.region}, ${l.country} (${l.timezone})${l.ambiguous ? ' [ambiguous]' : ''}`);
  for (const s of summary.series) {
    const stat = s.stat ? ` ${s.stat}` : '';
    const total = s.total !== undefined ? ` total=${s.total}` : '';
    console.log(`  ${s.location} ${s.variable}${stat}: min=${s.min?.value} max=${s.max?.value} mean=${s.mean}${total} ${s.unit}`);
  }
  if (result.notes.length) console.log(`  notes: ${result.notes.map((n) => n.code).join(', ')}`);
  console.log(`  summary for the model: ~${JSON.stringify(summary).length} chars vs full result ${JSON.stringify(result).length} chars\n`);
}

// Same request again: should come from the in-memory cache.
const started = performance.now();
await getWeather(cases[0]![1]);
console.log(`Repeat of the first request (cached): ${Math.round(performance.now() - started)} ms`);
