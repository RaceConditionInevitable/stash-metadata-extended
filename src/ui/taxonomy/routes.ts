export const categories='#categories'
export const all='#all-tags'
export const manage=categories+'/manage'
export const mappings=all+'/catalog'
export const addTag=all+'/add'
export const editCategory=(id:string)=>categories+'/edit/'+encodeURIComponent(id)
export const unclassified=all+'/uncategorized'
export const category=(id:string)=>categories+'/view/'+encodeURIComponent(id)
export const view=(id:string)=>all+'/view/'+encodeURIComponent(id)
export const edit=(id:string)=>all+'/edit/'+encodeURIComponent(id)
export function withOrigin(target:string,origin:string) {
  return target+'?from='+encodeURIComponent(origin)
}
export function split(hash:string) {
  const [route,query]=hash.split('?')
  const from=new URLSearchParams(query).get('from')
  const origin=from && (from===all || from===unclassified || from===categories ||
    /^#categories\/view\/[^/?]+$/.test(from))?from:all
  return {route,origin}
}
