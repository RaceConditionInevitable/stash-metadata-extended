// @vitest-environment node
import {expect,test} from 'vitest'
import type {Recording,Scene,Song} from '../../src/core/model'
import {defaultRecording,filterSongs,linkedScenes,recordingsFor,songOrders,sortSongs,
  soundtrackReferences,unknownUsages} from '../../src/core/soundtrack'
import {inspectSoundtrackEvidence,type SoundtrackRow} from '../../src/adapters/stash/songs'
import {resolveRoute,songLink,songsRoute} from '../../src/plugin/routes'

const instance='11111111-1111-4111-8111-111111111111'
const song=(id:string,title:string,extra:Partial<Song>={}):Song=>({id,title,artists:[],...extra})
const recording=(id:string,songId:string,version:string,extra:Partial<Recording>={}):Recording=>({id,songId,version,...extra})
function row(id:string,doc?:Partial<Scene>|string){
  const sceneId=id
  const fileId='file-'+id
  const raw=typeof doc==='string'?doc:doc===undefined?undefined:JSON.stringify({
    schema_version:1,revision:1,sceneId,fileId,instanceId:instance,
    characters:[],appearances:[],songUsages:[],assignments:[],externalNativeTagKeys:[],reviewStates:[],...doc
  })
  return {
    id:sceneId,title:'Scene '+sceneId,date:null,paths:{screenshot:null},tags:[],performers:[],
    files:[{id:fileId,basename:'clip.mp4',duration:3,width:320,height:180}],
    custom_fields:raw===undefined?{}:{'smx.scene.v1':raw}
  } as SoundtrackRow
}

test('songs route ownership validates encoded IDs and nested recordings',()=>{
  expect(songOrders).toEqual(['Title A–Z','Title Z–A'])
  expect(songsRoute('#songs')).toEqual({kind:'collection'})
  expect(songsRoute('#unknown-songs')).toEqual({kind:'unknown'})
  expect(songsRoute(songLink('song/a'))).toEqual({kind:'song',songId:'song/a'})
  expect(songsRoute(songLink('song/a','rec/1'))).toEqual({kind:'recording',songId:'song/a',recordingId:'rec/1'})
  for(const hash of ['#songs/','#songs/%zz','#songs/a/b','#songs/a/recordings/','#songs/a/recordings/b/c','#songs/a/edit'])
    expect(songsRoute(hash)).toEqual({kind:'invalid'})
  expect(resolveRoute('#songs/song/recordings/rec').id).toBe('songs')
})

test('song search, sorting, archived default and recording selection are deterministic',()=>{
  const rows=[
    song('b','Night Signal',{artists:['Example'],aliases:['Evening']}),
    song('a','Night Signal',{artists:['Other']}),
    song('c','Midnight Drift',{artists:['Example'],archived:true})
  ]
  expect(filterSongs(rows,'  example ',false).map(s=>s.id)).toEqual(['b'])
  expect(filterSongs(rows,'evening',false).map(s=>s.id)).toEqual(['b'])
  expect(filterSongs(rows,'night',false).map(s=>s.id)).toEqual(['b','a'])
  expect(filterSongs(rows,'',true).map(s=>s.id)).toEqual(['b','a','c'])
  expect(sortSongs(rows,'Title A–Z').map(s=>s.id)).toEqual(['c','a','b'])
  expect(sortSongs(rows,'Title Z–A').map(s=>s.id)).toEqual(['a','b','c'])

  const recordings=[
    recording('r-arch','b','Original',{archived:true}),
    recording('r-two','b','Alternate'),
    recording('r-one','b','First'),
    recording('other','a','Original')
  ]
  expect(recordingsFor(recordings,'b').map(r=>r.id)).toEqual(['r-arch','r-two','r-one'])
  expect(defaultRecording(recordings,'b')?.id).toBe('r-two')
  expect(defaultRecording(recordings,'missing')).toBeUndefined()
  expect(defaultRecording([recording('only','x','Original',{archived:true})],'x')?.id).toBe('only')
})

