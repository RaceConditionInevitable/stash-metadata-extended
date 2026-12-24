import {type Context,type EntityRef,type EntityType,type Scene,type Signature} from '../../core/model'
import {refKey} from '../../core/relationships'

export function sampleAssignment(signature:Signature,tag:string) {
  const sceneId='preview'
  const slots:Record<string,EntityRef[]>={}
  const used=new Set<string>()
  const context:Context={instanceId:'preview',sceneId,fileId:'preview',durationSeconds:30,
    performerIds:[],registry:{schema_version:1,songs:[],recordings:[]},
    definitions:{schema_version:1,definitions:[{key:'preview',displayName:tag||'Tag',
      primaryCategoryId:'uncategorized',secondaryCategoryIds:[],nativeParentKey:null,signatures:[signature]}]}}
  const scene:Scene={schema_version:1,revision:0,sceneId,fileId:'preview',instanceId:'preview',
    characters:[],appearances:[],songUsages:[],assignments:[],reviewStates:[],externalNativeTagKeys:[]}
  const candidates:{ref:EntityRef,label:string}[]=[]
  const usedTypes=new Set(signature.slots.flatMap(slot=>slot.allowedTypes))
  function candidate(type:EntityType,id:string,label:string) {
    if(usedTypes.has(type)) candidates.push({ref:{type,id},label})
  }
  candidate('scene',sceneId,'This scene')
  // Preview data is temporary. Keep the candidate pool compact even for very
  // large saved bounds; the exact validator still reports a sample shortfall.
  const count=Math.max(6,Math.min(16,signature.slots.reduce((total,slot)=>total+(slot.min||0),0)+2))
  for(let i=1;i<=count;i++){
    const id=String(i)
    scene.characters.push({id,label:'Character '+i,identityStatus:'unknown',performerId:null})
    scene.appearances.push({id,characterId:id,label:'Appearance '+i,intervals:[]})
    scene.songUsages.push({id,identityStatus:'unknown',recordingId:null,intervals:[]})
    context.performerIds.push(id)
    context.registry.songs.push({id,title:'Song '+i,artists:[]})
    context.registry.recordings.push({id,songId:id,version:'Recording '+i})
    candidate('character',id,'Character '+i)
    candidate('appearance',id,'Appearance '+i)
    candidate('performer',id,'Performer '+i)
    candidate('song',id,'Song '+i)
    candidate('recording',id,'Recording '+i)
    candidate('song_usage',id,'Song usage '+i)
  }
  for(const slot of signature.slots) {
    const count=Math.min(slot.max??Infinity,slot.min===0?0:Math.max(slot.min,slot.max===1?1:2))
    // Use the smallest pool that fits this sample and keep an entity distinct
    // from its appearance when character-level distinctness requires it.
    const identity=(ref:EntityRef)=>refKey(signature.distinctBy==='character'&&ref.type==='appearance'?{...ref,type:'character'}:ref)
    const remaining=candidates.filter(c=>slot.allowedTypes.includes(c.ref.type))
    const refs:EntityRef[]=[]
    for (const {ref} of remaining) {
      if(refs.length>=count) break
      if(!signature.allowSameEntityAcrossSlots && used.has(identity(ref))) continue
      if(!slot.allowDuplicates && refs.some(member=>identity(member)===identity(ref))) continue
      refs.push(ref)
    }
    refs.forEach(ref=>used.add(identity(ref)))
    slots[slot.id]=refs
  }
  const assignment:Scene['assignments'][number]={id:'preview',tagKey:'preview',signatureId:signature.id,slots,
    origin:'manual',status:'confirmed',intervals:signature.intervalPolicy==='required'?[{start:0,end:1}]:[]}
  return {assignment,scene,context,candidates}
}
