<script lang="ts">
  import GenderField from "../shared/GenderField.svelte"
  import {characterLink} from '../../plugin/routes'
  import {newCharacter,linkPerformer,type Scene,type Character,type Appearance} from '../../core/model'
  import {removal} from '../../core/sceneEdit'
  import type {Named} from '../../adapters/stash/probe'
  import Portrait from '../characters/Portrait.svelte'
  import type {Upload} from '../../adapters/stash/artwork'
  import Choices from './Choices.svelte'
  import References from './References.svelte'
  import Confirm from '../shared/Confirm.svelte'
  import TimingFields from '../shared/TimingFields.svelte'
  import Field from '../shared/Field.svelte'

  let {doc=$bindable(),people=$bindable(),uploads=$bindable(),editing,compactLooks=false,video,working,selected=$bindable(''),selectedLook=$bindable(''),selectedOnly=false,editorOpen=$bindable(false),propertiesOnly=false,position,timingSelection}:{
    doc:Scene,people:Named[],uploads:Upload[],editing:boolean,compactLooks?:boolean,video?:HTMLVideoElement,working:(value:boolean)=>void,selected?:string,selectedLook?:string,selectedOnly?:boolean,editorOpen?:boolean,propertiesOnly?:boolean,position?:number,timingSelection?:{kind:'appearance'|'assignment'|'song_usage';id:string;range?:number}
  }=$props()
  const active=$derived(doc.characters.find(c=>c.id===selected)??doc.characters[0])
  let target=$state<string>()
  let confirm:Confirm
  let pending=$state<ReturnType<typeof removal>>()
  let serial=1
  export function create(person?:Named){
    while(doc.characters.some(c=>c.label==='Unknown '+serial)) serial++
    const {character,appearance}=newCharacter(crypto.randomUUID(),crypto.randomUUID(),person?.name||'Unknown '+serial++)
    doc.characters.push(person?linkPerformer(character,person.id,person):character)
    doc.appearances.push(appearance)
    selected=character.id;selectedLook=appearance.id
  }
  function choose(person:Named){
    if(!people.some(p=>p.id===person.id)) people.push(person)
    const index=doc.characters.findIndex(c=>c.id===target)
    if(index>=0) doc.characters[index]=linkPerformer(doc.characters[index],person.id,person)
    else if(target==='') create(person)
    target=undefined
  }
  export function identify(id:string){selected=id;target=id}
  export function ask(type:'character'|'appearance',id:string){
    if(type==='character')selected=id
    pending=removal(doc,type,id)
    confirm.show()
  }
  function remove(){
    if(!pending || pending.blockers.length) return
    doc.characters=doc.characters.filter(c=>!pending!.people.some(r=>r.id===c.id))
    doc.appearances=doc.appearances.filter(a=>!pending!.looks.some(r=>r.id===a.id))
    target=undefined
    if(pending.people.length)editorOpen=false
    pending=undefined
  }
  function variant(id:string) {
    const n=doc.appearances.filter(a=>a.characterId===id).length+1
    const look={id:crypto.randomUUID(),characterId:id,label:'Appearance '+n,intervals:[]}
    doc.appearances.push(look)
    selectedLook=look.id
  }
