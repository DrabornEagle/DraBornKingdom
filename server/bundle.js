import { build } from 'esbuild'
await build({
  entryPoints: ['server/worker.js'],
  bundle: true,
  format: 'esm',
  external: ['cloudflare:workers'],
  minify: true,
  outfile: '.cache/server.js'
})
