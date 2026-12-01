import type { WeatherResult } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { describePlace, summarize } from './summary.js';

const result: WeatherResult = {
  chart: { type: 'auto', title: 'Paris' },
  source: 'forecast',
  granularity: 'daily',
  startDate: '2026-12-01',
  endDate: '2026-12-04',
  locations: [
    {
      query: 'Paris',
      name: 'Paris',
      region: 'Île-de-France',
      country: 'France',
      latitude: 48.85,
      longitude: 2.35,
      timezone: 'Europe/Paris',
      ambiguous: false,
    },
  ],
  time: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'],
  series: [
    { location: 0, variable: 'temperature', stat: 'max', unit: '°C', values: [7.14, 10.1, null, 5.85] },
    { location: 0, variable: 'precipitation', stat: 'sum', unit: 'mm', values: [0, 0.52, 2.25, 0] },
    { location: 0, variable: 'humidity', stat: 'mean', unit: '%', values: [null, null, null, null] },
  ],
  notes: [],
};

describe('summarize', () => {
  const summary = summarize(result);

  it('describes the places as resolved', () => {
    expect(summary.locations).toEqual([
      { asked: 'Paris', resolved: 'Paris, Île-de-France, France', ambiguous: false },
    ]);
    expect(summary.pointsPerSeries).toBe(4);
  });

  it('gives extremes with their dates and a rounded mean, skipping missing values', () => {
    expect(summary.series[0]).toEqual({
      location: 'Paris',
      variable: 'temperature',
      stat: 'max',
      unit: '°C',
      min: { value: 5.9, time: '2026-12-04' },
      max: { value: 10.1, time: '2026-12-02' },
      mean: 7.7,
      missingValues: 1,
    });
  });

  it('adds a total only for quantities that add up', () => {
    expect(summary.series[0]?.total).toBeUndefined();
    expect(summary.series[1]?.total).toBe(2.8);
  });

  it('reports a series with no data instead of inventing numbers', () => {
    expect(summary.series[2]).toEqual({
      location: 'Paris',
      variable: 'humidity',
      stat: 'mean',
      unit: '%',
      missingValues: 4,
    });
  });
});

describe('describePlace', () => {
  it('skips missing parts', () => {
    expect(describePlace({ name: 'Lyon', country: 'France' })).toBe('Lyon, France');
  });
});
