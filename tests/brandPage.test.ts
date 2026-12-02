import { test } from 'node:test';
import assert from 'node:assert/strict';


import { BRAND_CONFIG } from '../src/lib/brands.ts';
import {
  BRAND_PAGE_TOP_PROVINCES,
  brandPageDataDate,
  brandPageInitialBrand,
  brandPageKeys,
  brandPagePath,
  brandSitemapEntries,
  isBrandKey,
  brandPageStats,
} from '../src/lib/brandPage.ts';
import type { Gasolinera, PreciosCombustible } from '../src/lib/miteco.ts';
import { calcularTodasLasStats } from '../src/lib/miteco.ts';
import { absoluteUrl } from '../src/lib/site.ts';
import { buildBrandDescription, buildBrandTitle } from '../src/lib/pageSeoText.ts';
import { DESCRIPTION_MAX_LENGTH, DESCRIPTION_MIN_LENGTH, TITLE_BRAND_SUFFIX, TITLE_MAX_LENGTH } from '../src/lib/seoText.ts';

const EMPTY_PRICES: PreciosCombustible = {
  gasolina95: null,
  diesel: null,
  dieselPremium: null,
  gasolina98: null,
  glp: null,
  gnc: null,
  gnl: null,
  dieselB: null,
  adblue: null,
};

function brandTestStation(id: string, rotulo: string, provincia: string, precios: Partial<PreciosCombustible>): Gasolinera {
  return {
    id,
    slug: id,
    rotulo,
    direccion: '',
    cp: '',
    localidad: '',
    idMunicipio: '',
    municipio: '',
    municipioSlug: '',
    idProvincia: '',
    provincia,
    provinciaSlug: provincia.toLowerCase(),
    horario: '',
    lat: 0,
    lon: 0,
    tipoVenta: 'P',
    remision: '',
    precios: { ...EMPTY_PRICES, ...precios },
  };
}

const SAMPLE = [
  brandTestStation('1', 'REPSOL', 'Madrid', { gasolina95: 1.5, diesel: 1.4 }),
  brandTestStation('2', 'E.S. REPSOL', 'Madrid', { gasolina95: 1.6, diesel: null }),
  brandTestStation('3', 'REPSOL', 'Álava', { gasolina95: null, diesel: 1.3 }),
  brandTestStation('4', 'REPSOL', 'Álava', { gasolina95: 1.7 }),
  brandTestStation('5', 'SHELL', 'Madrid', { gasolina95: 1.2, diesel: 1.1 }),
];
const NATIONAL = calcularTodasLasStats(SAMPLE);

test('brandPageStats cuenta solo las estaciones de la marca', () => {
  const stats = brandPageStats('repsol', SAMPLE, NATIONAL);
  assert.equal(stats.estaciones, 4);
  assert.equal(stats.nombre, 'Repsol');
  assert.equal(stats.clave, 'repsol');
});

test('brandPageStats ignora los precios nulos en las medias de la marca', () => {
  const { mediaMarca } = brandPageStats('repsol', SAMPLE, NATIONAL);
  assert.equal(mediaMarca.gasolina95, 1.6);
  assert.equal(mediaMarca.diesel, 1.35);
  assert.equal('glp' in mediaMarca, false);
});

test('brandPageStats toma la media nacional de los stats recibidos', () => {
  const { mediaNacional } = brandPageStats('repsol', SAMPLE, NATIONAL);
  assert.equal(mediaNacional.gasolina95, NATIONAL.gasolina95.avg);
  assert.equal('adblue' in mediaNacional, false);
});


test(`brandPageStats limita a ${BRAND_PAGE_TOP_PROVINCES} provincias`, () => {
  const many = Array.from({ length: BRAND_PAGE_TOP_PROVINCES + 3 }, (_, i) =>
    brandTestStation(String(i), 'REPSOL', `Provincia ${String(i).padStart(2, '0')}`, { gasolina95: 1.5 })
  );
  assert.equal(brandPageStats('repsol', many, NATIONAL).provinciasTop.length, BRAND_PAGE_TOP_PROVINCES);
});

test('brandPageStats de una marca sin estaciones devuelve ceros y mapas vacíos', () => {
  const stats = brandPageStats('tamoil', SAMPLE, NATIONAL);
  assert.equal(stats.estaciones, 0);
  assert.deepEqual(stats.mediaMarca, {});
  assert.deepEqual(stats.provinciasTop, []);
});

