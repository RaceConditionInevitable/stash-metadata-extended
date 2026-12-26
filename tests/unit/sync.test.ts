// @vitest-environment node
import { expect,test } from 'vitest'
import { openScene,planSave,type Snapshot } from '../../src/core/sync'
import { fact,sample,twoWearers } from '../m3/sample'
import { linkPerformer,newCharacter } from '../../src/core/model'

function initial(base=sample(),adopt=false):Snapshot {
  const plan = planSave(base,base,twoWearers(base),adopt ?
    [{kind:'tag',nativeId:'2',action:'release-external'}] : [])
  if (plan.status !== 'ready') throw Error(JSON.stringify(plan.conflicts))
  return {...base,tags:plan.next.lastProjection.tagIds,performers:plan.next.lastProjection.performerIds,
    field:JSON.stringify(plan.next)}
}

test('two wearers, direct and approved rule owners survive independently',()=>{
  const base = initial()
  const draft = openScene(base)
  expect(planSave(base,base,draft).status).toBe('noop')
  draft.assignments.shift()
  expect(planSave(base,base,draft).ambiguous).toEqual([])
  draft.assignments = [fact('direct','scene','s'),{...fact('rule','appearance','lookB'),origin:'derived'}]
  expect(planSave(base,base,draft).next?.lastProjection.owners.map(o=>o.source))
    .toEqual(['direct','rule','character','external','external'])
  draft.assignments[1].status='draft'
  draft.assignments.shift()
  expect(planSave(base,base,draft).ambiguous).toEqual([{kind:'tag',nativeId:'2'}])
  expect(planSave(base,base,draft).tags?.remove).toEqual([])
})

test.each([true,false])('last local owner requires a choice only if external ownership was released %s',adopt=>{
  const base = initial({...sample(),tags:['1','2']},adopt)
  const draft = openScene(base)
  draft.assignments=[]
  const kept = planSave(base,base,draft)
  expect(kept.status).toBe(adopt?'decision':'ready')
  expect(kept.ambiguous).toEqual(adopt?[{kind:'tag',nativeId:'2'}]:[])
  expect(kept.tags?.remove).toEqual([])
  expect(kept.next?.lastProjection.owners).toContainEqual({kind:'tag',nativeId:'2',source:'external'})
  const plan = planSave(base,base,draft,[{kind:'tag',nativeId:'2',action:'remove'}])
  expect(plan.status).toBe(adopt?'ready':'blocked')
  if(adopt) {
    expect(plan.tags?.remove).toEqual(['2'])
    expect(planSave(base,base,draft,[{kind:'tag',nativeId:'2',action:'keep'}]).status).toBe('ready')
  }
})

test('removing an adopted occurrence cannot remove its independent native association',()=>{
  const base=sample('s','f','2','a')
  const draft=openScene(base)
  const {character,appearance}=newCharacter('A','L','A')
  draft.characters.push(linkPerformer(character,'a'))
  draft.appearances.push(appearance)
  const added=planSave(base,base,draft)
  if(added.status!=='ready') throw Error(JSON.stringify(added.conflicts))
  const saved={...base,field:JSON.stringify(added.next),tags:added.next.lastProjection.tagIds,
    performers:added.next.lastProjection.performerIds}
  const remove=openScene(saved)
  remove.characters=[]
  remove.appearances=[]
  const kept=planSave(saved,saved,remove)
  expect(kept.status).toBe('ready')
  expect(kept.ambiguous).toEqual([])
  expect(kept.performers?.retain).toEqual(['a'])
  expect(kept.next?.lastProjection.owners).toContainEqual({kind:'performer',nativeId:'a',source:'external'})
  const removed=planSave(saved,saved,remove,[{kind:'performer',nativeId:'a',action:'remove'}])
  expect(removed.status).toBe('blocked')
  expect(removed.performers?.remove).toEqual([])
})

test('drift preserves additions, respects external-only removal and blocks lost owners',()=>{
  const base = initial()
  const draft = openScene(base)
  const drift = {...base,tags:['2','99'],performers:['b','z']}
  expect(planSave(base,drift,draft).status).toBe('blocked')
  expect(planSave(drift,drift,draft).next?.lastProjection.tagIds).toEqual(['2','99'])
  expect(planSave(drift,drift,draft).performers?.retain).toEqual(['b','z'])
  const lost = {...drift,tags:[],performers:[]}
  expect(planSave(lost,lost,draft).unresolved).toHaveLength(2)
  expect(planSave(lost,lost,draft,[{kind:'tag',nativeId:'2',action:'restore'},
    {kind:'performer',nativeId:'b',action:'restore'}]).status).toBe('ready')
})

