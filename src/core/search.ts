import {normalizeGender} from './gender'
import {characterName,hasUnrepresentedPerformers,identityGender,occurrenceReferenceIssues,participantIdentity,performerGenders,type CharacterProfile} from './identity'
import {z} from 'zod'
import type {EntityRef,Scene,Registry} from './model'
import {relationshipKeys} from './facts'
import {intervalSchema,overlap} from './time'
import {indexLibrary,type Library} from './taxonomy'

const id=z.string().trim().min(1).max(512)
const native=z.string().regex(/^[1-9]\d*$/)
export const condition=z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('song'),value:id}),
  z.strictObject({kind:z.enum(['song-tag','recording-tag']),value:native}),
  z.strictObject({kind:z.literal('recording'),value:id}),
  z.strictObject({kind:z.literal('unknown-song')}),
  z.strictObject({kind:z.literal('no-soundtrack')}),
  z.strictObject({kind:z.literal('usage-time'),during:intervalSchema}),
  z.strictObject({kind:z.literal('gender'),value:id}),
  z.strictObject({kind:z.literal('unknown')}),
  z.strictObject({kind:z.literal('performer'),value:native}),
  z.strictObject({kind:z.literal('category'),value:id}),
  z.strictObject({kind:z.literal('without'),value:native}),
  z.strictObject({kind:z.literal('missing'),value:native}),
  z.strictObject({kind:z.literal('tag'),value:native,role:id.optional(),
    minimum:z.int().positive().optional(),during:intervalSchema.optional()})
])
export const expression=z.strictObject({
  scope:z.enum(['scene','character','appearance','song_usage']),
  quantifier:z.enum(['some','every','none']),
  op:z.enum(['and','or']),terms:z.array(condition).max(32)
})
export type Expression=z.infer<typeof expression>
export type Condition=z.infer<typeof condition>
export const blank=():Expression=>({scope:'scene',quantifier:'some',op:'and',terms:[]})
export type Truth=boolean|'unknown'
export type SearchEvidence={subject:EntityRef;label:string;reason:string}
export type SearchTrace={result:Truth;contexts:{subject:EntityRef;label:string;result:Truth;conditions:{result:Truth;evidence:SearchEvidence[]}[]}[]}
function combine(values:Truth[],all:boolean):Truth {
  if(values.includes(!all)) return !all
  return values.includes('unknown')?'unknown':all
}

export function searchIndex(library:Library,instance:string|null,paths:ReadonlySet<string>,soundtrack?:Registry) {
  const tags=new Map(library.tags.map(t=>[t.id,t]))
  const {members,byId}=indexLibrary(library,instance,paths)
  return {tags,categories:members,byId,soundtrack}
}
export type Index=ReturnType<typeof searchIndex>
export function describeCondition(term:Condition,index?:Index) {
  switch(term.kind) {
    case 'song-tag': return 'Song tag · '+(index?.tags.get(term.value)?.name??term.value)
    case 'recording-tag': return 'Recording tag · '+(index?.tags.get(term.value)?.name??term.value)
    case 'song': return 'Song · '+(index?.soundtrack?.songs.find(s=>s.id===term.value)?.title??term.value)
    case 'recording': return 'Recording · '+(index?.soundtrack?.recordings.find(r=>r.id===term.value)?.version??term.value)
    case 'unknown-song': return 'Unidentified music'
    case 'no-soundtrack': return 'Explicitly no soundtrack'
    case 'usage-time': return 'Music overlaps '+term.during.start+'–'+term.during.end+' s'
    case 'unknown': return 'Unidentified character'
    case 'gender': return 'Gender · '+term.value
    case 'performer': return 'Linked performer #'+term.value
    case 'category': return 'Subtree · '+(index?.byId.get(term.value)?.label??term.value)
    default: {
      const tag=index?.tags.get(term.value)?.name??'#'+term.value
      if(term.kind==='missing') return 'No recorded '+tag
      if(term.kind==='without') return 'Explicitly without '+tag
      return [tag,term.role,term.minimum?'≥ '+term.minimum+' characters':'',
        term.during?term.during.start+'–'+term.during.end+' s':''].filter(Boolean).join(' · ')
    }
  }
}

export function describeScope(query:Expression) {
  const quantifier={some:'At least one',every:'Every',none:'None'}[query.quantifier]
  const scope={appearance:'Same appearance',character:'Same character',scene:'Whole scene',song_usage:'Same song usage'}[query.scope]
  return [quantifier,scope,query.op==='and'?'All conditions':'Any condition'].join(' · ')
}

