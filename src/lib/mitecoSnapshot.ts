import fs from 'node:fs';
import path from 'node:path';
import {
  MITECO_URL_ESTACIONES,
  MITECO_URL_PROVINCIAS,
  processRawMitecoData,
} from './miteco.ts';
import type { MitecoSnapshot } from './miteco.ts';

/** Ruta del fichero instantánea: data/cache/miteco-snapshot.json. */
export const MITECO_SNAPSHOT_FILE = path.join(process.cwd(), 'data', 'cache', 'miteco-snapshot.json');

const MITECO_FETCH_HEADERS = { Accept: 'application/json', 'User-Agent': 'GasolinerasSEO/1.0' };
const MITECO_RETRY_DELAYS_MS = [5_000, 15_000, 30_000, 60_000] as const;
const MITECO_FETCH_TIMEOUT_MS = 60_000;
const MITECO_RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

function snapshotSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function snapshotFetchJson<T>(url: string): Promise<T> {
  const maxAttempts = MITECO_RETRY_DELAYS_MS.length + 1;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, {
        headers: MITECO_FETCH_HEADERS,
        signal: AbortSignal.timeout(MITECO_FETCH_TIMEOUT_MS),
      });
      if (response.ok) {
        return (await response.json()) as T;
      }
      const err = new Error(
        `Error HTTP ${response.status} ${response.statusText} al descargar ${url}. Comprueba la conexión y vuelve a ejecutar npm run preparar-datos.`
      );
      if (!MITECO_RETRYABLE_STATUSES.has(response.status) || attempt === maxAttempts) {
        throw err;
      }
      lastError = err;
    } catch (err) {
      lastError = err;
      if (attempt === maxAttempts) {
        throw err;
      }
    }
    const delayMs = MITECO_RETRY_DELAYS_MS[attempt - 1];
    console.warn(`MITECO intento ${attempt}/${maxAttempts} fallido para ${url}. Reintentando en ${delayMs / 1000}s...`);
    await snapshotSleep(delayMs);
  }
  throw lastError;
}

interface MitecoSnapshotFile {
  descargado: string;
  estaciones: Parameters<typeof processRawMitecoData>[0];
  provincias: Parameters<typeof processRawMitecoData>[1];
}

async function snapshotFetchStations(): Promise<MitecoSnapshotFile['estaciones']> {
  return snapshotFetchJson<MitecoSnapshotFile['estaciones']>(MITECO_URL_ESTACIONES);
}

async function snapshotFetchProvinces(): Promise<MitecoSnapshotFile['provincias']> {
  return snapshotFetchJson<MitecoSnapshotFile['provincias']>(MITECO_URL_PROVINCIAS);
}

/**
 * Descarga EstacionesTerrestres y Listados/Provincias de MITECO y escribe en `file`
 * { descargado: ISO, estaciones: JSON crudo, provincias: JSON crudo }.
 * Reintenta ante errores HTTP transitorios (503, 502, 504, 429) o de red, y lanza Error si falla tras agotar intentos.
 */
export async function downloadMitecoSnapshot(file: string = MITECO_SNAPSHOT_FILE): Promise<void> {
  const estaciones = await snapshotFetchStations();
  const provincias = await snapshotFetchProvinces();
  const content: MitecoSnapshotFile = { descargado: new Date().toISOString(), estaciones, provincias };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(content));
}

function snapshotParseFile(file: string): Partial<MitecoSnapshotFile> {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<MitecoSnapshotFile>;
  } catch (err) {
    throw new Error(`La instantánea de MITECO (${file}) no es JSON válido: ejecuta npm run preparar-datos.`, { cause: err });
  }
}

/**
 * Lee la instantánea y la procesa con processRawMitecoData.
 * Lanza Error si el fichero falta o no es una instantánea válida.
 */
export function loadMitecoSnapshot(file: string = MITECO_SNAPSHOT_FILE): MitecoSnapshot {
  if (!fs.existsSync(file)) {
    throw new Error(`No existe la instantánea de MITECO (${file}): ejecuta npm run preparar-datos.`);
  }
  const content = snapshotParseFile(file);
  if (!content.estaciones) {
    throw new Error(`La instantánea de MITECO (${file}) no tiene el campo "estaciones": ejecuta npm run preparar-datos.`);
  }
  return processRawMitecoData(content.estaciones, content.provincias);
}

let mitecoSnapshotCache: MitecoSnapshot | null = null;

/**
 * Datos de MITECO de la instantánea del día. Se leen del disco una sola vez por proceso;
 * nunca descarga nada.
 */
export async function getMitecoData(): Promise<MitecoSnapshot> {
  mitecoSnapshotCache ??= loadMitecoSnapshot();
  return mitecoSnapshotCache;
}
