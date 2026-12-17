<script lang="ts">
  import type {Item} from './fixtures'
  let {item}:{item:Item}=$props()
  let n=$derived(item.index)
  const uid=$props.id()
  const palettes=[
    ['#674269','#ffa472','#653956','#291e40','#14172e'],
    ['#142e57','#9584b5','#51517f','#252d57','#101830'],
    ['#164556','#95c6b3','#416b79','#254452','#112832'],
    ['#443260','#e79195','#815276','#443355','#211831'],
    ['#4c5852','#ecd28b','#827554','#424539','#20292a'],
    ['#1b3853','#80bcd2','#48708b','#253f5a','#101e33'],
    ['#713746','#ffb073','#ad625b','#603c50','#291f32']
  ]
  let p=$derived(palettes[n%palettes.length])
  let skin=$derived(['#eac3a9','#cf9979','#f4cba9','#a76e5d'][n%4])
  let hair=$derived(['#e1e4dc','#202638','#894c48','#d3a168','#8883aa','#ad535f','#373347'][n%7])
</script>

{#if item.icon}
  <img src={item.icon} alt=""/>
{:else if item.variant==='character' || item.variant==='unknown'}
  <svg viewBox="0 0 200 300" aria-hidden="true">
    <path fill={p[3]} d="M0 0h200v300H0z"/>
    <circle cx="100" cy="114" r="87" fill={p[2]}/>
    <path fill={p[4]} d="M0 300v-33Q3 219 76 202h48q73 15 76 65v33z"/>
    <path fill={hair} d={n%2?'M41 148Q6 28 102 25q97 4 54 130z':'M31 203Q4 19 96 24q95-3 72 179l-43 13-27-41-34 40z'}/>
    <path fill={skin} d="M79 161h42v50l-21 25-21-25z"/>
    <path fill={p[3]} opacity=".28" d="M79 172h42v16l-21 17-21-11z"/>
    <path fill={skin} d="M45 87Q42 36 99 37q62 0 56 60l-6 44q-3 22-41 45h-16q-38-25-41-45z"/>
    <path fill={hair} d={['M38 138L29 78Q42 16 104 22q73 4 63 96l-28-58-20 41-15-35-32 40 4-33-22 25-8 43z',
    'M39 132Q8 25 95 19q84 1 66 109l-19-63-8 30-28-36-16 34-7-28-28 34-7 32z',
    'M34 134Q13 30 88 23q86-7 77 105l-36-60-66 37 22-22-34 19-9 37z'][n%3]}/>
    {#each [0,1] as side}
      <g transform={side?'translate(200 0) scale(-1 1)':''}>
        <path d="M61 111q12-6 26 0" fill="none" stroke={p[4]} stroke-width="2"/>
        <path d="M61 121q13-8 27 1-13 13-27-1" fill="#fff5ec"/>
        <circle cx="76" cy="122" r="5" fill={p[2]}/>
        <circle cx="76" cy="122" r="3" fill={p[4]}/>
        <circle cx="74" cy="120" r="1.4" fill="white"/>
        <path d="M57 117q14 0 31 4-15-10-25-2z" fill={p[4]}/>
      </g>
    {/each}
    {#if n%5===1}<path fill="none" stroke={p[4]} stroke-width="3" d="M53 113h41v20H53zm53 0h41v20h-41zm-12 5h12"/>{/if}
    <path d="M100 126l-3 15 4 1m-12 14q11 5 22-1" fill="none" stroke="#844b47" stroke-width="1.6"/>
    <path fill={p[2]} d="M100 236l-35-48-15 32 22 2 28 46 28-46 22-2-15-32z"/>
    <path stroke={p[1]} d="M100 239v61"/>
  </svg>
{:else}
  <svg viewBox={item.variant==='song'?'60 0 180 180':'0 0 320 180'} aria-hidden="true">
    <defs><linearGradient id={uid} x2="0" y2="1">
      <stop stop-color={p[0]}/><stop offset=".72" stop-color={p[1]}/>
    </linearGradient></defs>
    <path fill={'url(#'+uid+')'} d="M0 0h320v180H0z"/>
    <circle cx={65+(n*79+143)%190} cy={38+n*7%36} r={18+n%6*2} fill="#ffe4a8"/>
    {#each [0,1] as layer}
      <polygon fill={p[2+layer]} points={'0,180 '+Array.from({length:11},(_,i)=>
        (32*i)+','+(56+layer*26+Math.round(47*Math.abs(Math.sin((i+1)*(n+2)*.37+layer))))).join(' ')+' 320,180'}/>
    {/each}
    {#if n%3===0}
      {#each Array(20) as _,i}
        <g transform={'translate('+i*16+' '+(92+(i*37+n*9)%44)+')'}>
          <rect fill={p[4]} width="17" height="90"/>
          {#each Array(6) as _,j}
            <path stroke={p[1]} opacity={(i+j)%3?.9:.2} stroke-width="2" d={'M4 '+(8+j*7)+'h3m3 0h3'}/>
          {/each}
        </g>
      {/each}
    {:else if n%3===1}
      <path fill={p[4]} d="M0 108l165 26 155-32v78H0z"/>
      <path fill={p[3]} d="M162 132h9l80 48H77z"/>
      <path stroke={p[1]} stroke-dasharray="6 6" d="M166 135v45"/>
    {:else}
      <path fill={p[2]} d="M0 120h320v60H0z"/>
      <path fill={p[4]} d="M0 102l106 31-37 8 184 21 67-26v44H0z"/>
      <path stroke={p[1]} d="M111 128h61m-41 4h27m-13 8h43m-22-4h39"/>
    {/if}
    {#if n%4===0}
      <g stroke={p[4]} fill="none"><path stroke-width="4" d="M41 51v129M255 73v107"/>
        <path d="M0 44Q125 111 320 59M0 50Q125 123 320 63"/></g>
    {/if}
    {#if item.variant==='song'}<circle cx="150" cy="90" r="65" fill={p[4]} opacity=".75"/><circle cx="150" cy="90" r="18" fill={p[1]}/>{/if}
  </svg>
{/if}
<style>
  svg,img { display:block; width:100%; height:auto }
</style>
