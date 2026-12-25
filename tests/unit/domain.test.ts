// @vitest-environment node
import { describe, expect, test } from 'vitest'
import catalog from '../../catalog/tag-definitions.seed.json'
import extra from '../../fixtures/tag-definitions.json'
import registry from '../../fixtures/registry-example.json'
import fixture from '../../fixtures/scene-example.json'
import {
  linkPerformer, linkRecording, newCharacter, type Assignment, type Context, type EntityRef,
  type Scene
} from '../../src/core/model'
import { factKey, perspectives } from '../../src/core/relationships'
import { overlap, timingOf } from '../../src/core/time'
import { readSceneField, validateDomain, type Validation } from '../../src/core/validate'

const context = {
  instanceId:'local-test', sceneId:fixture.sceneId, fileId:fixture.fileId,
  durationSeconds:120, performerIds:['performer-a','performer-b'], registry,
  definitions:{ schema_version:1, definitions:[...catalog.definitions,...extra.definitions] }
}

function valid(result:Validation) {
  if (!result.ok) throw new Error(JSON.stringify(result.issues))
  return result
}
function issues(result:Validation) {
  if (result.ok) throw new Error('Invalid input accepted')
  return result.issues.map(x => x.code)
}
const sample = valid(validateDomain(fixture,context))
const fresh = () => structuredClone(sample)
const ref = (id:string, type:EntityRef['type']='character'):EntityRef => ({type,id})
const a = ref('char-a'), b = ref('char-b'), u = ref('char-u')
const app1 = ref('app-a1','appearance'), app2 = ref('app-a2','appearance')
const wearerB = ref('app-b1','appearance')
const fight = 'independent/content/fighting.svg'
const signature = (ctx:Context,key:string, index=0) =>
  ctx.definitions.definitions.find(d => d.key === key)!.signatures[index]
const label = (r:EntityRef) => sample.scene.characters.find(c => c.id===r.id)!.label
function fact(tagKey:string, signatureId:string, slots:Assignment['slots']):Assignment {
  return {id:'new',tagKey,signatureId,slots,origin:'manual',status:'confirmed',intervals:[]}
}
function check(change:(scene:Scene,ctx:Context) => void) {
  const {scene,context} = fresh()
  change(scene,context)
  return validateDomain(scene,context)
}

