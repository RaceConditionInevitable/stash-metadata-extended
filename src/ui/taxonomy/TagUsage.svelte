<script lang="ts">
  import {characterName} from '../../core/identity'
  import {onMount} from 'svelte'
  import {adapter} from '../../adapters/stash/probe'
  import {stashTransport} from '../../adapters/stash/taxonomy'
  import {tagCatalog,usageDocument,usagePages,usedAssignments} from '../../adapters/stash/tagUsage'
  import {media,title} from '../../adapters/stash/scenes'
  import {participants} from '../../core/facts'
  import {assignmentDescription,refKey} from '../../core/relationships'
  import type {EntityRef,Registry} from '../../core/model'
  import type {Tag} from '../../core/taxonomy'
  import Picture from './Picture.svelte'
  import Notice from '../shared/Notice.svelte'
  import {characterLink} from '../../plugin/routes'

  let {tag,instance}:{tag:Tag,instance:string|null}=$props()
  const controller=new AbortController()
  const api=adapter(stashTransport(controller.signal))
  let pages:ReturnType<typeof usagePages>
  let catalog=$state.raw<Registry>()
  type Entry={id:string,title:string,image?:string,native:boolean,facts:{id:string,description:string,roles:{label:string,subjects:{label:string,href?:string}[]}[]}[]}
  let entries=$state.raw<Entry[]>([])
  let busy=$state(false),error=$state(''),loaded=$state(0),total=$state(0),incomplete=$state(0)
  let start=$state(true)
  const songs=$derived(catalog?.songs.filter(s=>s.tags?.includes('native:'+tag.id) || (!!tag.extension?.catalogKey&&s.tags?.includes(tag.extension.catalogKey)))??[])
  const recordings=$derived(catalog?.recordings.filter(r=>r.tags?.includes('native:'+tag.id) || (!!tag.extension?.catalogKey&&r.tags?.includes(tag.extension.catalogKey)))??[])

  async function next(reset=false){
    if(busy)return
    busy=true;error=''
    try {
      if(reset||start){pages=usagePages(api);entries=[];loaded=0;total=0;incomplete=0;start=false}
      const [result,registry]=await Promise.all([pages.next(),catalog??tagCatalog(api)])
      catalog=registry
      if(result.done)return
      const {rows,loaded:scanned,total:count}=result.value
      const extra:Entry[]=[]
      for(const row of rows) {
        const native=row.tags.some(t=>t.id===tag.id)
        const facts:Entry['facts']=[]
        try {
          const doc=usageDocument(row,instance)
          if(doc) {
            const labels=participants(doc,row.performers,registry)
            const persons=new Map(doc.characters.map(c=>[c.id,c]))
            const looks=new Map(doc.appearances.map(a=>[a.id,a]))
            const people=new Map(row.performers.map(p=>[p.id,p.name]))
            function label(ref:EntityRef){
              if(ref.type==='scene') return title(row)
              if(ref.type==='character') {
                const person=persons.get(ref.id)
                return person?characterName(person,row.performers):labels.label(ref)
              }
              if(ref.type==='appearance') {
                const look=looks.get(ref.id)
                const owner=look&&persons.get(look.characterId)
                if(look) return `${owner?characterName(owner,row.performers):'Unknown character'} / ${look.label}`
              }
              if(ref.type==='performer') return people.get(ref.id)??labels.label(ref)
              return labels.options.find(option=>refKey(option.ref)===refKey(ref))?.label??labels.label(ref)
            }
            function subject(ref:EntityRef){
              const look=ref.type==='appearance'?looks.get(ref.id):undefined
              const recording=ref.type==='song_usage'?doc?.songUsages.find(u=>u.id===ref.id)?.recordingId:
                ref.type==='recording'?ref.id:undefined
              const song=ref.type==='song'?ref.id:registry.recordings.find(r=>r.id===recording)?.songId
              const href=look?characterLink(row.id,look.characterId,look.id):
                ref.type==='character'&&persons.has(ref.id)?characterLink(row.id,ref.id):
                  song?'#songs/'+encodeURIComponent(song)+(recording?'/recordings/'+encodeURIComponent(recording):''):
                    ref.type==='song_usage'?'#scenes/'+row.id+'/soundtrack':undefined
              return {label:label(ref),href}
            }
            for(const f of usedAssignments(doc,tag).filter(f=>f.status==='confirmed')){
              const sig=tag.extension?.signatures.find(s=>s.id===f.signatureId)
              const roles=(sig?.slots??Object.keys(f.slots).map(id=>({id,label:id}))).map(slot=>({
                label:slot.label,subjects:(f.slots[slot.id]??[]).map(subject)
              }))
              const compatible=sig && tag.extension?.definitionRevision===f.definitionRevision
              facts.push({id:f.id,description:compatible?assignmentDescription(f,sig,tag.name,label):`${tag.name} · Definition differs from this assignment`,roles})
            }
          }
        }catch{incomplete++}
        if(native||facts.length) extra.push({id:row.id,title:title(row),image:media(row.id,'screenshot',row.paths.screenshot),native,facts})
      }
      if(controller.signal.aborted)return
      entries=[...entries,...extra];loaded=scanned;total=count
    }catch(cause){if(!controller.signal.aborted) error=String(cause)}
    finally{busy=false}
  }
  onMount(()=>{void next();return ()=>{controller.abort();void pages?.return(undefined)}})
