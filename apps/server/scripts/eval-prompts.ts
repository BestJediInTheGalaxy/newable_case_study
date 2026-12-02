/**
 * Runs example questions through the real model with the real tool, and prints what the model
 * asked for, what it answered, and how long it took. Used to pick a Nebius model.
 *
 * Usage: npm run eval:prompts -w @app/server [-- model-id another-model-id]
 * Without arguments, uses NEBIUS_MODEL.
 */
import type { Granularity, WeatherErrorCode, WeatherToolOutput } from '@app/shared';
import { generateText, isStepCount } from 'ai';
import { buildInstructions } from '../src/ai/instructions.js';
import { chatModel } from '../src/ai/model.js';
import { tools } from '../src/ai/tools.js';
import { config } from '../src/config.js';
import { todayIn } from '../src/weather/dates.js';

type Expectation = {
  /** Should the tool be called? 'either' when answering directly is also fine. */
  tool: boolean | 'either';
  /** If the tool is called, it should fail with this code. */
  error?: WeatherErrorCode;
  /** Every place found should be in this country (ISO code). */
  country?: string;
  /** The period asked for should start on this date. */
  startDate?: string;
  granularity?: Granularity;
};

const today = todayIn();

const cases: Array<{ prompt: string; expect: Expectation }> = [
  { prompt: 'Quelle température fera-t-il à Lyon cette semaine ?', expect: { tool: true, startDate: today } },
  { prompt: 'Compare la pluie à Paris et à Marseille ces trois derniers jours.', expect: { tool: true, country: 'FR' } },
  { prompt: 'Le vent à Brest demain, heure par heure.', expect: { tool: true, country: 'FR', granularity: 'hourly' } },
  { prompt: 'Compare les températures à Lyon et Marseille demain', expect: { tool: true, granularity: 'hourly' } },
  { prompt: 'Va-t-il neiger à Chamonix ce week-end ?', expect: { tool: true } },
  { prompt: 'Températures à Bordeaux, Lille, Strasbourg et Nice sur les 10 prochains jours.', expect: { tool: true } },
  { prompt: 'Météo à Paris demain', expect: { tool: true, country: 'FR', granularity: 'hourly' } },
  // Refusing straight away from the limits in the instructions is fine too.
  { prompt: 'Quel temps fera-t-il à Nice dans 30 jours ?', expect: { tool: 'either', error: 'TOO_FAR_IN_FUTURE' } },
  { prompt: 'Quelles températures à Londres en juillet 1990 ?', expect: { tool: true, country: 'GB' } },
  { prompt: 'How sunny was Madrid last month?', expect: { tool: true } },
  { prompt: 'Écris-moi un poème sur les chats.', expect: { tool: false } },
];

const models = process.argv.slice(2).length > 0 ? process.argv.slice(2) : [config.NEBIUS_MODEL];

type Row = { model: string; ok: boolean; ms: number; tokens: number };
const rows: Row[] = [];

for (const modelId of models) {
  console.log(`\n=== ${modelId}\n`);
  for (const { prompt, expect } of cases) {
    const started = performance.now();
    try {
      const result = await generateText({
        model: chatModel(modelId),
        instructions: buildInstructions(),
        prompt,
        tools,
        stopWhen: isStepCount(4),
      });
      const ms = Math.round(performance.now() - started);

      const calls = result.steps.flatMap((step) => step.toolCalls);
      const outputs = result.steps.flatMap((step) => step.toolResults).map((r) => r.output as WeatherToolOutput);
      const ok = meetsExpectation(expect, calls.length > 0, outputs.at(-1));
      const tokens = result.totalUsage.totalTokens ?? 0;
      rows.push({ model: modelId, ok, ms, tokens });

      console.log(`${ok ? '✓' : '✗'} ${prompt}  (${ms} ms, ${tokens} tokens)`);
      for (const call of calls) console.log(`  → ${call.toolName} ${JSON.stringify(call.input)}`);
      for (const output of outputs) {
        console.log(
          output.ok
            ? `  ← ok: ${output.result.source}, ${output.result.granularity}, ${output.result.locations.map((l) => `${l.name} (${l.country})`).join(' / ')}`
            : `  ← ${output.error.code}: ${output.error.message}`,
        );
      }
      console.log(`  « ${result.text.trim()} »\n`);
    } catch (error) {
      const ms = Math.round(performance.now() - started);
      rows.push({ model: modelId, ok: false, ms, tokens: 0 });
      console.log(`✗ ${prompt}  (${ms} ms)\n  error: ${error instanceof Error ? error.message : String(error)}\n`);
    }
  }
}

function meetsExpectation(expect: Expectation, called: boolean, output: WeatherToolOutput | undefined): boolean {
  if (expect.tool !== 'either' && called !== expect.tool) return false;
  if (!output) return true;
  if (!output.ok) return output.error.code === expect.error;
  if (expect.error) return false;
  if (expect.country && output.result.locations.some((l) => l.countryCode !== expect.country)) return false;
  if (expect.startDate && output.result.startDate !== expect.startDate) return false;
  if (expect.granularity && output.result.granularity !== expect.granularity) return false;
  return true;
}

console.log('\n=== Summary\n');
for (const model of models) {
  const own = rows.filter((r) => r.model === model);
  const passed = own.filter((r) => r.ok).length;
  const ms = own.map((r) => r.ms).sort((a, b) => a - b);
  const median = ms[Math.floor(ms.length / 2)] ?? 0;
  const tokens = own.reduce((sum, r) => sum + r.tokens, 0);
  console.log(`${model}: ${passed}/${own.length} as expected, median ${median} ms, ${tokens} tokens in total`);
}