describe('versioned documents and references', () => {
  test('round trips the fixture through a single JSON string without changing inputs', () => {
    const {scene,context:ctx} = sample
    expect(ctx.definitions.definitions).toHaveLength(187)
    for (const name of ['Pop','Rap']) {
      const keys = ctx.definitions.definitions.filter(d => d.displayName===name).map(d => d.key)
      expect(new Set(keys).size).toBe(2)
    }
    expect(scene.assignments).toHaveLength(7)
    expect(scene.instanceId).toBe('local-test')
    expect(fixture).not.toHaveProperty('instanceId')
    expect(readSceneField(JSON.stringify(scene),ctx)).toEqual(sample)
  })

  test('blocks malformed, unknown, newer and stale documents', () => {
    expect(issues(readSceneField('{', context))).toContain('invalid-json')
    expect(issues(readSceneField(fixture, context))).toContain('invalid-json')
    for (const patch of [{schema_version:2},{revision:-1},{unrecognized:true}]) {
      expect(issues(validateDomain({...fixture,...patch},context))).toContain('invalid-shape')
    }
    expect(issues(validateDomain(fixture,{...context,definitions:{...extra,schema_version:2}}))).toContain('invalid-shape')
    expect(issues(check(s => {s.assignments[0].definitionRevision = 5}))).toContain('definition-revision')
  })

  test.each(['instanceId','sceneId','fileId','durationSeconds'] as const)('checks %s',key => {
    expect(issues(validateDomain({...sample.scene,[key]:key==='durationSeconds'?90:'different'},context)))
      .toContain('scope-mismatch')
  })

  test('identification adopts the linked performer label and gender without replacing local identity', () => {
    const local=sample.scene.characters[2]
    local.notes='Keep note'
    const linked=linkPerformer({...local,gender:'MALE'},'performer-a',{name:'Aki',gender:'FEMALE'})
    expect(linked).toMatchObject({id:local.id,label:'Aki',gender:'FEMALE',identityStatus:'identified',performerId:'performer-a',notes:'Keep note'})
    const cleared=linkPerformer(linked,'performer-a',{name:'Aki Renamed',gender:null})
    expect(cleared.label).toBe('Aki Renamed')
    expect('gender' in cleared).toBe(false)
    expect(local.label).not.toBe('Aki')
  })

  test('identifies locals without changing their references or merging performer matches', () => {
    const {scene} = valid(check(s => {
      s.characters[2] = linkPerformer(s.characters[2],'performer-a')
      s.songUsages[1] = linkRecording(s.songUsages[1],'rec-2')
    }))
    expect(scene.characters).toHaveLength(3)
    expect(scene.characters[2].id).toBe('char-u')
    expect(scene.appearances).toEqual(sample.scene.appearances)
    expect(scene.assignments).toEqual(sample.scene.assignments)
    expect(scene.reviewStates).toEqual(sample.scene.reviewStates)
    expect(scene.songUsages[1]).toMatchObject({id:'usage-2',intervals:[{start:70,end:120}]})
    expect(sample.scene.characters[2].performerId).toBeNull()
  })

  test('creates distinct unknowns with default appearances and no new global records', () => {
    const pair = newCharacter('char-u2','app-u2','Unknown #2')
    const {scene} = valid(check(s => {
      s.characters.push(pair.character)
      s.appearances.push(pair.appearance)
    }))
    expect(scene.characters.filter(c => c.performerId===null)).toHaveLength(2)
    expect(pair.appearance).toMatchObject({characterId:'char-u2',label:'Default'})
  })

  test('collects dangling local, global and review references with paths', () => {
    const result = check((s,c) => {
      s.characters.pop()
      c.performerIds = []
      c.registry.songs = []
      s.songUsages.shift()
      s.reviewStates[0].entity = ref('missing')
      s.assignments[6].slots.target = [ref('usage-1','song_usage')]
    })
    expect(issues(result).filter(c => c==='dangling-reference')).toHaveLength(8)
    if (!result.ok) expect(result.issues.map(x => x.path)).toContainEqual(['scene','reviewStates',0,'entity'])
  })

  test('validates recording, song and performer references by type, not name', () => {
    const result = check((s,c) => {
      s.assignments.push(fact(s.assignments[5].tagKey,'recording',{target:[ref('rec-1','recording')]}))
      s.assignments.push({...fact(s.assignments[5].tagKey,'song',{target:[ref('song-1','song')]}),id:'song'})
      c.registry.recordings = []
    })
    expect(issues(result).filter(c => c==='dangling-reference')).toHaveLength(2)
  })
})

describe('slot validation and canonical identity', () => {
  test('one wearer per fact, independent wearers per scene', () => {
    valid(check(s => {s.assignments.push(fact('fixture/glasses','wearer',{wearer:[wearerB]}))}))
    expect(issues(check(s => {s.assignments[0].slots.wearer.push(wearerB)}))).toContain('cardinality')
    expect(issues(check(s => {s.assignments[0].slots.wearer=[a]}))).toContain('wrong-type')
    expect(issues(check(s => {s.assignments[0].slots={typo:[app1]}}))).toEqual(['unknown-slot','cardinality'])
  })

  test('requires two distinct fighters, while scene content needs no participants', () => {
    expect(issues(check(s => {s.assignments[4].slots.participants=[a]}))).toContain('cardinality')
    expect(issues(check(s => {s.assignments[4].slots.participants=[a,a]}))).toContain('duplicate-in-slot')
    valid(check(s => {
      s.characters=[]; s.appearances=[]; s.reviewStates=[]
      s.assignments=[fact(fight,'scene',{target:[ref(s.sceneId,'scene')]})]
    }))
  })

  test('can enforce character distinctness across appearances and roles', () => {
    const result = check((s,c) => {
      const sig = signature(c,'fixture/defeat')
      sig.distinctBy='character'
      sig.slots.forEach(slot => {slot.allowedTypes=['appearance']})
      s.assignments[3].slots={victor:[app1], defeated:[app2]}
    })
    expect(issues(result)).toContain('opposite-roles')
    expect(issues(check(s => {s.assignments[3].slots.defeated=[a]}))).toContain('opposite-roles')
  })

  test('symmetry ignores input order, while ordered slots preserve it', () => {
    const key='fixture/friendship'
    const friends = fact(key,'participants',{friends:[b,a]})
    const reverse = {...friends,id:'reverse',slots:{friends:[a,b]}}
    expect(issues(check(s => {s.assignments.push(friends,reverse)}))).toContain('duplicate-fact')
    const {scene} = valid(check(s => {s.assignments.push(friends)}))
    expect(scene.assignments.at(-1)!.slots.friends).toEqual([a,b])
    expect(friends.slots.friends).toEqual([b,a])
    valid(check((s,c) => {
      signature(c,key).slots[0].ordered=true
      s.assignments.push(friends,reverse)
    }))
  })

  test('keeps repeatable events under distinct IDs, rejects duplicate IDs', () => {
    const result=valid(check(s => {s.assignments.push({...s.assignments[3],id:'event-2'})}))
    expect(result.scene.assignments).toHaveLength(8)
    expect(issues(check(s => {s.assignments.push(s.assignments[3])}))).toContain('duplicate-id')
  })

  test('applies cross-fact exclusivity only to confirmed participants in the group', () => {
    const grouped = (s:Scene,c:Context) => {
      for (const color of ['white','black']) signature(c,'fixture/'+color+'-hair').slots[0].exclusiveGroup='hair'
      s.assignments[1].slots.target=[app1]
    }
    expect(issues(check(grouped))).toContain('exclusive')
    valid(check((s,c) => {grouped(s,c); s.assignments[1].status='draft'}))
  })

  test('invalid definitions and missing keys block writes', () => {
    const result = check((s,c) => {
      const sig = signature(c,'fixture/defeat')
      sig.perspectiveTemplates.victor='Defeats {missing}'
      sig.perspectiveTemplates.ghost='{other:bad'
      sig.slots[0].min=2
      s.assignments[0].signatureId='removed'
      s.assignments[1].tagKey='missing'
    })
    expect(issues(result)).toEqual(expect.arrayContaining([
      'invalid-template','invalid-bounds','unknown-signature','unknown-tag'
    ]))
  })
})