test('reject invalid, unmapped, remapped and foreign edits',()=>{
  const base = initial()
  const draft = openScene(base)
  for (const state of [{...base,field:'{'},{...base,mappings:[]},
    {...base,mappings:[{...base.mappings[0],tagId:'9'}]},
    {...base,mappings:[{...base.mappings[0],instanceId:'other'}]}])
    expect(planSave(state,state,draft).status).toBe('blocked')
  draft.revision++
  expect(planSave(base,base,draft).status).toBe('blocked')
})

test('three-way review identifies edits to the same collection and native additions',()=>{
  const base = initial()
  const draft = openScene(base)
  const remote = openScene(base)
  draft.assignments.shift()
  remote.assignments.pop()
  remote.revision++
  const current = {...base,field:JSON.stringify(remote),tags:[...base.tags,'3']}
  const review = planSave(base,current,draft)
  expect(review.status).toBe('blocked')
  expect(review.edits).toContainEqual(expect.objectContaining({key:'assignments',overlap:true}))
  expect(review.drift.tags.add).toEqual(['3'])
})

test('accepting a missing native link also requires dropping its local owners',()=>{
  const base = {...initial(),tags:['1']}
  const draft = openScene(base)
  const accept = [{kind:'tag',nativeId:'2',action:'accept-removal'}] as const
  expect(planSave(base,base,draft,[...accept]).status).toBe('blocked')
  draft.assignments=[]
  const accepted = planSave(base,base,draft,[...accept])
  expect(accepted.status).toBe('ready')
  expect(accepted.tags?.add).toEqual([])
})

test('shared performer links survive until the last explicit identification is removed',()=>{
  const base = initial()
  const draft = openScene(base)
  draft.characters[1] = {...draft.characters[1],identityStatus:'identified',performerId:'b'}
  draft.characters[0] = {...draft.characters[0],identityStatus:'unknown',performerId:null}
  const decision = {kind:'performer',nativeId:'b',action:'remove'} as const
  expect(planSave(base,base,draft,[decision]).status).toBe('blocked')
  draft.characters[1] = {...draft.characters[1],identityStatus:'unknown',performerId:null}
  expect(planSave(base,base,draft).performers?.retain).toEqual(['a','b'])
  expect(planSave(base,base,draft,[decision]).performers?.remove).toEqual(['b'])
})

test('deleted performer can be retired only after all draft references are resolved',()=>{
  const base=initial()
  const current={...base,performers:['a'],context:{...base.context,performerIds:[]}}
  const draft=openScene(current,['b'])
  const accept=[{kind:'performer',nativeId:'b',action:'accept-removal'}] as const
  expect(planSave(current,current,draft,[...accept]).status).toBe('blocked')
  draft.characters[0]={...draft.characters[0],identityStatus:'unknown',performerId:null}
  expect(planSave(current,current,draft).status).toBe('decision')
  const result=planSave(current,current,draft,[...accept])
  expect(result.status).toBe('ready')
  expect(result.next?.lastProjection.performerIds).toEqual(['a'])
  expect(result.next?.assignments).toEqual(draft.assignments)
})

test('adding direct and contextual owners together preserves the direct link after both wearers leave',()=>{
  const base=sample()
  const plan=planSave(base,base,twoWearers(base),[{kind:'tag',nativeId:'2',action:'add-direct'}])
  if(plan.status!=='ready') throw Error(JSON.stringify(plan.conflicts))
  expect(plan.tags.add).toEqual(['2'])
  const saved={...base,field:JSON.stringify(plan.next),tags:plan.next.lastProjection.tagIds,
    performers:plan.next.lastProjection.performerIds}
  const draft=openScene(saved)
  draft.assignments=[]
  const next=planSave(saved,saved,draft)
  expect(next.ambiguous).toEqual([])
  expect(next.next?.lastProjection.owners).toContainEqual({nativeId:'2',kind:'tag',source:'direct'})
})
