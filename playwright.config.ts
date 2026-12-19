import {defineConfig} from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e', workers: 1, reporter: 'list',
  outputDir: '.dev/run/playwright',
  use: {
    baseURL: 'http://127.0.0.1:9998', channel: process.platform === 'win32' ? 'msedge' : undefined,
    serviceWorkers: 'block', trace:'off', screenshot:'off', video:'off',
    launchOptions: {args:['--disable-background-networking','--no-proxy-server']}
  }
})