describe('derived perspectives', () => {
  test('reversing defeat changes its meaning, not the ID of either view', () => {
    const original = sample.scene.assignments[3]
    const sig = signature(sample.context,original.tagKey)
    const reverse = {...original,slots:{defeated:[a],victor:[b]}}
    expect(factKey(original,sig)).not.toBe(factKey(reverse,sig))
    expect(perspectives(original,sig,label)).toEqual(expect.arrayContaining([
      {assignmentId:'a4',slotId:'victor',subject:a,text:'Defeats Character B'},
      {assignmentId:'a4',slotId:'defeated',subject:b,text:'Defeated by Character A'}
    ]))
  })

  test('supports one-to-many roles and never reinterprets label text', () => {
    const group = fact('fixture/protection','directional',{protector:[a],protected:[b,u]})
    valid(check(s => {s.assignments.push(group)}))
    const views = perspectives(group,signature(sample.context,group.tagKey),r =>
      r.id==='char-b' ? '<B> {protector}' : label(r))
    expect(views.find(v => v.slotId==='protector')?.text).toBe('Protects <B> {protector}, Unknown #1')
    expect(views.filter(v => v.text==='Protected by Character A')).toHaveLength(2)
  })

  test('excludes the viewer from symmetric inverse text', () => {
    const fighting = sample.scene.assignments[4]
    const views = perspectives(fighting,signature(sample.context,fight,1),label)
    expect(views.find(v => v.subject.id==='char-a')?.text).toBe('Fights with Character B, Unknown #1')
  })
})

describe('time and explicit review', () => {
  test('sorts disjoint ranges, respects half-open boundaries and unknown timing', () => {
    const {scene:s} = valid(check(s => {s.assignments[0].intervals=[{start:90,end:120},{start:3,end:7}]}))
    expect(s.assignments[0].intervals[0].start).toBe(3)
    expect(overlap(s.appearances[0],s.appearances[1])).toBe(false)
    expect(overlap(s.songUsages[0],s.songUsages[1])).toBe(true)
    expect(overlap(s.assignments[0],s.appearances[1])).toBe(true)
    expect(overlap(s.assignments[1],s.appearances[1])).toBe('unknown')
    expect(overlap({timing:'whole-file',intervals:[]},s.appearances[1])).toBe(true)
    expect(overlap({timing:'whole-file',intervals:[]},s.assignments[1])).toBe('unknown')
  })

  test.each([[-1,1],[1,1],[3,2],[0,121],[0,Infinity],[NaN,2]])('rejects [%s,%s)', (start,end) => {
    expect(check(s => {s.assignments[0].intervals=[{start,end}]}).ok).toBe(false)
  })

  test('rejects overlapping ranges on one record, incompatible states and timing policies', () => {
    expect(check(s => {s.appearances[0].intervals.push({start:2,end:6})}).ok).toBe(false)
    expect(issues(check(s => {s.songUsages[0].timing='unknown'}))).toContain('timing-mismatch')
    const result = check((s,c) => {
      signature(c,'fixture/defeat').intervalPolicy='forbidden'
      signature(c,'fixture/glasses').intervalPolicy='required'
      s.appearances[3].references=[{timestamp:120}]
    })
    expect(issues(result)).toEqual(expect.arrayContaining(['outside-file','interval-policy']))
    expect(timingOf(sample.scene.appearances[3])).toBe('unknown')
  })

  test('retains explicit negatives only for answered contexts, separately from unknowns', () => {
    const {scene} = valid(check(s => {
      s.reviewStates.push(
        {questionId:'eyewear',entity:app2,status:'reviewed-unknown'},
        {questionId:'eyewear',entity:app1,status:'not-applicable'},
        {questionId:'eyewear',entity:ref('app-u1','appearance'),status:'answered',
          excludedTagKeys:['fixture/glasses'],explicitNone:true}
      )
    }))
    expect(scene.reviewStates.map(r => r.status)).toEqual(['unreviewed','reviewed-unknown','not-applicable','answered'])
    expect(scene.reviewStates[0]).not.toHaveProperty('excludedTagKeys')
    expect(issues(check(s => {s.reviewStates.push(s.reviewStates[0])}))).toContain('duplicate-review')
    expect(check(s => {Object.assign(s.reviewStates[0],{excludedTagKeys:['fixture/glasses']})}).ok).toBe(false)
  })
})

