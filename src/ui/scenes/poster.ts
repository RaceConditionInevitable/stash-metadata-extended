import {screenshot} from '../../adapters/stash/scenes'
import {cover} from '../shared/covers'

// Share one fetch and fallback policy between lazy thumbnails and the player.
export function poster(node:HTMLImageElement|HTMLVideoElement,initial:{id:string,raw?:string|null}) {
  function attach({id,raw}:typeof initial) {
    const controller=new AbortController()
    const {signal}=controller
    let objectURL:string|undefined
    const show=(url:string)=>{
      if(node instanceof HTMLVideoElement) node.poster=url
      else node.src=url
    }
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting)) return
      observer.disconnect()
      void load()
    },{rootMargin:'240px'})
    async function load(){
      try {
        const image=await screenshot(id,raw,signal)
        if(signal.aborted) return
        if(image){
          objectURL=URL.createObjectURL(image)
          const check=new Image()
          check.src=objectURL
          await check.decode()
          if(!signal.aborted) show(objectURL)
          return
        }
      } catch { /* Missing, inaccessible or undecodable cover. */ }
      if(signal.aborted) return
      node.dataset.cover='scene'
      show(cover('scene',id))
    }
    delete node.dataset.cover
    node.removeAttribute(node instanceof HTMLVideoElement?'poster':'src')
    observer.observe(node)
    return ()=>{
      observer.disconnect()
      controller.abort()
      if(objectURL) URL.revokeObjectURL(objectURL)
    }
  }
  let current=initial
  let dispose=attach(current)
  return {
    update(next:typeof initial){
      if(current.id===next.id && current.raw===next.raw) return
      dispose()
      current=next
      dispose=attach(next)
    },
    destroy(){dispose()}
  }
}
