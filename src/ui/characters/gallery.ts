import {characterLink} from '../../plugin/routes'
import type {Entry} from '../../core/characters'

export function link(entry:Entry) {
  return characterLink(entry.scene,entry.character.id,entry.look?.id)
}

export function visit(entry:Entry,origin:string,depth:number) {
  history.pushState({galleryOrigin:origin,depth},'',link(entry))
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}
