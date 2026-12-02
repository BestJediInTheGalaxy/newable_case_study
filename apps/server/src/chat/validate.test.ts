import { describe, expect, it, vi } from 'vitest';
import { keepValid } from './validate.js';

describe('keepValid', () => {
  it('keeps valid messages and skips the ones that no longer match the schemas', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const user = { id: 'u1', role: 'user', parts: [{ type: 'text', text: 'Météo à Lyon' }] };
    const oldTool = {
      id: 'a1',
      role: 'assistant',
      // A tool output that the current input schema refuses (no places).
      parts: [{ type: 'tool-getWeather', toolCallId: 'c1', state: 'output-available', input: { locations: [] }, output: {} }],
    };
    const answer = { id: 'a2', role: 'assistant', parts: [{ type: 'text', text: 'Il fera doux.' }] };

    const valid = await keepValid([user, oldTool, answer]);

    expect(valid.map((m) => m.id)).toEqual(['u1', 'a2']);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]![0]).toContain('a1');
    warn.mockRestore();
  });
});
