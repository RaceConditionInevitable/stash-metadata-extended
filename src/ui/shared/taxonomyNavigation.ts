import {links, type Category} from '../../core/taxonomy'

export function categoryOrder(a:Category,b:Category) {
  return a.order-b.order || a.label.localeCompare(b.label) || a.id.localeCompare(b.id)
}

export function categoryChildren(categories:Category[], parent?:string) {
  return categories.filter(c=>parent ? links(c).includes(parent) : !c.primary).sort(categoryOrder)
}

export function primaryPath(categories:Category[], id:string) {
  const path:Category[]=[]
  const seen=new Set<string>()
  const byId=new Map(categories.map(c=>[c.id,c]))
  for(let row=byId.get(id);row&&!seen.has(row.id);row=row.primary?byId.get(row.primary):undefined) {
    seen.add(row.id)
    path.unshift(row)
  }
  return path
}

/** Keep an actual secondary route while all its edges are still present. */
export function categoryPath(categories:Category[], id:string, preferred:readonly string[] = []) {
  const byId=new Map(categories.map(c=>[c.id,c]))
  const path=preferred.map(key=>byId.get(key))
  if(preferred.at(-1)===id && path.every((row,i)=>row && (i===0?!row.primary:links(row).includes(preferred[i-1])))) {
    return path as Category[]
  }
  return primaryPath(categories,id)
}