describe('definition and serialization safeguards', () => {
  test('never drops a reserved slot or template when parsing JSON', () => {
    const raw = JSON.stringify(fixture).replace('"slots":{','"slots":{"__proto__":[],')
    expect(issues(readSceneField(raw,context))).toContain('invalid-shape')
    const invalid = structuredClone(context)
    invalid.definitions.definitions[0].signatures[0].perspectiveTemplates = JSON.parse('{"__proto__":"text"}')
    expect(issues(validateDomain(fixture,invalid))).toContain('invalid-shape')
  })

  test('blocks unpinned facts after a definition gains a revision', () => {
    const result = check((_,ctx) => {
      ctx.definitions.definitions.find(d => d.key === 'fixture/glasses')!.revision = 2
    })
    expect(issues(result)).toContain('definition-revision')
    valid(check((s,ctx) => {
      ctx.definitions.definitions.find(d => d.key === 'fixture/glasses')!.revision = 2
      s.assignments[0].definitionRevision = 2
    }))
  })

  test('rejects renamed roles without migration but keeps identity through a label edit', () => {
    const key = 'fixture/glasses'
    const {scene} = valid(check((_,ctx) => {signature(ctx,key).slots[0].label = 'Person wearing glasses'}))
    expect(scene.assignments[0]).toEqual(sample.scene.assignments[0])
    expect(issues(check((_,ctx) => {signature(ctx,key).slots[0].id = 'replacement'}))).toContain('unknown-slot')
  })

  test('duplicate and shared-role permissions are independent opt-ins', () => {
    const protection = fact('fixture/protection','directional',{protector:[a,a],protected:[a,b]})
    const duplicateAllowed = (s:Scene,c:Context) => {
      signature(c,protection.tagKey).slots[0].allowDuplicates = true
      s.assignments.push(protection)
    }
    expect(issues(check(duplicateAllowed))).toEqual(['opposite-roles'])
    valid(check((s,c) => {
      duplicateAllowed(s,c)
      signature(c,protection.tagKey).allowSameEntityAcrossSlots = true
    }))
  })

  test('enforces an upper bound and treats omitted optional slots as empty', () => {
    const duel = fact('fixture/duel','participants',{participants:[a,b,u]})
    expect(issues(check(s => {s.assignments.push(duel)}))).toContain('cardinality')
    const {scene} = valid(check((s,c) => {
      const sig = signature(c,'fixture/defeat')
      sig.slots.push({...sig.slots[0],id:'witness',min:0})
    }))
    expect(scene.assignments[3].slots.witness).toEqual([])
  })

  test('preserves draft status, projection history and timestamp-only references', () => {
    const {scene} = valid(check(s => {
      s.assignments[0].origin='import'
      s.assignments[0].status='draft'
      s.appearances[2].references=[{timestamp:12}]
      s.lastProjection={tagIds:['native-tag'],performerIds:['performer-b']}
    }))
    const reloaded = valid(readSceneField(JSON.stringify(scene),context))
    expect(reloaded.scene).toEqual(scene)
    expect(timingOf(reloaded.scene.appearances[2])).toBe('unknown')
  })
})
