// Copies the PDF.js runtime assets (WebAssembly decoders, standard fonts,
// CMaps and ICC profiles) from node_modules into public/pdfjs/ so they are
// served from the application's own origin. No CDN is ever contacted.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'node_modules', 'pdfjs-dist');
const target = join(root, 'public', 'pdfjs');

if (!existsSync(source)) {
  console.error('pdfjs-dist is not installed. Run "npm install" first.');
  process.exit(1);
}

// Only ever removes the generated folder inside this project.
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });

for (const folder of ['cmaps', 'standard_fonts', 'iccs', 'wasm']) {
  cpSync(join(source, folder), join(target, folder), {
    recursive: true,
    // The QuickJS sandbox is only used for PDF form scripting, which Anykit
    // never enables, so it is not shipped.
    filter: (path) => !/quickjs/i.test(path),
  });
}

console.log('PDF.js assets copied to public/pdfjs/');
