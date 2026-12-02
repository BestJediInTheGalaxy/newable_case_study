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

  it('prefers a French homonym of comparable size over a bigger foreign place', () => {
    const body = {
      results: [
        { name: 'Brest', latitude: 52.1, longitude: 23.7, country: 'Biélorussie', country_code: 'BY', admin1: 'Brest', population: 300715 },
        { name: 'Brest', latitude: 48.39, longitude: -4.49, country: 'France', country_code: 'FR', admin1: 'Bretagne', population: 139926 },
      ],
    };
    expect(pickPlace({ name: 'Brest' }, body)).toMatchObject({ country: 'France', region: 'Bretagne', ambiguous: true });
  });

  it('keeps a much bigger foreign place over a small French one', () => {
    const body = {
      results: [
        { name: 'Valence', latitude: 39.47, longitude: -0.38, country: 'Espagne', country_code: 'ES', admin1: 'Valence', population: 814208 },
        { name: 'Valence', latitude: 44.93, longitude: 4.89, country: 'France', country_code: 'FR', admin1: 'Auvergne-Rhône-Alpes', population: 64726 },
      ],
    };
    expect(pickPlace({ name: 'Valence' }, body)).toMatchObject({ country: 'Espagne', ambiguous: false });
  });

  it('returns null when nothing matches', () => {
    expect(pickPlace({ name: 'Xyzzy' }, {})).toBeNull();
    expect(pickPlace({ name: 'Xyzzy' }, { results: [] })).toBeNull();
  });
});
