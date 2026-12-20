import type {Appearance,Character,Scene} from './model'

export type Identity={
  scene:string
  title:string
  character:Character
  person?:{id:string,name:string,image_path?:string|null}
  variants:Appearance[]
}
export type Entry=Identity & {look?:Appearance}

export function identities(doc:Scene,title:string,people:NonNullable<Identity['person']>[]):Identity[] {
  const variants=new Map<string,Appearance[]>()
  for(const c of doc.characters) {
    if(variants.has(c.id)) throw Error('Duplicate character')
    variants.set(c.id,[])
  }
  const seen=new Set<string>()
  for(const look of doc.appearances) {
    const group=variants.get(look.characterId)
    if(!group || seen.has(look.id)) throw Error('Invalid appearance owner or duplicate ID')
    seen.add(look.id)
    group.push(look)
  }
  return doc.characters.map(character=>({
    scene:doc.sceneId,title,character,variants:variants.get(character.id)!,
    person:people.find(p=>p.id===character.performerId)
  }))
}

export const orders=['Scene ID','Name A–Z','Name Z–A','Most appearances'] as const
export function results(rows:Identity[],options:{
  appearances:boolean,search:string,sort:string,status:string,multiple:boolean
}) {
  const query=options.search.trim().toLowerCase()
  const entries:Entry[]=[]
  for(const row of rows) {
    const {character,variants,person}=row
    if(options.multiple && variants.length<2) continue
    if(options.status==='missing' ? !character.performerId || person :
      options.status!=='all' && character.identityStatus!==options.status) continue
    const base=[row.title,'#'+row.scene,character.label,person?.name].some(s=>s?.toLowerCase().includes(query))
    const matches=(a:Appearance)=>a.label.toLowerCase().includes(query)
    if(options.appearances) {
      for(const look of variants) if(base || matches(look)) entries.push({...row,look})
    } else if(base || variants.some(matches)) entries.push(row)
  }
  const name=(row:Entry)=>row.look?.label??row.character.label
  if(options.sort===orders[3]) entries.sort((a,b)=>b.variants.length-a.variants.length)
  else if(options.sort===orders[1] || options.sort===orders[2])
    entries.sort((a,b)=>name(a).localeCompare(name(b),'en')*(options.sort===orders[1]?1:-1))
  return entries
}

export function frameFor({look,character,variants}:Entry) {
  for(const item of look?[look,character]:[character,...variants]) {
    const ref=item.references?.find(r=>r.assetId && /^png:[a-f0-9]{64}$/.test(r.assetId))
    if(ref) return ref.assetId
  }
}
