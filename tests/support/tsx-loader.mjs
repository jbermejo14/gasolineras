// Cargador mínimo para ejecutar las pruebas con `node --test` sin tsx (bloqueado en este equipo).
//
// Por qué existe: node solo quita tipos de .ts (--experimental-strip-types), no entiende JSX ni el
// alias `@/` de tsconfig. Este cargador resuelve `@/` a src/ y transpila los .tsx con el compilador
// de TypeScript (ya instalado como dependencia de desarrollo). Los .ts los sigue cargando node.
import { readFile, stat } from 'node:fs/promises';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const SRC_ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');
const PROJECT_ALIAS = '@/';
const CANDIDATE_SUFFIXES = ['.ts', '.tsx'];
const TSX_FILE = /\.tsx$/;
const RELATIVE_WITHOUT_EXTENSION = /^\.{1,2}\/(?:[^/]+\/)*[^/.]+$/;

const COMPILER_OPTIONS = {
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ES2022,
  jsx: ts.JsxEmit.ReactJSX,
  esModuleInterop: true,
};

async function isFile(path) {
  try {
    return (await stat(path)).isFile();
  } catch {
    // No existe: se prueba el siguiente candidato.
    return false;
  }
}

async function findSourceFile(basePath) {
  for (const suffix of CANDIDATE_SUFFIXES) {
    if (await isFile(`${basePath}${suffix}`)) return `${basePath}${suffix}`;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith(PROJECT_ALIAS)) {
    const found = await findSourceFile(resolvePath(SRC_ROOT, specifier.slice(PROJECT_ALIAS.length)));
    if (found) return { url: pathToFileURL(found).href, shortCircuit: true };
  }
  // Next.js admite imports relativos sin extensión; node no: se prueban .ts y .tsx.
  if (RELATIVE_WITHOUT_EXTENSION.test(specifier) && context.parentURL?.startsWith('file:')) {
    const parentDir = dirname(fileURLToPath(context.parentURL));
    const found = await findSourceFile(resolvePath(parentDir, specifier));
    if (found) return { url: pathToFileURL(found).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (!TSX_FILE.test(url)) return nextLoad(url, context);
  const source = await readFile(fileURLToPath(url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: COMPILER_OPTIONS, fileName: url });
  return { format: 'module', source: outputText, shortCircuit: true };
}
