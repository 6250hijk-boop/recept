import { copyFile, mkdir } from 'node:fs/promises';

const destination = new URL('../public/ocr-assets/', import.meta.url);
const modules = new URL('../node_modules/', import.meta.url);
await mkdir(destination, { recursive: true });

const files = [
  'tesseract.js/dist/tesseract.esm.min.js',
  'tesseract.js/dist/worker.min.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  '@tesseract.js-data/kor/4.0.0_best_int/kor.traineddata.gz',
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
];

await Promise.all(files.map(path =>
  copyFile(new URL(path, modules), new URL(path.split('/').at(-1), destination)),
));
