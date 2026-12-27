import { build } from 'esbuild'
import { Miniflare } from 'miniflare'
export async function local() {
  let code = (
    await build({
      entryPoints: ['server/worker.js'],
      bundle: true,
      format: 'esm',
      external: ['cloudflare:workers'],
      write: false
    })
  ).outputFiles[0].text
  return new Miniflare({
    modules: true,
    script: code,
    compatibilityDate: '2025-10-01',
    durableObjects: {
      USERS: { className: 'Account', useSQLite: true },
      ROOMS: { className: 'Kingdom', useSQLite: true }
    }
  })
}
