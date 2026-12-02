import type { MetadataRoute } from 'next';
import { BRAND_CONFIG, matchesBrand } from './brands.ts';
import type { FuelType, Gasolinera, StatsPorCombustible } from './miteco.ts';
import { FUEL_LABELS, calcularTodasLasStats } from './miteco.ts';
import { absoluteUrl } from './site.ts';

/** Número de provincias que lista la página de una marca. */
export const BRAND_PAGE_TOP_PROVINCES = 10;

const BRAND_PAGE_DATE_PATTERN = /^\d{2}\/\d{2}\/\d{4}/;
const BRAND_PAGE_SITEMAP_PRIORITY = 0.8;

export interface BrandPageProvince {
  slug: string;
  nombre: string;
  estaciones: number;
}

export interface BrandPageStats {
  clave: string;
  nombre: string;
  /** Estaciones de la marca en el snapshot actual. */
  estaciones: number;
  /** Precio medio de la marca por combustible (solo con muestras). */
  mediaMarca: Partial<Record<FuelType, number>>;
  /** Precio medio nacional por combustible, de los stats nacionales. */
  mediaNacional: Partial<Record<FuelType, number>>;
  /** Las provincias con más estaciones de la marca. */
  provinciasTop: BrandPageProvince[];
}

/** Claves de marca de la configuración, en su orden. */
export function brandPageKeys(): string[] {
  return Object.keys(BRAND_CONFIG);
}

/** Indica si la clave es una marca de BRAND_CONFIG (sin confundirla con propiedades heredadas como "toString"). */
export function isBrandKey(key: string): boolean {
  return Object.hasOwn(BRAND_CONFIG, key);
}

/** Ruta interna de la página « cerca de ti » de una marca. */
export function brandPagePath(key: string): string {
  return `/marca/${key}`;
}

/** Entradas del sitemap de las páginas de marca, una por clave de BRAND_CONFIG. */
export function brandSitemapEntries(lastModified: Date): MetadataRoute.Sitemap {
  return brandPageKeys().map((key) => ({
    url: absoluteUrl(brandPagePath(key)),
    lastModified,
    changeFrequency: 'daily',
    priority: BRAND_PAGE_SITEMAP_PRIORITY,
  }));
}

/** Marca inicial del buscador: la clave si existe en la configuración y, si no, vacía (todas las marcas). */
export function brandPageInitialBrand(marcaInicial?: string): string {
  return marcaInicial !== undefined && isBrandKey(marcaInicial) ? marcaInicial : '';
}

/** Día de los datos (dd/mm/aaaa) a partir de la fecha textual de MITECO; si no tiene ese formato, el texto tal cual. */
export function brandPageDataDate(fechaMiteco: string): string {
  return BRAND_PAGE_DATE_PATTERN.exec(fechaMiteco)?.[0] ?? fechaMiteco;
}

function brandPageAverages(stats: StatsPorCombustible): Partial<Record<FuelType, number>> {
  const averages: Partial<Record<FuelType, number>> = {};
  for (const fuel of Object.keys(FUEL_LABELS) as FuelType[]) {
    const { avg, count } = stats[fuel];
    if (avg !== null && count > 0) averages[fuel] = avg;
  }
  return averages;
}

function brandPageTopProvinces(stations: Gasolinera[]): BrandPageProvince[] {
  const byProvince = new Map<string, BrandPageProvince>();
  for (const station of stations) {
    const entry = byProvince.get(station.provinciaSlug);
    if (entry) entry.estaciones++;
    else byProvince.set(station.provinciaSlug, { slug: station.provinciaSlug, nombre: station.provincia, estaciones: 1 });
  }
  return Array.from(byProvince.values())
    .sort((a, b) => b.estaciones - a.estaciones || a.nombre.localeCompare(b.nombre, 'es'))
    .slice(0, BRAND_PAGE_TOP_PROVINCES);
}

/**
 * Cifras de la página de una marca. Lanza Error si la clave no está en BRAND_CONFIG.
 */
export function brandPageStats(clave: string, estaciones: Gasolinera[], stats: StatsPorCombustible): BrandPageStats {
  if (!isBrandKey(clave)) {
    throw new Error(`Marca desconocida "${clave}": usa una clave de BRAND_CONFIG (${brandPageKeys().join(', ')}).`);
  }
  const brand = BRAND_CONFIG[clave];
  // Una estación puede contar para varias marcas, por coherencia con el filtro del buscador (matchesBrand).
  const ofBrand = estaciones.filter((station) => matchesBrand(station.rotulo, brand));
  return {
    clave,
    nombre: brand.name,
    estaciones: ofBrand.length,
    mediaMarca: brandPageAverages(calcularTodasLasStats(ofBrand)),
    mediaNacional: brandPageAverages(stats),
    provinciasTop: brandPageTopProvinces(ofBrand),
  };
}
