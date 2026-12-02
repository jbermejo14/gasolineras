// Registra el cargador de TypeScript para `node --test` (ver tsx-loader.mjs).
import { register } from 'node:module';

register('./tsx-loader.mjs', import.meta.url);
