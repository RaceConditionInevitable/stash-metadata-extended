import catalog from '../../../catalog/tag-definitions.seed.json'

const icons = import.meta.glob<string>('../../../catalog/icons/**/*.svg',{eager:true,query:'?url',import:'default'})

import type { Kind } from '../shared/media'
export type { Kind } from '../shared/media'
export type Item = {
  id:string,title:string,meta:string,variant:Kind,index:number,
  icon?:string,group?:string,duration?:string,description?:string
}

const descriptions = [
  'Four-on-the-floor rhythms, synthesizers and recurring grooves.',
  'Fast, forceful kicks and driving electronic rhythms.',
  'Syncopated percussion, broken beats and deep bass.',
  'Memphis samples, distorted bass and cowbell melodies.',
  'Rhythmic vocals, sampled hooks and layered beats.',
  'Guitar-led music spanning alternative and classic rock.',
  'Heavy riffs, powerful drums and distorted guitars.',
  'Melodic hooks and concise, accessible song structures.',
  'Retro synthesizers and electronic film scores.',
  'Slow textures, soft pulses and spacious soundscapes.',
  'Orchestral themes, dramatic builds and instrumental scores.',
  'Styles outside the primary families.'
]
export const tags:Item[]=catalog.definitions.map(({key,displayName,primaryCategoryId},index)=>({
  id:key,title:displayName,group:primaryCategoryId,index,variant:'tag',
  icon:icons['../../../catalog/icons/'+key],
  meta:(11+index*17%91)+' scenes · '+primaryCategoryId.split('/').at(-1)?.replaceAll('-',' ')
}))
const categories:Item[]=tags.filter(t=>t.id.includes('/category-')).map((item,i)=>({
  ...item,variant:'category',description:descriptions[i],
  meta:tags.filter(t=>t.group===item.group).length+' tags'
}))
const titles=['Violet crossing','Golden hour','Night signal','Quiet horizon','Afterimage','Neon divide',
  'Last light','Fractured sky','Nocturne','Arc of dawn','Cold current','Parallel lines','Silent city',
  'Transient','Blue hour','Midnight radio','Summer tide','Orbit','Sleeper','Static','Daybreak','Departure',
  'Wildflower','First snow','Sea of lights','Northbound','Rain check','Starfield','Out of phase',
  'Ember','Astral drift','Distant shore','Overpass','Falling sun','New moon','Far from home']
const names='Rin Akira Sara Mika Eren Yuki Hana Kaito Rei Natsuki Haru Aoi Yuna Shin Sora Kai Mei Nao Aki Suzu Jun Hina Riku Aya'.split(' ')
const scenes:Item[]=titles.map((title,index)=>({
  title,index,id:'scene-'+index,variant:'scene',duration:'0'+(2+index%4)+':'+String((24+17*index)%60).padStart(2,'0'),
  meta:(index%6?'1080p':'4K')+' · '+(index%4+1)+(index%4?' characters':' character')
}))
export const collections:Record<Kind,Item[]>={
  scene:scenes,tag:tags,category:categories,
  character:names.map((title,index)=>({id:'person-'+index,title,index,variant:'character',
    meta:(3+index*7%21)+' scenes · '+(2+index%4)+' appearances'})),
  unknown:names.map((_,index)=>({id:'unknown-'+index,title:'Unknown '+String(index+1).padStart(2,'0'),
    index:index+9,variant:'unknown',meta:titles[index]+' · 00:'+String(index+10)})),
  song:scenes.map((s,index)=>({...s,variant:'song',duration:undefined,id:'track-'+index,meta:names[index%names.length]+' · '+s.duration}))
}
export const flow=tags.filter(t=>t.group==='audiovisual/flow-progression')
