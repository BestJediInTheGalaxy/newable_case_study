import { describe, expect, it } from 'vitest';
import { buildGeocodingUrl, pickPlace } from './geocoding.js';

const parisResults = {
  results: [
    { name: 'Paris', latitude: 48.85, longitude: 2.35, country: 'France', country_code: 'FR', admin1: 'Île-de-France', population: 2138551 },
    { name: 'Paris', latitude: 33.66, longitude: -95.56, country: 'États-Unis', country_code: 'US', admin1: 'Texas', population: 24782 },
  ],
};

describe('buildGeocodingUrl', () => {
  it('asks for French names and filters by country when known', () => {
    const url = new URL(buildGeocodingUrl({ name: 'Lyon', countryCode: 'FR' }));
    expect(url.searchParams.get('name')).toBe('Lyon');
    expect(url.searchParams.get('language')).toBe('fr');
    expect(url.searchParams.get('countryCode')).toBe('FR');
  });

  it('drops a country written into the name', () => {
    const url = new URL(buildGeocodingUrl({ name: 'Paris, France' }));
    expect(url.searchParams.get('name')).toBe('Paris');
  });
});

describe('pickPlace', () => {
  it('takes the top result', () => {
    expect(pickPlace({ name: 'Paris' }, parisResults)).toEqual({
      query: 'Paris',
      name: 'Paris',
      region: 'Île-de-France',
      country: 'France',
      countryCode: 'FR',
      latitude: 48.85,
      longitude: 2.35,
      ambiguous: false, // Paris, Texas is far smaller
    });
  });

  it('flags a homonym of comparable size', () => {
    const body = {
      results: [
        { name: 'Saint-Denis', latitude: -20.88, longitude: 55.45, country_code: 'RE', admin1: 'La Réunion', population: 145022 },
        { name: 'Saint-Denis', latitude: 48.94, longitude: 2.36, country_code: 'FR', admin1: 'Île-de-France', population: 106785 },
      ],
    };
    expect(pickPlace({ name: 'Saint-Denis' }, body)?.ambiguous).toBe(true);
  });

  it('returns null when nothing matches', () => {
    expect(pickPlace({ name: 'Xyzzy' }, {})).toBeNull();
    expect(pickPlace({ name: 'Xyzzy' }, { results: [] })).toBeNull();
  });
});
