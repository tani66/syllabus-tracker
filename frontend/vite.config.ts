import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/** Writes sw.js with the list of files this build needs, so that the app also opens offline. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const hash = createHash('sha256')
        const built = Object.values(bundle).filter(f => !/\.(html|woff|map)$/.test(f.fileName))
        for (const f of Object.values(bundle)) hash.update(f.type === 'chunk' ? f.code : f.source)
        const fixed = readdirSync('public')
        for (const name of fixed) hash.update(readFileSync(`public/${name}`))
        const files = ['/', ...built.map(f => `/${f.fileName}`), ...fixed.map(name => `/${name}`)].sort()
        const source = readFileSync('src/sw.js', 'utf8')
        hash.update(source)
        this.emitFile({
          type: 'asset', fileName: 'sw.js',
          source: source.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace("['__FILES__']", JSON.stringify(files)),
        })
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), offline()],
  server: {
    host: true, // lets you open the dev app from your phone on the same Wi-Fi
    proxy: { '/api': 'http://localhost:5080' },
  },
  build: {
    outDir: '../backend/wwwroot', // .NET serves the built app: one free host for both
    emptyOutDir: true,
  },
})
