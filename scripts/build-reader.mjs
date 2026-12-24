// Bundles the reader's annotation sync for the browser, next to the book it serves.
import { copyFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = root + 'public/read/'

await build({
  entryPoints: [root + 'reader/annotations.mjs'],
  outfile: out + 'annotations.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  legalComments: 'none',
  logLevel: 'info',
})
// Automerge's WebAssembly loads beside the bundle rather than inside it.
await copyFile(createRequire(import.meta.url).resolve('@automerge/automerge/automerge.wasm'), out + 'automerge.wasm')
