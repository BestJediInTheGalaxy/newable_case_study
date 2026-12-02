import type { TextStreamPart, ToolSet } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import { keepFirstTextPerStep } from './transforms.js';

type Part = TextStreamPart<ToolSet>;

async function run(parts: Array<Record<string, unknown>>): Promise<Part[]> {
  const input = new ReadableStream<Part>({
    start(controller) {
      for (const part of parts) controller.enqueue(part as Part);
      controller.close();
    },
  });
  const output: Part[] = [];
  for await (const part of input.pipeThrough(keepFirstTextPerStep())) output.push(part);
  return output;
}

const text = (id: string, delta: string) => [
  { type: 'text-start', id },
  { type: 'text-delta', id, text: delta },
  { type: 'text-end', id },
];

describe('keepFirstTextPerStep', () => {
  it('drops a second text block in the same step', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const output = await run([
      { type: 'start-step' },
      ...text('txt-0', 'Demain, il fera doux.'),
      { type: 'reasoning-start', id: 'reasoning-0' },
      { type: 'reasoning-end', id: 'reasoning-0' },
      ...text('aitxt-1', 'Demain, il fera doux.'),
      { type: 'finish-step' },
    ]);

    expect(output.filter((p) => p.type === 'text-delta')).toHaveLength(1);
    expect(output.map((p) => p.type)).toEqual([
      'start-step',
      'text-start',
      'text-delta',
      'text-end',
      'reasoning-start',
      'reasoning-end',
      'finish-step',
    ]);
    vi.restoreAllMocks();
  });

  it('keeps the text of each step', async () => {
    const output = await run([
      { type: 'start-step' },
      ...text('txt-0', 'Je regarde.'),
      { type: 'finish-step' },
      { type: 'start-step' },
      ...text('txt-1', 'Voici la réponse.'),
      { type: 'finish-step' },
    ]);
    expect(output.filter((p) => p.type === 'text-delta')).toHaveLength(2);
  });
});
