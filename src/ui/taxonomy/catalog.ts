import seed from '../../../catalog/tag-definitions.seed.json'

const icons=import.meta.glob<string>('../../../catalog/icons/**/*.svg',{eager:true,query:'?url',import:'default'})
export const catalog=seed.definitions.map(({key,displayName})=>({key,displayName}))
const images=new Map(catalog.map(({key})=>[key,icons['../../../catalog/icons/'+key]]))
export const paths=new Set(images.keys())
export function image(key:string|null|undefined) {
  return key?.startsWith('png:')?key:key?images.get(key):undefined
}