</script>
{#snippet references(item:Character|Appearance)}
  <References {item} {editing} {video} {uploads} {working}
    add={(ref,file)=>{
      if(file && !uploads.some(u=>u.key===file.key)) uploads.push(file)
      item.references=[...item.references??[],ref]
    }}
    remove={(i,keep)=>{
      if(!item.references) return
      if(keep) item.references[i]={timestamp:item.references[i].timestamp}
      else item.references.splice(i,1)
    }}/>
{/snippet}
{#snippet picker()}
  <Choices kind="performers" pick={choose}/>
  <button onclick={()=>target=undefined}>Close search</button>
{/snippet}
{#if editing && !propertiesOnly && !editorOpen}
  <div class="row">
    <button data-primary onclick={()=>target=''}>Add from performer</button>
    <button onclick={()=>create()}>Add unknown</button>
  </div>
  {#if target!==undefined}
    <h3>{target===''?'Select existing performer':'Identify '+doc.characters.find(c=>c.id===target)?.label}</h3>
    {@render picker()}
  {:else}
    <div class="collection" aria-label="Characters in this scene">
      {#each doc.characters as character (character.id)}
        {@const person=people.find(p=>p.id===character.performerId)}
        {@const variants=doc.appearances.filter(a=>a.characterId===character.id)}
        <section class="character-card">
          <Portrait {uploads} entry={{scene:doc.sceneId,title:'',character,person,variants}} open={()=>{selected=character.id;selectedLook=variants[0]?.id??'';editorOpen=true}}
            caption={(person?'Identified'+(person.name!==character.label?' · '+person.name:''):character.performerId?'Missing performer':'Local unidentified')+' · '+variants.length+(variants.length===1?' appearance':' appearances')}/>
          <div class="card-actions">
            <button aria-label={'Edit '+character.label} onclick={()=>{selected=character.id;selectedLook=variants[0]?.id??'';editorOpen=true}}>Edit</button>
            {#if !character.performerId}<button aria-label={'Identify '+character.label} onclick={()=>identify(character.id)}>Identify</button>{/if}
            <button aria-label={'Remove '+character.label} onclick={()=>ask('character',character.id)}>Remove</button>
          </div>
        </section>
      {:else}<p>No local characters yet. Add a performer or an unidentified character.</p>{/each}
    </div>
  {/if}
{:else if editing && !propertiesOnly}
  <div class="row"><button onclick={()=>{editorOpen=false;target=undefined}}>Back to roster</button><strong>{active?.label}</strong></div>
{/if}
{#if !editing && active}
  <div class="portraits">
    {#each doc.characters as character (character.id)}
      {@const person=people.find(p=>p.id===character.performerId)}
      {@const variants=doc.appearances.filter(a=>a.characterId===character.id)}
      <Portrait entry={{scene:doc.sceneId,title:'',character,person,variants}}
        select={()=>selected=character.id} selected={active.id===character.id}
        caption={(person?person.name+' · #'+person.id:character.performerId?'Missing performer':'Local unknown')+
          ' · '+variants.length+(variants.length===1?' appearance':' appearances')}/>
    {/each}
  </div>
  <h3>Appearance metadata · {active.label}</h3>
  <a href={characterLink(doc.sceneId,active.id)}>Open character details</a>
{/if}
{#each doc.characters as character,index (character.id)}
  {#if (!editing || editorOpen || propertiesOnly) && (editing&&!selectedOnly || character.id===active?.id)}
  {@const person=people.find(p=>p.id===character.performerId)}
  {@const variants=doc.appearances.filter(a=>a.characterId===character.id)}
  <article aria-label={'Character '+(index+1)} class:editing>
    {#if editing}
      <Portrait list {uploads} entry={{scene:doc.sceneId,title:'',character,person,variants}}
        caption={(person?person.name+' · #'+person.id:character.performerId?'Missing performer':'Local unknown')+
          ' · '+variants.length+(variants.length===1?' appearance':' appearances')}/>
      <Field label="Character label" bind:value={character.label} required/>
      <GenderField label="Character gender" value={character.gender} allowUnknown change={gender=>character.gender=gender||undefined}/>
      <label>Notes<textarea bind:value={character.notes} rows="2"></textarea></label>
      <div class="row">
        <button onclick={()=>target=character.id}>{character.performerId?'Change performer':'Identify'}</button>
        <button onclick={()=>ask('character',character.id)}>Remove character</button>
      </div>
      {#if target===character.id}{@render picker()}{/if}
    {:else if character.notes}<p>{character.notes}</p>{/if}
    {@render references(character)}
    {#each variants as look,i (look.id)}
      {#snippet appearanceFields()}
        <section aria-label={'Appearance '+(i+1)}>
          <Portrait list {uploads} entry={{scene:doc.sceneId,title:'',character,person,variants,look}}
            caption={look.intervals.map(t=>t.start+'–'+t.end+' s').join(', ') || (look.timing==='whole-file'?'Whole file':'Timing unknown')}/>
          {#if editing}
            <Field label="Appearance label" bind:value={look.label} required/>
            <TimingFields item={look} duration={doc.durationSeconds??video?.duration} {position} selectedRange={timingSelection?.kind==='appearance'&&timingSelection.id===look.id?timingSelection.range:undefined}/>
            <div class="row">
              <button onclick={()=>ask('appearance',look.id)}>Remove appearance</button>
            </div>
          {/if}
          {@render references(look)}
        </section>
      {/snippet}
      {#if selectedOnly && look.id!==(variants.find(v=>v.id===selectedLook)?.id??variants[0]?.id)}
        <button onclick={()=>selectedLook=look.id}>{look.label}</button>
      {:else if compactLooks&&!selectedOnly}
        <details>
          <summary>
            <span>Appearance {i+1}</span> {look.label || 'Untitled'}
          </summary>
          {@render appearanceFields()}
        </details>
      {:else}
        {@render appearanceFields()}
      {/if}
    {/each}
    {#if editing}<button onclick={()=>variant(character.id)}>Add appearance</button>{/if}
  </article>
  {/if}
{:else}
  <p>No local characters yet. Native performer links stay separate.</p>
{/each}
<Confirm bind:this={confirm} title="Review removal" action="Stage removal" blocked={!!pending?.blockers.length} confirm={remove}>
  {#if pending}
    <p>{[...pending.people,...pending.looks].map(r=>r.label).join(', ')}</p>
    <p>{pending.references} references will be detached. Stored images are retained. Review any affected native performer link before saving.</p>
    {#each pending.blockers as reason}<p>Blocked · {reason}</p>{/each}
  {/if}
</Confirm>
<style>
  a {color:var(--accent)}
  .collection {display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,174px),1fr));gap:16px;margin:12px 0}
  .character-card {padding:0;border:0;margin:0;min-width:0}
  .card-actions {display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
  .card-actions button {flex:0 0 auto;padding-inline:6px;white-space:nowrap;font-size:12px}

  .collection :global(small) {white-space:normal}
  .portraits {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px var(--gap)}
  h3 {font-size:15px;margin:20px 0 8px}
  @media(max-width:540px){.portraits {grid-template-columns:repeat(2,minmax(0,1fr))}}
  article.editing {border-top:1px solid var(--edge);margin:12px 0;padding-top:8px}
  details {border-top:1px solid var(--line)}
  summary {cursor:pointer;min-height:var(--control);padding:8px 4px;overflow-wrap:anywhere}
  summary span {color:var(--sub);font-size:12px;margin-right:8px}
  summary::marker,details[open] summary {color:var(--accent)}
  summary:hover {background:var(--raised)}
  section {margin:12px 0;padding-left:12px;border-left:2px solid var(--line)}
  .row {display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:8px 0}
  label {display:block;margin:4px 0}
  textarea {display:block;width:100%;margin-top:4px}
  p {white-space:pre-wrap;color:var(--sub)}
</style>
