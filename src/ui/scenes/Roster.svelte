<script lang="ts">
  import type {Scene} from '../../core/model'
  import type {SceneDetail} from '../../adapters/stash/probe'
  import type {Upload} from '../../adapters/stash/artwork'
  import Portrait from '../characters/Portrait.svelte'
  import {timingOf} from '../../core/time'
  let {doc,people,uploads,character,appearance,select,open,add,disabled=false}:{doc:Scene,people:SceneDetail['performers'],uploads:Upload[],character:string,appearance:string,select:(character:string,appearance?:string)=>void,open:()=>void,add:()=>void,disabled?:boolean}=$props()
  const active=$derived(doc.characters.find(c=>c.id===character)??doc.characters[0])
  const looks=$derived(doc.appearances.filter(a=>a.characterId===active?.id))
  function reviewed(id:string,type:'character'|'appearance') {
    return doc.reviewStates.filter(r=>r.entity.type===type&&r.entity.id===id&&r.status!=='unreviewed').length
  }
</script>
<section aria-label="Scene roster">
  <header><h3>Characters</h3><button disabled={disabled} onclick={add}>+ Unknown</button></header>
  <div class="cards">
    {#each doc.characters as c (c.id)}
      <Portrait {uploads} entry={{scene:doc.sceneId,title:'',character:c,person:people.find(p=>p.id===c.performerId),variants:doc.appearances.filter(a=>a.characterId===c.id)}} selected={active?.id===c.id} select={()=>select(c.id)} caption={(c.identityStatus==='unknown'?'Scene local':'Identified')+' · '+reviewed(c.id,'character')+' reviewed'}/>
    {:else}<p>No local characters.</p>{/each}
  </div>
  {#if active}<header><h3>{active.label} · appearances</h3><button disabled={disabled} onclick={open}>Edit selection</button></header>
    <div class="cards">
      {#each looks as look (look.id)}
        <Portrait {uploads} entry={{scene:doc.sceneId,title:'',character:active,person:people.find(p=>p.id===active.performerId),variants:looks,look}} selected={look.id===(appearance||looks[0]?.id)} select={()=>select(active.id,look.id)} caption={(timingOf(look)==='ranges'?look.intervals.map(t=>t.start+'–'+t.end+' s').join(', '):timingOf(look)==='whole-file'?'Whole file':'Unknown timing')+' · '+reviewed(look.id,'appearance')+' reviewed'}/>
      {/each}
    </div>
  {/if}
</section>
<style>
  header{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:12px 0 8px}h3{font-size:15px;margin:0}.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(88px,100%),112px));gap:8px}.cards :global(article){min-width:0}p{color:var(--sub)}
</style>
