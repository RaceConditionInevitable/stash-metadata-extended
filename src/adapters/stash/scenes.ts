import { adapter, type Named, type Scene } from './probe'
import { stashTransport } from './taxonomy'
import type { ScenePageQueryVariables } from './generated'

export const sorts = ['Newest ID','Oldest ID','Title A–Z','Title Z–A'] as const
export type Filters = {tags:Named[], performers:Named[]}
export type Criteria = Filters & {search:string, sort:string, page:number, limit:number}

export function pageVariables({search,sort,page,limit,tags,performers}:Criteria):ScenePageQueryVariables {
  const match = (rows:Named[]) => rows.length ? {value:rows.map(r=>r.id),modifier:'INCLUDES_ALL' as const} : undefined
  return {
    filter:{page,per_page:limit,q:search.trim() || undefined,sort:sort.startsWith('Title')?'title':'id',
      direction:sort==='Newest ID'||sort==='Title Z–A'?'DESC':'ASC'},
    criteria:{tags:match(tags),performers:match(performers)}
  }
}

export function sceneReader(signal:AbortSignal) {
  const read=adapter(stashTransport(signal))
  const ready=read('Version',{})
  return {
    async page(criteria:Criteria) {
      await ready
      return (await read('ScenePage',pageVariables(criteria))).findScenes
    },
    async detail(id:string) {
      await ready
      const {findScene}=await read('SceneDetail',{id})
      if(findScene && findScene.id!==id) throw Error('Unexpected scene')
      return findScene
    },
    async performer(id:string) {
      await ready
      const {findPerformer}=await read('ScenePerformer',{id})
      if(findPerformer && findPerformer.id!==id) throw Error('Unexpected performer')
      return findPerformer
    },
    async choices(kind:keyof Filters,q:string,page:number) {
      await ready
      const filter={q:q.trim()||undefined,sort:'name',page,per_page:12}
      if(kind==='tags') {
        const {count,tags}= (await read('SceneTags',{filter})).findTags
        return {count,rows:tags}
      }
      const {count,performers}= (await read('ScenePerformers',{filter})).findPerformers
      return {count,rows:performers}
    }
  }
}

export function title<T extends Pick<Scene,'id'|'title'> & {files:{basename:string}[]}>(row:T) {
  return row.title?.trim() || row.files[0]?.basename || 'Scene '+row.id
}

// Rebase native routes for a prefixed installation. Never forward credentials or arbitrary query strings.
export function media(id:string,kind:'screenshot'|'stream',raw?:string|null) {
  if(!raw || !/^[1-9]\d*$/.test(id)) return
  const root=new URL('../../../',location.href)
  const path='scene/'+id+'/'+kind
  const local=new URL(path,root)
  try {
    const source=new URL(raw,root)
    if(source.origin!==root.origin || source.username || source.password ||
       ![local.pathname,'/'+path].includes(source.pathname)) return
    const t=source.searchParams.get('t')
    if(t && /^\d+$/.test(t)) local.searchParams.set('t',t)
    return local.href
  } catch { return }
}

// v0.32.1 serves an SVG with status 200 for a missing screenshot. Only render
// native raster covers. Never interpret server-supplied SVG as the fallback.
export async function screenshot(id:string,raw:string|null|undefined,signal:AbortSignal) {
  const url=media(id,'screenshot',raw)
  if(!url) return
  const response=await fetch(url,{signal,credentials:'same-origin',redirect:'error'})
  if(!response.ok || !/^image\/(jpeg|png|webp|gif|avif|bmp)(;|$)/i.test(response.headers.get('content-type')??'')) return
  return response.blob()
}
