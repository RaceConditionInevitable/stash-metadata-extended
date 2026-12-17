import { catalogSchema, openScene, type Snapshot } from '../../src/core/sync.ts'
import { newCharacter, linkPerformer, type Assignment } from '../../src/core/model.ts'

export function sample(sceneId='s',fileId='f',tagId='2',performer='b'):Snapshot {
  const instanceId = 'synthetic'
  const key = 'fixture/glasses.svg'
  const catalog = catalogSchema.parse({
    mappings:[{instanceId,key,tagId}],
    context:{instanceId,sceneId,fileId,performerIds:[performer],
      registry:{schema_version:1,songs:[],recordings:[]},
      definitions:{schema_version:1,definitions:[{
        key,displayName:'Glasses',primaryCategoryId:'leaf',secondaryCategoryIds:[],nativeParentKey:null,
        signatures:['appearance','scene'].map(type => ({
          id:type,slots:[{id:'subject',label:'Subject',allowedTypes:[type],min:1,max:1}]
        }))
      }]}}
  })
  return {...catalog,field:undefined,tags:['1'],performers:['a'],stamp:'0',unrelated:''}
}

export function twoWearers(base:Snapshot) {
  const draft = openScene(base)
  for (const id of ['A','B']) {
    const {character,appearance} = newCharacter(id,'look'+id,id)
    draft.characters.push(id === 'A' ? linkPerformer(character,base.context.performerIds[0]) : character)
    draft.appearances.push(appearance)
    draft.assignments.push(fact(id,'appearance',appearance.id))
  }
  return draft
}

export function fact(id:string,type:'scene'|'appearance',subject:string):Assignment {
  return {id,tagKey:'fixture/glasses.svg',signatureId:type,slots:{subject:[{type,id:subject}]},
    origin:'manual',status:'confirmed',intervals:[]}
}
