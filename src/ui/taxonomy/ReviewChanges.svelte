<script lang="ts">
  import type { Category, Journal,Snapshot,plan } from '../../core/taxonomy'
  import { equal,links } from '../../core/taxonomy'
  import { indexSnapshot } from '../../core/taxonomy'
  import { paths } from './catalog'
  import {entityTypeLabel} from './signatureHelpers'
  import Review from '../shared/Review.svelte'
  let {base,proposal}:{base:Snapshot,proposal:Journal|ReturnType<typeof plan>}=$props()
  const labels=$derived(new Map([...base.categories,...proposal.categories].map(c=>[c.id,c.label])))
  function label(key:string) { return (labels.get(key)??key)+' · '+key.slice(0,8) }
  function membership(row:Pick<Category,'primary'|'secondary'>) {
    return links(row).map((id,i)=>(i?'Secondary ':'Primary ')+label(id)).join(', ') || 'None'
  }
  function describe(row?:Category) {
    return row?[row.label,row.kind,'order '+row.order,membership(row),row.description,row.artwork].filter(Boolean).join(' · '):'None'
  }
  function signatureChanges(before:TagSignatures,after:TagSignatures) {
    const change:{label:string,before:string,after:string}[]=[]
    function add(label:string,a:string,b:string){if(a!==b)change.push({label,before:a,after:b})}
    for(const id of new Set([...before,...after].map(s=>s.id))){
      const old=before.find(s=>s.id===id),next=after.find(s=>s.id===id)
      const structure=(sig:TagSignatures[number]|undefined)=>sig?sig.slots.map(slot=>
        `${slot.label} (${slot.id}): ${entityTypeLabel(slot.allowedTypes)} · ${slot.min}–${slot.max??'∞'}`+
        `${slot.ordered?' · ordered':''}${slot.allowDuplicates?' · duplicates allowed':''}${slot.exclusiveGroup?' · exclusive '+slot.exclusiveGroup:''}`
      ).join('; ') + ` · ${sig.intervalPolicy} intervals · distinct by ${sig.distinctBy}`+
        `${sig.repeatable?' · repeatable':''}${sig.allowSameEntityAcrossSlots?' · shared participants allowed':''}`:'—'
      add(`${id} · Structure`,structure(old),structure(next))
      add(`${id} · Default description`,old?.descriptionTemplate??'—',next?.descriptionTemplate??'—')
      for(const field of ['roleDescriptions','perspectiveTemplates'] as const){
        const left=old?.[field]??{},right=next?.[field]??{}
        for(const slot of new Set([...Object.keys(left),...Object.keys(right)]))
          add(`${id} · ${slot} ${field==='roleDescriptions'?'perspective':'legacy template'}`,left[slot]??'—',right[slot]??'—')
      }
    }
    return change
  }
  type TagSignatures = NonNullable<Snapshot['tags'][number]['extension']>['signatures']
  const changes=$derived.by(()=>{
    const before=new Map(base.categories.map(c=>[c.id,c]))
    const after=new Map(proposal.categories.map(c=>[c.id,c]))
    return [...new Set([...before.keys(),...after.keys()])].filter(id=>!equal(before.get(id),after.get(id)))
      .map(id=>({label:label(id),before:describe(before.get(id)),after:describe(after.get(id))}))
  })
  const affected=$derived.by(()=>{
    if(!changes.length) return []
    const {members}=indexSnapshot(base,paths)
    const keys=new Set(proposal.categories.map(c=>c.id))
    const old=new Map(base.categories.map(c=>[c.id,c]))
    const affected=new Set<string>()
    for(const c of proposal.categories) if(!equal(c,old.get(c.id)))
      for(const id of members.get(c.id)??[]) affected.add(id)
    for(const c of base.categories) if(!keys.has(c.id))
      for(const id of members.get(c.id)??[]) affected.add(id)
    return base.tags.filter(t=>affected.has(t.id))
  })
</script>
{#if 'create' in proposal && proposal.create}
  {@const tag=proposal.create}
  {@const ext=tag.extension!}
  <h3>Create native tag · {tag.name}</h3>
  <p>{tag.description||'No description'}</p>
  <p>Memberships · {membership(ext)}</p>
  {#if ext.artwork}<p>Set artwork in SMX and Classic Stash.</p>{/if}
  <details><summary>Signatures</summary>{JSON.stringify(ext.signatures)}</details>
  <p>Stash assigns the ID first. If setup is interrupted, check All Tags before trying again.</p>
{:else}
<p>{changes.length} category changes · {proposal.writes.length} native tag updates</p>
<Review {changes}/>
{#if affected.length}
  <details>
    <summary>{affected.length} tags in affected subtrees</summary>
    {#each affected as tag}<div>{tag.name} · ID {tag.id}</div>{/each}
  </details>
{/if}
{#each proposal.writes as write}
  {@const a=write.before}
  {@const b=write.after}
  <h3>{a.name} · ID {a.id}</h3>
  {#if (a.extension?.artwork??null)!==b.extension?.artwork}
    <p>{b.extension?.artwork?'Set':'Remove'} artwork in SMX and Classic Stash.</p>
  {/if}
  <Review changes={[
    {label:'Native name',before:a.name,after:b.name},
    {label:'Native description',before:a.description??'—',after:b.description??'—'},
    {label:'Memberships',before:a.extension?membership(a.extension):'Legacy',after:membership(b.extension!)},
    {label:'Catalog path',before:a.extension?.catalogKey??'Unmapped',after:b.extension?.catalogKey??'Unmapped'},
    {label:'Artwork',before:a.extension?.artwork??'—',after:b.extension?.artwork??'—'},
    ...signatureChanges(a.extension?.signatures??[],b.extension!.signatures),
    {label:'Assignment compatibility revision',before:String(a.extension?.definitionRevision??0),after:String(b.extension!.definitionRevision)},
    {label:'SMX revision',before:String(a.extension?.revision??0),after:String(b.extension!.revision)}
  ].filter(change=>change.before!==change.after)}/>
{/each}
<p>Native parents and scene links stay unchanged. No native tags will be created or deleted.</p>
{/if}
