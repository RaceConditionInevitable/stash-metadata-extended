import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const output = (mode:string) => resolve(mode.startsWith('playground') ? '.dev/run/playground' : '.dev/run/build')
export default defineConfig(({ mode }) => ({
  plugins: [svelte(), mode.endsWith('entry') && {
    name: 'smx-manifest',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'smx.yml', source: readFileSync('plugin/smx.yml') })
    }
  }],
  root: mode === 'test' ? '.' : 'plugin',
  publicDir: false,
  base: './',
  resolve: mode === 'test' ? { conditions: ['browser'] } : {},
  build: mode.endsWith('entry') ? {
    outDir: output(mode), emptyOutDir: false,
    lib: {entry: resolve('src/plugin/entry.ts'), formats: ['iife'], name: 'SmxEntry', fileName: () => 'entry.js'}
  } : {
    outDir: resolve(output(mode), 'app'), emptyOutDir: false,
    modulePreload: false,
    rollupOptions: {output: {inlineDynamicImports: true}}
  },
  test: {environment:'jsdom', include:['tests/unit/**/*.test.ts']}
}))