test('usage evidence remains recording-scoped and unknown identities stay local',()=>{
  const scene=(id:string,usages:Scene['songUsages']):Scene=>({
    schema_version:1,revision:1,sceneId:id,fileId:'file-'+id,instanceId:instance,
    characters:[],appearances:[],songUsages:usages,assignments:[],externalNativeTagKeys:[],reviewStates:[]
  })
  const usage=(id:string,recordingId:string|null)=>(recordingId?
    {id,identityStatus:'identified' as const,recordingId,intervals:[{start:0.5,end:1},{start:1.2,end:1.5}]}:
    {id,identityStatus:'unknown' as const,recordingId:null,intervals:[]})
  const rows=[
    {row:row('1'),doc:scene('1',[usage('u1','r1'),usage('u2','r1'),usage('u3',null)])},
    {row:row('2'),doc:scene('2',[usage('u1','r1')])}
  ]
  expect(linkedScenes(rows as never,'r1').map(item=>({id:item.row.id,count:item.count,usages:item.usages.map(u=>u.id)})))
    .toEqual([{id:'1',count:2,usages:['u1','u2']},{id:'2',count:1,usages:['u1']}])
  expect(unknownUsages(rows as never).map(item=>({scene:item.row.id,id:item.usage.id})))
    .toEqual([{scene:'1',id:'u3'}])
})

test('archive references cover usages, typed assignments and reviews for exact targets',()=>{
  const base=row('1',{
    songUsages:[{id:'u1',identityStatus:'identified',recordingId:'r-child',intervals:[]}],
    assignments:[
      {id:'a1',tagKey:'native:1',signatureId:'base',origin:'manual',status:'draft',intervals:[],
        slots:{target:[{type:'song',id:'song'},{type:'recording',id:'r-child'}]}},
      {id:'a2',tagKey:'native:2',signatureId:'base',origin:'manual',status:'confirmed',intervals:[],
        slots:{target:[{type:'scene',id:'1'}]}}
    ],
    reviewStates:[
      {questionId:'q1',entity:{type:'recording',id:'r-child'},status:'reviewed-unknown'},
      {questionId:'q2',entity:{type:'scene',id:'1'},status:'reviewed-unknown'}
    ]
  })
  const evidence=inspectSoundtrackEvidence([base],instance,new Set(['r-child']))
  expect(evidence.incomplete).toBe(0)
  const refs=soundtrackReferences(evidence.rows,new Set(['song','r-child']))
  expect(refs).toHaveLength(1)
  expect(refs[0].references).toEqual([
    {kind:'usage',id:'u1',referenceType:'recording',referenceId:'r-child'},
    {kind:'assignment',id:'a1',referenceType:'song',referenceId:'song'},
    {kind:'assignment',id:'a1',referenceType:'recording',referenceId:'r-child'},
    {kind:'review',id:'q1',referenceType:'recording',referenceId:'r-child'}
  ])
  expect(soundtrackReferences(evidence.rows,new Set(['other']))).toEqual([])
})

test('scene evidence validation rejects malformed, foreign, duplicate and dangling documents',()=>{
  const valid:Partial<Scene>={songUsages:[{id:'u1',identityStatus:'identified',recordingId:'r1',intervals:[]}]}
  const rows=[
    row('1',valid),
    row('2',undefined),
    row('3','{bad json'),
    row('4',{...valid,instanceId:'99999999-9999-4999-8999-999999999999'}),
    row('5',{songUsages:[{id:'dup',identityStatus:'unknown',recordingId:null,intervals:[]},
      {id:'dup',identityStatus:'unknown',recordingId:null,intervals:[]}] as Scene['songUsages']}),
    row('6',{songUsages:[{id:'missing',identityStatus:'identified',recordingId:'absent',intervals:[]}] as Scene['songUsages']})
  ]
  const result=inspectSoundtrackEvidence(rows,instance,new Set(['r1']))
  expect(result.rows.map(item=>item.row.id)).toEqual(['1'])
  expect(result.incomplete).toBe(4)
  expect(result.issues).toEqual([
    {sceneId:'3',reason:'invalid-document'},
    {sceneId:'4',reason:'instance-mismatch'},
    {sceneId:'5',reason:'duplicate-usage'},
    {sceneId:'6',reason:'missing-recording'}
  ])
})
