import { WeatherQuery, type WeatherToolOutput } from '@app/shared';
import { tool, type JSONValue } from 'ai';
import { getWeather, summarize } from '../weather/index.js';

export const tools = {
  getWeather: tool({
    description:
      'Get weather data (forecast or history) for one or more places over a period, to be shown as a chart. ' +
      'Returns a summary of the data: the user sees the full chart.',
    inputSchema: WeatherQuery,

    execute: (query): Promise<WeatherToolOutput> => getWeather(query),
    toModelOutput: ({ output }) => ({ type: 'json', value: forModel(output) }),
  }),
};

export function forModel(output: WeatherToolOutput): JSONValue {
  const value = output.ok ? { ok: true, summary: summarize(output.result) } : output;
  return JSON.parse(JSON.stringify(value)) as JSONValue;
}
