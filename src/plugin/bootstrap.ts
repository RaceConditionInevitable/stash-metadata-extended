import {mount, unmount} from 'svelte'
import Shell from '../ui/Shell.svelte'

const target = document.getElementById('smx')!
const fallback = document.getElementById('fallback')!
const app = mount(Shell, {target})
fallback.hidden = true
window.addEventListener('pagehide', event => {
  if (!event.persisted) void unmount(app)
})