test('brandPageStats lanza Error con una clave desconocida', () => {
  assert.throws(() => brandPageStats('inexistente', SAMPLE, NATIONAL), /Marca desconocida "inexistente"/);
  assert.throws(() => brandPageStats('toString', SAMPLE, NATIONAL), /Marca desconocida/);
});

test('brandPageKeys devuelve las claves de BRAND_CONFIG', () => {
  assert.deepEqual(brandPageKeys(), Object.keys(BRAND_CONFIG));
});

test('brandPageInitialBrand: sin prop o con clave inválida el filtro queda vacío (como la portada)', () => {
  assert.equal(brandPageInitialBrand(undefined), '');
  assert.equal(brandPageInitialBrand(''), '');
  assert.equal(brandPageInitialBrand('inexistente'), '');
  assert.equal(brandPageInitialBrand('repsol'), 'repsol');
});

test('brandPageDataDate extrae el día de la fecha de MITECO', () => {
  assert.equal(brandPageDataDate('16/11/2026 13:06:34'), '16/11/2026');
  assert.equal(brandPageDataDate('sin formato'), 'sin formato');
});

test('SEO de las páginas de marca: título ≤ 65, descripción 120-160 y única', () => {
  const descriptions = new Set<string>();
  for (const brand of Object.values(BRAND_CONFIG)) {
    const title = buildBrandTitle(brand.name) + TITLE_BRAND_SUFFIX;
    assert.ok(title.length <= TITLE_MAX_LENGTH, title);
    const description = buildBrandDescription({ name: brand.name, stations: 1234, avgG95: 1.459 });
    assert.ok(description.length >= DESCRIPTION_MIN_LENGTH && description.length <= DESCRIPTION_MAX_LENGTH, description);
    assert.match(description, /1\.234 estaciones|1234 estaciones/);
    assert.match(description, /1,459 €\/l/);
    descriptions.add(description);
  }
  assert.equal(descriptions.size, Object.keys(BRAND_CONFIG).length);
});

test('la descripción de marca sigue siendo válida sin precio medio', () => {
  const description = buildBrandDescription({ name: 'Repsol', stations: 1, avgG95: null });
  assert.ok(description.length >= DESCRIPTION_MIN_LENGTH && description.length <= DESCRIPTION_MAX_LENGTH, description);
  assert.match(description, /1 estación /);
});

test('brandPageStats ordena las provincias por número de estaciones, de más a menos', () => {
  const stations = [
    brandTestStation('1', 'REPSOL', 'Álava', {}),
    brandTestStation('2', 'REPSOL', 'Madrid', {}),
    brandTestStation('3', 'REPSOL', 'Zamora', {}),
    brandTestStation('4', 'REPSOL', 'Madrid', {}),
    brandTestStation('5', 'REPSOL', 'Zamora', {}),
    brandTestStation('6', 'REPSOL', 'Madrid', {}),
  ];
  assert.deepEqual(brandPageStats('repsol', stations, NATIONAL).provinciasTop, [
    { slug: 'madrid', nombre: 'Madrid', estaciones: 3 },
    { slug: 'zamora', nombre: 'Zamora', estaciones: 2 },
    { slug: 'álava', nombre: 'Álava', estaciones: 1 },
  ]);
});

test('brandPageStats desempata por nombre en orden alfabético español', () => {
  const stations = [
    brandTestStation('1', 'REPSOL', 'Zamora', {}),
    brandTestStation('2', 'REPSOL', 'Álava', {}),
    brandTestStation('3', 'REPSOL', 'Madrid', {}),
  ];
  assert.deepEqual(
    brandPageStats('repsol', stations, NATIONAL).provinciasTop.map((province) => province.nombre),
    ['Álava', 'Madrid', 'Zamora']
  );
});

test('isBrandKey acepta solo claves de BRAND_CONFIG', () => {
  assert.equal(isBrandKey('repsol'), true);
  assert.equal(isBrandKey('toString'), false);
  assert.equal(isBrandKey(''), false);
});

test('brandPagePath devuelve la ruta interna de la marca', () => {
  assert.equal(brandPagePath('repsol'), '/marca/repsol');
});

test('brandSitemapEntries genera una entrada por marca con su URL, fecha y prioridad', () => {
  const lastModified = new Date('2026-12-02T00:00:00Z');
  const entries = brandSitemapEntries(lastModified);
  assert.equal(entries.length, 14);
  assert.deepEqual(
    entries.map((entry) => entry.url),
    brandPageKeys().map((key) => absoluteUrl(brandPagePath(key)))
  );
  for (const entry of entries) {
    assert.equal(entry.priority, 0.8);
    assert.equal(entry.lastModified, lastModified);
  }
});