</script>
<h2>Usage</h2>
{#if busy}<Notice kind="loading" message="Reading scene usage…"/>{/if}
{#if error}<Notice kind="error" message={error} retry={()=>next(true)}/>{/if}
{#if !start}<small>Scanned {loaded} of {total} scenes · {entries.length} with usage{incomplete?' · '+incomplete+' with unreadable metadata':''}</small>{/if}
{#each entries as row (row.id)}
  <article>
    <a class="art" href={'#scenes/'+row.id} aria-label={'Open '+row.title}><Picture src={row.image} fallback={{kind:'scene',id:row.id}}/></a>
    <div>
      <a href={'#scenes/'+row.id}><strong>{row.title}</strong></a>
      {#if row.native}<small>Native scene tag</small>{/if}
      {#each row.facts as fact (fact.id)}
        <div class="fact"><a href={'#scenes/'+row.id+'/assignments/'+encodeURIComponent(fact.id)}>{fact.description}</a>
          {#each fact.roles as role}
            <div class="subjects"><small>{role.label} ·</small>
              {#each role.subjects as person,i}{i?', ':''}{#if person.href}<a href={person.href}>{person.label}</a>{:else}<span>{person.label}</span>{/if}{:else}<small>Empty</small>{/each}
            </div>
          {/each}
        </div>
      {/each}
    </div>
  </article>
{:else}
  {#if !busy&&!error&&loaded===total}<p>No scene usage found{incomplete?' in readable records':''}.</p>{/if}
{/each}
{#if loaded<total&&!error}<button disabled={busy} onclick={()=>next()}>Scan next scenes</button>{/if}
{#if songs.length||recordings.length}
  <h3>Catalog tags</h3>
  {#each songs as song}<div><a href={'#songs/'+encodeURIComponent(song.id)}>{song.title}</a> <small>Song</small></div>{/each}
  {#each recordings as recording}<div><a href={'#songs/'+encodeURIComponent(recording.songId)+'/recordings/'+encodeURIComponent(recording.id)}>{catalog?.songs.find(s=>s.id===recording.songId)?.title} · {recording.version}</a> <small>Recording</small></div>{/each}
{/if}

<style>
  h2{margin:0 0 8px;font-size:17px}
  small{color:var(--sub)}
  article small{display:block}
  article{display:grid;grid-template-columns:minmax(60px,132px) minmax(0,1fr);gap:10px;border-bottom:1px solid var(--line);padding:8px 0}
  .art{aspect-ratio:16/9;align-self:start}.art > :global(span){aspect-ratio:16/9}
  .art :global(img),.art :global(svg){aspect-ratio:16/9;object-fit:cover}
  .fact{border-top:1px solid var(--line);padding-top:4px;margin-top:4px}
  .subjects{font-size:12px}.subjects small{display:inline}
  button{margin-top:8px}
</style>
