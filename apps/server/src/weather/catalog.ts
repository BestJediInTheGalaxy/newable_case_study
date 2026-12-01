import type { Granularity, SeriesStat, WeatherVariable } from '@app/shared';

type ParamSpec = { param: string; stat?: SeriesStat };

/**
 * Our variable names → Open-Meteo parameters. Hourly and daily names differ, and some daily
 * variables give several series (temperature → min, mean, max). All of these exist in both
 * the forecast and the historical APIs (checked on 2026-12-01).
 */
export const OPEN_METEO_PARAMS: Record<WeatherVariable, { hourly: string; daily: ParamSpec[] }> = {
  temperature: {
    hourly: 'temperature_2m',
    daily: [
      { param: 'temperature_2m_min', stat: 'min' },
      { param: 'temperature_2m_mean', stat: 'mean' },
      { param: 'temperature_2m_max', stat: 'max' },
    ],
  },
  apparent_temperature: {
    hourly: 'apparent_temperature',
    daily: [{ param: 'apparent_temperature_mean', stat: 'mean' }],
  },
  precipitation: { hourly: 'precipitation', daily: [{ param: 'precipitation_sum', stat: 'sum' }] },
  snowfall: { hourly: 'snowfall', daily: [{ param: 'snowfall_sum', stat: 'sum' }] },
  wind_speed: { hourly: 'wind_speed_10m', daily: [{ param: 'wind_speed_10m_max', stat: 'max' }] },
  humidity: { hourly: 'relative_humidity_2m', daily: [{ param: 'relative_humidity_2m_mean', stat: 'mean' }] },
  cloud_cover: { hourly: 'cloud_cover', daily: [{ param: 'cloud_cover_mean', stat: 'mean' }] },
  solar_radiation: { hourly: 'shortwave_radiation', daily: [{ param: 'shortwave_radiation_sum', stat: 'sum' }] },
};

export function paramsFor(variable: WeatherVariable, granularity: Granularity): ParamSpec[] {
  const spec = OPEN_METEO_PARAMS[variable];
  return granularity === 'hourly' ? [{ param: spec.hourly }] : spec.daily;
}
