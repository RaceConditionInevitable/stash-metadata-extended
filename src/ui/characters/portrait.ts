import {frameFor,type Entry} from '../../core/characters'
import {portrait} from '../../adapters/stash/sceneEdit'
import {png,type Upload} from '../../adapters/stash/artwork'

export function portraitVisual(entry:Entry,uploads:readonly Upload[]) {
  const frame=frameFor(entry)
  const staged=uploads.find(upload=>upload.key===frame)
  return {
    native:entry.person&&!(entry.look&&frame)?portrait(entry.person):undefined,
    source:staged?png+staged.data:frame,
    fallback:{kind:'character' as const,id:JSON.stringify([entry.scene,entry.character.id,entry.look?.id])}
  }
}
