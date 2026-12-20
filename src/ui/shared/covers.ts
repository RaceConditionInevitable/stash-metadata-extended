// Display-only illustrations. Record IDs seed the choices but never enter SVG markup.
export type CoverKind='character'|'scene'|'tag'

function generator(key:string) {
  let state=2166136261
  for(const char of key) state=Math.imul(state^char.charCodeAt(0),16777619)
  return (limit:number)=>{
    // Mix all the bits so adjacent numeric IDs also get different palettes.
    state=(state+0x9e3779b9)>>>0
    let x=Math.imul(state^(state>>>16),0x21f0aaad)
    x=Math.imul(x^(x>>>15),0x735a2d97)
    return Math.floor(((x^(x>>>15))>>>0)/4294967296*limit)
  }
}
type Roll=ReturnType<typeof generator>
const palettes=[
  ['#bc5365','#ffbd7e','#794160','#302a46','#141d30'],
  ['#182e55','#859cc7','#62527a','#38345b','#111a32'],
  ['#314c48','#b2cda9','#507270','#304751','#182728'],
  ['#583968','#f59c99','#9f5774','#503754','#241b35'],
  ['#245779','#92ceca','#457f92','#254459','#112334'],
  ['#9a584b','#ffd182','#995c49','#573943','#231c2d'],
  ['#363a68','#cc98bc','#765b8b','#42345b','#1c1931']
]

function scene(roll:Roll) {
  const [sky,haze,far,near,ink]=palettes[roll(palettes.length)]
  const sun=90+roll(460)
  const ridge=(top:number,color:string)=>{
    const points=Array.from({length:11},(_,i)=>[64*i,top+roll(111)].join(','))
    return '<polygon fill="'+color+'" points="0,360 '+points.join(' ')+' 640,360"/>'
  }
  let art=`<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".85" stop-color="${haze}"/></linearGradient></defs>
    <rect width="640" height="360" fill="url(#sky)"/>
    <circle cx="${sun}" cy="${60+roll(44)}" r="${26+roll(21)}" fill="#ffe8b5"/>
    ${ridge(92,far)}${ridge(139,near)}`
  switch(roll(4)){
    case 0:{
      let windows=''
      for(let x=-8;x<640;){
        const width=38+roll(52),y=162+roll(102)
        art+=`<rect x="${x}" y="${y}" width="${width}" height="200" fill="${ink}"/>`
        for(let i=x+9;i<x+width-10;i+=16)
          for(let j=y+13;j<340;j+=16) if(!roll(3)) windows+='M'+i+' '+j+'h7'
        x+=width+roll(9)
      }
      return art+`<path d="${windows}" stroke="${haze}" opacity=".82" stroke-width="4"/>`
    }
    case 1:
      return art+`<path fill="${ink}" d="M0 217Q145 262 326 249T640 205V360H0Z"/>
        <path fill="${near}" d="M312 250h24L447 360H194Z"/>
        <path d="M324 255v105" stroke="${haze}" stroke-width="3" stroke-dasharray="7 12"/>`
    case 2:{
      let trees=''
      for(let x=0;x<670;x+=30+roll(36)){
        const height=55+roll(126)
        trees+=`M${x} 300l-34 0 23 -${height*.44}h-15l26 -${height*.56} 26 ${height*.56}h-15l23 ${height*.44}Z`
      }
      return art+`<path fill="${ink}" d="${trees}"/><path fill="${ink}" d="M0 275Q300 310 640 256V360H0Z"/>`
    }
    default:
      return art+`<rect y="236" width="640" height="124" fill="${far}"/>
        <path stroke="${haze}" stroke-width="4" opacity=".8" d="M${sun-28} 245h61m-49 10h32m-57 11h81m-53 13h31m-60 12h72"/>
        <path fill="${ink}" d="M0 219L139 264 64 284 470 360H0ZM640 235L538 262 640 298Z"/>`
  }
}

