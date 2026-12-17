import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import seed from './catalog/tag-definitions.seed.json'
import { resolve } from 'node:path'

// Only the reviewed, original SVG set may be inlined by either build.
function checkArtwork() {
  const keys=new Set(readdirSync('catalog/icons',{recursive:true,encoding:'utf8'})
    .filter(p=>p.endsWith('.svg')).map(p=>p.replaceAll('\\','/')))
  const hash=createHash('sha256')
  for(const {key} of seed.definitions) {
    if(!keys.delete(key)) throw Error('Missing or duplicated artwork path')
    hash.update(key).update(readFileSync('catalog/icons/'+key,'utf8').replaceAll('\r\n','\n'))
  }
  if(keys.size || hash.digest('hex')!=='8e716b67864ad8e201b8ab3504c7c6079c5595744b6efdeb82efd91dab0a0751')
    throw Error('Catalog artwork changed. Review the SVGs before packaging.')
}

const output = (mode:string) => resolve(mode.startsWith('playground') ? '.dev/run/playground' : '.dev/run/build')
export default defineConfig(({ mode }) => ({
  plugins: [svelte(), {name:"smx-artwork",buildStart:checkArtwork}, mode.endsWith('entry') && {
    name: 'smx-manifest',
    generateBundle() {
      this.emitFile({ type:'asset', fileName:'taxonomy.py', source:readFileSync('plugin/taxonomy.py') })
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
