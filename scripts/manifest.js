import fs from 'node:fs'
import { createHash } from 'node:crypto'
const hash = (b) => createHash('sha256').update(b).digest('hex')
const files = {}
for (let file of fs.readdirSync('dist', { recursive: true }).sort()) {
  if (!fs.statSync('dist/' + file).isFile() || ['build.json', 'sw.js'].includes(file)) continue
  files[file] = hash(fs.readFileSync('dist/' + file))
}
const id = hash(JSON.stringify(files))
// androidCode identifies the pack format accepted by installed v0.1 launchers.
fs.writeFileSync(
  'dist/build.json',
  JSON.stringify({ id, version: '0.2', androidCode: 1, nativeVersionCode: 2, files }, null, 2) + '\n'
)
console.log('DraBorn Kingdom', id.slice(0, 12), Object.keys(files).length, 'files')
