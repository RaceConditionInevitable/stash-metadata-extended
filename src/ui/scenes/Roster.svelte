<script lang="ts">
  import type {Scene} from '../../core/model'
  import type {SceneDetail} from '../../adapters/stash/probe'
  import type {Upload} from '../../adapters/stash/artwork'
  import Portrait from '../characters/Portrait.svelte'
  import {timingOf} from '../../core/time'
  import {characterName,rosterLinks} from '../../core/identity'
  import {portrait} from '../../adapters/stash/sceneEdit'
  import Cover from '../shared/Cover.svelte'
  import Card from '../shared/Card.svelte'
  let {doc,stored,native,people,uploads,character='',appearance='',select,open,add,adopt,adoptAll,overview=false,disabled=false}:{
    doc:Scene|null|undefined,stored?:Scene|null,native:SceneDetail['performers'],people:SceneDetail['performers'],uploads:Upload[],
    character?:string,appearance?:string,select:(character:string,appearance?:string)=>void,open?:()=>void,add?:()=>void,
    adopt?:(p:SceneDetail['performers'][number])=>void,adoptAll?:()=>void,overview?:boolean,disabled?:boolean
  }=$props()
  const active=$derived(doc?.characters.find(c=>c.id===character)??doc?.characters[0])
  const looks=$derived(doc?.appearances.filter(a=>a.characterId===active?.id)??[])
  const links=$derived(rosterLinks(doc,native))
  function reviewed(id:string,type:'character'|'appearance') {
    return doc?.reviewStates.filter(r=>r.entity.type===type&&r.entity.id===id&&r.status!=='unreviewed').length??0
  }
</script>
<section aria-label={overview?'Scene overview roster':'Scene roster'}>
  <header><h3>{overview?'Characters ('+((doc?.characters.length??0)+links.nativeOnly.length)+')':'Characters'}</h3>
    <div>{#if adoptAll&&links.nativeOnly.length>1}<button disabled={disabled} onclick={adoptAll}>Adopt all native performers</button>{/if}
      {#if add}<button disabled={disabled} onclick={add}>+ Unknown</button>{/if}</div>
  </header>
  <div class="cards" aria-label={overview?'Overview characters':undefined}>
    {#each doc?.characters??[] as c (c.id)}
      {@const person=people.find(p=>p.id===c.performerId)}
      {@const status=c.identityStatus==='unknown'?'Unidentified':!links.detached.includes(c)?'Identified':
        stored?.characters.some(before=>before.performerId===c.performerId)?(person?'Native link missing':'Performer unavailable'):'Link staged'}
      <Portrait {uploads} entry={{scene:doc!.sceneId,title:'',character:c,person,variants:doc!.appearances.filter(a=>a.characterId===c.id)}}
        selected={!overview&&active?.id===c.id} select={()=>select(c.id)} badge={status==='Identified'?undefined:status}
        caption={overview?'':status+' · '+reviewed(c.id,'character')+' reviewed'}/>
    {/each}
    {#each links.nativeOnly as person (person.id)}
      <Card variant="character" title={person.name} image={portrait(person)}
        meta={overview?'':doc===undefined?'Context unavailable':'No occurrence yet'}
        badge={doc===undefined?'Context unavailable':'Native only'} actionLabel={adopt&&!disabled?'Add '+person.name+' as character':undefined}
        open={adopt&&!disabled?()=>adopt(person):undefined}>
        {#snippet art()}<Cover kind="character" id={'performer/'+person.id}/>{/snippet}
      </Card>
    {/each}
    {#if !doc?.characters.length&&!links.nativeOnly.length}<p>No characters yet.</p>{/if}
  </div>
  {#if active&&doc&&!overview}<header><h3>{characterName(active,people)} · appearances</h3><button disabled={disabled} onclick={open}>Edit selection</button></header>
    <div class="cards">
      {#each looks as look (look.id)}
        <Portrait {uploads} entry={{scene:doc.sceneId,title:'',character:active,person:people.find(p=>p.id===active.performerId),variants:looks,look}} selected={look.id===(appearance||looks[0]?.id)} select={()=>select(active.id,look.id)} caption={(timingOf(look)==='ranges'?look.intervals.map(t=>t.start+'–'+t.end+' s').join(', '):timingOf(look)==='whole-file'?'Whole file':'Unknown timing')+' · '+reviewed(look.id,'appearance')+' reviewed'}/>
      {/each}
    </div>
  {/if}
</section>
<style>
  header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin:12px 0 8px}
  header>div{display:flex;flex-wrap:wrap;gap:4px}
  h3{font-size:15px;margin:0}
  .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(88px,100%),112px));gap:8px}
  .cards :global(article){min-width:0}
  p{color:var(--sub)}
</style>