export function missingReference(index:Index,term:Condition) {
  if(term.kind==='song') return !index.soundtrack?.songs.some(s=>s.id===term.value)
  if(term.kind==='recording') return !index.soundtrack?.recordings.some(r=>r.id===term.value)
  if(term.kind==='unknown-song'||term.kind==='no-soundtrack'||term.kind==='usage-time') return false
  if(term.kind==='category') return !index.categories.has(term.value)
  if(term.kind==='gender'||term.kind==='unknown'||term.kind==='performer') return false
  const ext=index.tags.get(term.value)?.extension
  return !ext || (term.kind==='tag' && !!term.role &&
    !ext.signatures.some(s=>s.slots.some(r=>r.id===term.role)))
}

// The scene scope aggregates independent witnesses. Other scopes bind one local
// identity for the whole Boolean group. Never join through a shared performer.
export function evaluateSearch(doc:Scene,query:Expression,index:Index,trace?:SearchTrace,
  profiles?:{people:readonly CharacterProfile[],native:readonly string[]}):Truth {
  const people=profiles?.people??[]
  if(occurrenceReferenceIssues(doc).length) {
    if(trace) trace.result='unknown'
    return 'unknown'
  }
  const key=relationshipKeys(doc)
  const tagId=new Map<string,string>()
  for(const [id,t] of index.tags) if(t.extension) tagId.set(key(id,t.extension.catalogKey),id)
  const facts=doc.assignments.filter(f=>f.status==='confirmed')
  const owners=new Map(doc.appearances.map(a=>[a.id,a.characterId]))
  const owner=(r:EntityRef)=>r.type==='appearance'?owners.get(r.id):r.type==='character'?r.id:undefined
  const contexts:EntityRef[]=query.scope==='scene'?[{type:'scene',id:doc.sceneId}]:
    query.scope==='appearance'?doc.appearances.map(a=>({type:'appearance',id:a.id})):
    query.scope==='song_usage'?doc.songUsages.map(u=>({type:'song_usage',id:u.id})):
    doc.characters.map(c=>({type:'character',id:c.id}))
  const noSoundtrack=doc.reviewStates.some(r=>r.questionId==='soundtrack'&&r.entity.type==='scene'&&r.status==='answered'&&r.explicitNone)
  const pending=hasUnrepresentedPerformers(doc,profiles?.native??[])
  const pendingContexts=pending&&(query.scope==='character'||query.scope==='appearance')
  if(!contexts.length) {
    const result=pendingContexts||(query.scope==='song_usage'&&!noSoundtrack)?'unknown':false
    if(trace)trace.result=result
    return result
  }
  const characters=new Map(doc.characters.map(c=>[c.id,c]))
  const characterLabel=(id?:string)=>{
    const character=id===undefined?undefined:characters.get(id)
    return character?characterName(character,people):'Character'
  }
  const label=(r:EntityRef)=>r.type==='scene'?'Scene':r.type==='appearance'?characterLabel(owner(r))+' / '+(doc.appearances.find(a=>a.id===r.id)?.label??'Appearance'):r.type==='character'?characterLabel(r.id):r.type==='song_usage'?doc.songUsages.find(u=>u.id===r.id)?.label??'Song usage':r.type==='song'?index.soundtrack?.songs.find(s=>s.id===r.id)?.title??'Song':r.type==='recording'?index.soundtrack?.recordings.find(r0=>r0.id===r.id)?.version??'Recording':r.type==='performer'?people.find(p=>p.id===r.id)?.name??'Linked performer '+r.id:r.type+' '+r.id
  const characterIdentity=participantIdentity(doc)
  const genders=performerGenders(people)
  let evidence:SearchEvidence[]|undefined
  function record(subject:EntityRef,reason:string){evidence?.push({subject,label:label(subject),reason})}
  function test(ctx:EntityRef,t:Condition):Truth {
    const scene=ctx.type==='scene'
    const accepts=(r:EntityRef)=>scene || (ctx.type==='song_usage'?r.type==='song_usage'&&r.id===ctx.id:
      ctx.type==='appearance'?r.type==='appearance'&&r.id===ctx.id:owner(r)===ctx.id)
    if(t.kind==='no-soundtrack') {
      if(!scene) return false
      if(doc.songUsages.length) return false
      if(noSoundtrack){record(ctx,'Explicitly reviewed no soundtrack');return true}
      return 'unknown'
    }
    if(t.kind==='song'||t.kind==='recording'||t.kind==='song-tag'||t.kind==='recording-tag'||t.kind==='unknown-song'||t.kind==='usage-time') {
      if(!scene&&ctx.type!=='song_usage') return false
      const usages=doc.songUsages.filter(u=>scene||u.id===ctx.id)
      if(!usages.length) return noSoundtrack?false:'unknown'
      return combine(usages.map(u=>{
        const result=(()=>{
        if(t.kind==='unknown-song') return u.identityStatus==='unknown'
        if(t.kind==='usage-time') return doc.durationSeconds&&t.during.start>=doc.durationSeconds?false:overlap(u,{intervals:[t.during]})
        if(!u.recordingId) return 'unknown'
        const recording=index.soundtrack?.recordings.find(r=>r.id===u.recordingId)
        if(!recording) return 'unknown'
        if(t.kind==='recording') return recording.id===t.value
        if(t.kind==='song') return recording.songId===t.value
        const global=t.kind==='recording-tag'?recording:index.soundtrack?.songs.find(s=>s.id===recording.songId)
        return global?.tags?.includes('native:'+t.value)?true:'unknown'
        })()
        if(evidence&&result===true)record({type:'song_usage',id:u.id},describeCondition(t,index))
        return result
      }),false)
    }
    if(t.kind==='unknown'||t.kind==='gender'||t.kind==='performer') {
      const results=doc.characters.filter(c=>scene||c.id===owner(ctx)).map(c=>{
        const gender=normalizeGender(identityGender(c,genders))
        const result=t.kind==='unknown'?c.identityStatus==='unknown':t.kind==='performer'?c.performerId===t.value:
          gender?gender===normalizeGender(t.value):'unknown'
        if(result===true)record({type:'character',id:c.id},describeCondition(t,index))
        return result
      })
      if(scene&&pending) results.push('unknown')
      return combine(results,false)
    }
    const matches=combine(facts.map((f):Truth=>{
      const id=tagId.get(f.tagKey)
      if(!id) return 'unknown'
      if(t.kind==='category'?!index.categories.get(t.value)?.has(id):id!==t.value) return false
      const refs=t.kind==='tag' && t.role?f.slots[t.role]??[]:Object.values(f.slots).flat()
      if(!refs.some(accepts)) return false
      if(t.kind==='tag') {
        if(t.minimum && new Set(refs.filter(r=>r.type==='performer'||owner(r)!==undefined).map(characterIdentity)).size<t.minimum) return false
        if(t.during) {
          if(doc.durationSeconds && t.during.start>=doc.durationSeconds) return false
          const timed=overlap(f,{intervals:[t.during]})
          if(timed!==true)return timed
        }
      }
      if(evidence)for(const [role,members] of Object.entries(f.slots)) {
        if(t.kind==='tag'&&t.role&&role!==t.role)continue
        for(const ref of members.filter(accepts))record(ref,(index.tags.get(id)?.name??describeCondition(t,index))+' · '+role)
      }
      return true
    }),false)
    if(t.kind==='missing'){if(matches===false)record(ctx,'No matching confirmed assignment recorded');return matches==='unknown'?'unknown':!matches}
    if(t.kind!=='without') return matches
    if(matches!==false) return matches===true?false:'unknown'
    const excluded=doc.reviewStates.some(r=>r.status==='answered' && r.entity.type===ctx.type &&
      r.entity.id===ctx.id && r.excludedTagKeys.some(k=>tagId.get(k)===t.value))
    if(excluded)record(ctx,'Explicit reviewed exclusion')
    return excluded?true:'unknown'
  }
  const results=contexts.map(ctx=>{
    if(!trace)return combine(query.terms.map(t=>test(ctx,t)),query.op==='and')
    const conditions=query.terms.map(t=>{evidence=trace?[]:undefined;const result=test(ctx,t);return {result,evidence:evidence??[]}})
    const result=combine(conditions.map(c=>c.result),query.op==='and')
    trace?.contexts.push({subject:ctx,label:label(ctx),result,conditions})
    return result
  })
  if(pendingContexts) results.push('unknown')
  const result=combine(results,query.quantifier==='every')
  const final=query.quantifier==='none' && result!=='unknown'?!result:result
  if(trace)trace.result=final
  return final
}
