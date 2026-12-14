import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isMunicipalityIndexable,
  MIN_STATIONS_FOR_INDEXED_MUNICIPALITY,
  municipalityRobotsMetadata,
} from '../src/lib/seo.ts';

test('el umbral de municipio indexable es 3', () => {
  assert.equal(MIN_STATIONS_FOR_INDEXED_MUNICIPALITY, 3);
});

test('isMunicipalityIndexable: 0, 1 y 2 gasolineras no; 3 y 50 sí', () => {
  for (const count of [0, 1, 2]) assert.equal(isMunicipalityIndexable(count), false);
  for (const count of [3, 50]) assert.equal(isMunicipalityIndexable(count), true);
});

test('municipalityRobotsMetadata: 2 gasolineras dan noindex, follow', () => {
  assert.deepEqual(municipalityRobotsMetadata(2), { robots: { index: false, follow: true } });
});

test('municipalityRobotsMetadata: 3 gasolineras no añaden robots', () => {
  assert.deepEqual(municipalityRobotsMetadata(3), {});
});