function portrait(roll:Roll) {
  const [,trim,,back,coat]=palettes[roll(palettes.length)]
  const skin=['#ecc5a8','#dba787','#ae755e','#f2cdb5','#ce9672','#965e4c'][roll(6)]
  const hair=['#222437','#e6e3de','#c98e5e','#7c4343','#a896bd','#412e3c','#bd5960','#e4bc75'][roll(8)]
  const style=roll(4)
  const fringe=[
    'M49 148Q25 54 88 37Q143 8 182 56Q204 83 189 154L164 92L151 115L124 74L90 126L79 99L60 161Z',
    'M46 164Q15 31 119 26Q211 26 192 172L166 84Q140 111 74 119L90 98L62 116L64 181Z',
    'M45 142Q24 38 116 29Q208 25 193 169L173 128L165 85L158 132L118 129L112 91L104 129L67 131L56 163Z',
    'M48 154Q28 21 128 27Q209 36 190 156L168 121Q131 111 99 72L113 110L87 92L63 128L61 163Z'
  ][style]
  return `<rect width="240" height="360" fill="${back}"/>
    <circle cx="120" cy="122" r="101" fill="${trim}" opacity=".24"/>
    ${style===1||style===2?'<path fill="'+hair+'" d="M46 99Q25 241 33 263L211 264L193 106Z"/>':''}
    <path fill="${coat}" d="M0 360V322Q20 243 92 235H148Q220 243 240 322V360Z"/>
    <path fill="${skin}" d="M90 204H150V251L120 284L90 251Z"/>
    <path fill="#482735" opacity=".18" d="M90 207H150V231L120 252L90 235Z"/>
    <path fill="${skin}" d="M54 120Q42 47 120 47Q197 51 185 128L174 191Q159 231 120 241Q80 228 66 191Z"/>
    <path fill="${hair}" d="${fringe}"/>
    <g fill="none" stroke-linecap="round">
      <path d="M77 149q13 -8 27 0M136 149q14 -8 27 0" stroke="#382936" stroke-width="3"/>
      <path d="M80 159q12 -6 24 0M136 159q12 -6 24 0" stroke="${back}" stroke-width="6"/>
      <path d="M119 162l-5 19 7 2M109 202q12 ${roll(6)} 24 -1" stroke="#6b4444" stroke-width="2"/>
      <path d="M85 244L120 284L155 244M120 284V360" stroke="${trim}" opacity=".72" stroke-width="3"/>
    </g>`
}

const colors=[
  ['#142b39','#5de0ef'],['#33223e','#ff92c4'],['#16332f','#67e3b2'],
  ['#372529','#ff9f70'],['#242444','#b3a0ff'],['#302c21','#f4ce69'],
  ['#192846','#80bbff'],['#3b2136','#ff808f']
]

function emblem(roll:Roll) {
  const [back,line]=colors[roll(colors.length)]
  const sides=3+roll(6)
  const polygon=(r:number,angle:number)=>Array.from({length:sides},(_,i)=>{
    const a=angle+i*2*Math.PI/sides
    return (r*Math.cos(a)).toFixed(2)+','+(r*Math.sin(a)).toFixed(2)
  }).join(' ')
  const symbols=[
    'M-16 0h6l6 -13 8 26 6 -13h6',
    'M0 -16L14 0 0 16 -14 0ZM0 -8V8',
    'M-15 -6L0 -14 15 -6 0 2ZM-15 1L0 9 15 1M-15 8L0 16 15 8',
    'M-14 3V-3M-7 10V-10M0 16V-16M7 6V-6M14 11V-11',
    'M0 -17Q1 -2 17 0Q1 2 0 17Q-1 2 -17 0Q-1 -2 0 -17Z',
    'M-15 0L-5 -12 5 0 -5 12ZM-5 0L5 -12 15 0 5 12Z',
    'M-15 8L0 -16 15 8ZM-8 15H8',
    'M-5 -14L-11 14M10 -14L4 14M-13 -6H15M-15 6H13',
    'M0 -16V16M-14 -8L14 8M14 -8L-14 8',
    'M-15 0L0 -15 15 0 0 15ZM-15 0H15M0 -15V15'
  ]
  const a=roll(2)?-Math.PI/2:Math.PI/sides-Math.PI/2
  const rim=roll(2)?`<polygon points="${polygon(46,a)}"/>`:'<circle r="44"/>'
  return `<rect width="120" height="120" fill="${back}"/>
    <g transform="translate(60 60)" fill="none" stroke="${line}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
      ${rim}<polygon points="${polygon(37,a+Math.PI/sides)}" opacity=".56"/>
      <path d="${symbols[roll(symbols.length)]}" stroke-width="3"/>
    </g>`
}

export function cover(kind:CoverKind,id:string) {
  const roll=generator(kind+'/'+id)
  const [width,height,draw]=kind==='scene'?[640,360,scene] as const:
    kind==='character'?[240,360,portrait] as const:[120,120,emblem] as const
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${draw(roll)}</svg>`
  return 'data:image/svg+xml,'+encodeURIComponent(svg)
}
