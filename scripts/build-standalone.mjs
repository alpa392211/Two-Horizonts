import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const ignoreCssPlugin = {
  name: 'ignore-css',
  setup(b) {
    b.onLoad({ filter: /\.css$/ }, () => ({ contents: '', loader: 'js' }));
  }
};

async function run() {
  const result = await build({
    entryPoints: [resolve(root, 'src/main.js')],
    bundle: true,
    format: 'iife',
    minify: true,
    target: ['es2020'],
    write: false,
    plugins: [ignoreCssPlugin],
    logLevel: 'info'
  });

  const jsCode = result.outputFiles[0].text;
  const cssCode = readFileSync(resolve(root, 'src/style.css'), 'utf8');
  let html = readFileSync(resolve(root, 'dev.html'), 'utf8');

  // Inject CSS inline inside <head>
  html = html.replace('</head>', `  <style>\n${cssCode}\n  </style>\n  </head>`);

  // Replace external module script with self-contained IIFE script (safe for file:// execution)
  html = html.replace(
    /<script\s+type="module"\s+src="\/src\/main\.js"\s*><\/script>/i,
    () => `<script>\n${jsCode.replace(/<\/script/gi, '<\\/script')}\n    </script>`
  );

  const rootIndexPath = resolve(root, 'index.html');
  writeFileSync(rootIndexPath, html, 'utf8');

  const standalonePath = resolve(root, 'TwoHorizons-Singularity.html');
  writeFileSync(standalonePath, html, 'utf8');

  mkdirSync(resolve(root, 'dist'), { recursive: true });
  const distIndexPath = resolve(root, 'dist/index.html');
  writeFileSync(distIndexPath, html, 'utf8');

  const sizeMB = (Buffer.byteLength(html, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(`Built standalone executable HTML: ${standalonePath} (${sizeMB} MB)`);
  console.log(`Updated: ${rootIndexPath}`);
  console.log(`Updated: ${distIndexPath}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
