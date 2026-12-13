// GitHub Pages SPA. Every tool gets its own page (dist/merge.html is served at /pdfile/merge with
// status 200, so links work and search engines index them); anything else falls back to 404.html.
import { copyFileSync, readFileSync } from 'node:fs'

copyFileSync('dist/index.html', 'dist/404.html')
const paths = [...readFileSync('src/tools/registry.ts', 'utf8').matchAll(/path: '([\w-]+)'/g)].map((m) => m[1])
if (paths.length < 40) throw new Error(`copy-404: only ${paths.length} tool paths found in the registry`)
for (const p of paths) copyFileSync('dist/index.html', `dist/${p}.html`)
