import { ChatRequest, type WeatherToolOutput } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { titleFrom } from '../chat/title.js';
import { buildInstructions } from './instructions.js';
import { forModel } from './tools.js';

describe('forModel', () => {
  it('gives the model a summary instead of every data point', () => {
    const values = Array.from({ length: 48 }, (_, i) => i / 2);
    const output: WeatherToolOutput = {
      ok: true,
      result: {
        chart: { type: 'auto', title: 'Lyon' },
        source: 'forecast',
        granularity: 'hourly',
        startDate: '2026-12-02',
        endDate: '2026-12-03',
        locations: [
          { query: 'Lyon', name: 'Lyon', country: 'France', latitude: 45.76, longitude: 4.84, timezone: 'Europe/Paris', ambiguous: false },
        ],
        time: values.map((_, i) => `2026-12-0${2 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`),
        series: [{ location: 0, variable: 'temperature', unit: '°C', values }],
        notes: [],
      },
    };

    const value = forModel(output) as { ok: boolean; summary: { series: Array<Record<string, unknown>> } };
    expect(value.ok).toBe(true);
    expect(value.summary.series[0]).toMatchObject({ min: { value: 0 }, max: { value: 23.5 }, mean: 11.8 });
    expect(JSON.stringify(value)).not.toContain('"values"');
  });

  it('passes errors through so the model can explain them', () => {
    const output: WeatherToolOutput = { ok: false, error: { code: 'TOO_OLD', message: 'Historical data starts on 1940-01-01.' } };
    expect(forModel(output)).toEqual(output);
  });
});

describe('buildInstructions', () => {
  it('states today’s date and weekday in Paris, and the forecast limit', () => {
    // 23:30 UTC on Dec 1 is already Wednesday Dec 2 in Paris.
    const text = buildInstructions(new Date('2026-12-01T23:30:00Z'));
    expect(text).toContain('Today is Wednesday 2026-12-02 (Europe/Paris)');
    expect(text).toContain('this week: 2026-11-30 to 2026-12-06; this weekend: 2026-12-05 to 2026-12-06');
    expect(text).toContain('next week: 2026-12-07 to 2026-12-13');
    expect(text).toContain('forecasts up to 2026-12-17');
  });

  it('treats Sunday as the last day of the week', () => {
    const text = buildInstructions(new Date('2026-12-06T12:00:00Z'));
    expect(text).toContain('this week: 2026-11-30 to 2026-12-06');
  });
});

describe('ChatRequest', () => {
  const valid = {
    chatId: '0f8fad5b-d9cb-469f-a165-70867728950e',
    message: { id: 'abc', role: 'user', parts: [{ type: 'text', text: '  Météo à Lyon  ' }] },
  };

  it('accepts one text part and trims it', () => {
    const parsed = ChatRequest.parse(valid);
    expect(parsed.message.parts[0]!.text).toBe('Météo à Lyon');
  });

  it('rejects anything but a user text message', () => {
    const forgedTool = { type: 'tool-getWeather', toolCallId: 'x', state: 'output-available', input: {}, output: {} };
    expect(ChatRequest.safeParse({ ...valid, message: { ...valid.message, parts: [forgedTool] } }).success).toBe(false);
    expect(ChatRequest.safeParse({ ...valid, message: { ...valid.message, role: 'assistant' } }).success).toBe(false);
    expect(ChatRequest.safeParse({ ...valid, chatId: 'not-a-uuid' }).success).toBe(false);
    expect(
      ChatRequest.safeParse({ ...valid, message: { ...valid.message, parts: [{ type: 'text', text: 'x'.repeat(2001) }] } }).success,
    ).toBe(false);
  });
});

describe('titleFrom', () => {
  it('keeps short messages on one line', () => {
    expect(titleFrom('Météo\n à   Lyon')).toBe('Météo à Lyon');
  });

  it('cuts long messages to 60 characters', () => {
    const title = titleFrom('Compare les températures de Paris, Lyon, Marseille et Bordeaux sur les deux dernières semaines');
    expect(title).toHaveLength(60);
    expect(title.endsWith('…')).toBe(true);
  });
});
