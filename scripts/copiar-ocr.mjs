// Copia a public/ los archivos que el navegador usa sin depender de internet:
//  · public/ocr:   Tesseract (worker, motor y datos de inglés) para leer la MRZ del pasaporte.
//  · public/zxing: el WebAssembly de zxing (lectura rápida de QR y códigos de barras del documento).
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..');
const nm = [join(raiz, 'node_modules'), join(raiz, '../../node_modules')];
const buscar = (rel) => nm.map((d) => join(d, rel)).find(existsSync);
const copiar = (de, destino) => {
  const origen = buscar(de);
  if (!origen) { console.log(`Falta ${de}; ejecuta npm install.`); return; }
  mkdirSync(join(destino, '..'), { recursive: true });
  if (!existsSync(destino)) copyFileSync(origen, destino);
};

const ocr = join(raiz, 'public/ocr');
const archivos = [
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ...['', '-simd', '-relaxedsimd'].map((v) => [`tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `core/tesseract-core${v}-lstm.wasm.js`]),
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'lang/eng.traineddata.gz'],
];
for (const [de, a] of archivos) copiar(de, join(ocr, a));

copiar('zxing-wasm/dist/reader/zxing_reader.wasm', join(raiz, 'public/zxing/zxing_reader.wasm'));
