export const routes = [
  { id: 'dashboard', title: 'Dashboard', icon: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z' },
  { id: 'scenes', title: 'Scenes', icon: 'M3 4h18v16H3z M10 9l5 3-5 3z' },
  { id: 'characters', title: 'Characters', icon: 'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M2 21v-2a6 5 0 0 1 12 0v2 M15 4a4 4 0 0 1 0 7 M17 14q5 1 5 7' },
  { id: 'unknown-characters', title: 'Unknown Characters', icon: 'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M2 21v-2a6 5 0 0 1 12 0v2 M16 7a3 3 0 1 1 4 3q-1 1-1 3 M19 17v.1' },
  { id: 'categories', title: 'Categories', icon: 'M2 5h8l2 3h10v12H2z M2 11h20' },
  { id: 'all-tags', title: 'All Tags', icon: 'M3 3h9l10 10-9 9L3 12z M8 8h.1' },
  { id: 'songs', title: 'Songs', icon: 'M9 17V5l12-2v12 M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0 M21 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0' },
  { id: 'unknown-songs', title: 'Unidentified Songs', icon: 'M9 17V5l12-2v12 M9 17a3 3 0 1 1-6 0 M21 15a3 3 0 1 1-6 0' },
  { id: 'guided-tagger', title: 'Guided Tagger', icon: 'M3 6l2 2 4-5 M12 6h9 M3 16l2 2 4-5 M12 16h9' },
  { id: 'queue', title: 'Tagging queue', icon: 'M3 5h18 M3 12h18 M3 19h12' },
  { id: 'rules-profiles', title: 'Administration', icon: 'M3 7h5m5 0h8 M8 4h5v6H8z M3 17h10m5 0h3 M13 14h5v6h-5z' },
  { id: 'saved-filters', title: 'Saved Filters', icon: 'M5 3h14v18l-7-5-7 5z' },
  { id: 'settings', title: 'Settings', icon: 'M4 7h10 M18 7h2 M4 12h2 M10 12h10 M4 17h8 M16 17h4 M14 4v6 M6 9v6 M12 14v6' }
] as const

export const preview = import.meta.env.MODE === 'playground'
  ? {id:'dev/components',title:'Component gallery',icon:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'}
  : undefined

export function resolveRoute(hash:string) {
  if (preview && (hash === '#'+preview.id || hash.startsWith('#'+preview.id+'/'))) return preview
  const section=hash.split(/[/?]/)[0]
  if(section==="#queue" || section==="#songs" || section==="#rules-profiles" || section==="#guided-tagger" || section==="#characters" || section==="#scenes" || section==="#categories" || section==="#all-tags" || section==="#settings") return routes.find(r=>"#"+r.id===section)!
  return routes.find(route => "#" + route.id === hash) ?? routes[0]
}

export function detailId(hash:string, root:string) {
  if (hash === root) return undefined
  const segment = hash.slice(root.length+1)
  if (!hash.startsWith(root+'/') || !segment || segment.includes('/')) return null
  try { return decodeURIComponent(segment) } catch { return null }
}

export function characterRoute(hash:string) {
  const match=/^#characters\/([1-9]\d*)\/([^/]+)(?:\/appearances\/([^/]+))?$/.exec(hash)
  if(!match) return null
  try {
    return {scene:match[1],character:decodeURIComponent(match[2]),
      appearance:match[3]?decodeURIComponent(match[3]):undefined}
  } catch {return null}
}

export function characterLink(scene:string,character:string,appearance?:string) {
  return '#characters/'+encodeURIComponent(scene)+'/'+encodeURIComponent(character)+
    (appearance===undefined?'':'/appearances/'+encodeURIComponent(appearance))
}

export function performerLink(id:string,edit=false) {
  return '#characters/performers/'+encodeURIComponent(id)+(edit?'/edit':'')
}

export type SongsRoute =
  | { kind:'collection' }
  | { kind:'unknown' }
  | { kind:'song'; songId:string }
  | { kind:'recording'; songId:string; recordingId:string }
  | { kind:'invalid' }

function songSegment(value:string) {
  if(!value) return null
  try {
    const decoded=decodeURIComponent(value)
    if(!decoded || /\s/.test(decoded)) return null
    return decoded
  } catch { return null }
}

export function songsRoute(hash:string):SongsRoute {
  if(hash==='#songs') return {kind:'collection'}
  if(hash==='#unknown-songs') return {kind:'unknown'}
  if(!hash.startsWith('#songs/')) return {kind:'invalid'}
  const parts=hash.slice('#songs/'.length).split('/')
  if(parts.length===1) {
    const songId=songSegment(parts[0])
    return songId?{kind:'song',songId}:{kind:'invalid'}
  }
  if(parts.length===3 && parts[1]==='recordings') {
    const songId=songSegment(parts[0]), recordingId=songSegment(parts[2])
    return songId&&recordingId?{kind:'recording',songId,recordingId}:{kind:'invalid'}
  }
  return {kind:'invalid'}
}

export function songLink(songId:string, recordingId?:string) {
  return '#songs/'+encodeURIComponent(songId)+
    (recordingId===undefined?'':'/recordings/'+encodeURIComponent(recordingId))
}

export function performerRoute(hash:string) {
  const match=/^#characters\/performers\/([1-9]\d*)(\/edit)?$/.exec(hash)
  return match?{id:match[1],edit:!!match[2]}:undefined
}

export function workflow(hash:string) {
  const guided=/^#guided-tagger\/([1-9]\d*)$/.exec(hash)
  if(guided) return {id:guided[1],mode:'guided' as const}
  const edit=/^#scenes\/([1-9]\d*)\/(edit|review)$/.exec(hash)
  if(edit) return {id:edit[1],mode:edit[2] as 'edit'|'review'}
}
export type WorkflowMode = NonNullable<ReturnType<typeof workflow>>['mode']
export function sceneKey(hash:string) {
  const route=workflow(hash)
  const assignment=/^#scenes\/([1-9]\d*)\/assignments\/[^/]+$/.exec(hash)
  const id=route?.id??assignment?.[1]??/^#scenes\/([1-9]\d*)\/soundtrack$/.exec(hash)?.[1]
  return id?'#scenes/'+id:hash
}

// Preserve the originating result entry through mode changes, including Back/Forward.
export function navigateEditor(scene:string,profile:string,next?:WorkflowMode,replace=false) {
  const hash=next==='guided'?'#guided-tagger/'+scene:'#scenes/'+scene+(next?'/'+next:'')
  if(location.hash===hash) return
  const state={...history.state,profile}
  if(!replace && state.smxDetail===scene) state.smxSteps=(state.smxSteps??1)+1
  if(replace) history.replaceState(state,'',hash)
  else history.pushState(state,'',hash)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

export function returnToResults() {
  const steps=history.state?.smxSteps
  history.go(Number.isSafeInteger(steps) && steps>0 && steps<history.length ? -steps : -1)
}
