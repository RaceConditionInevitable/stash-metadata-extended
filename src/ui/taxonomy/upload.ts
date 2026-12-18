import {digest,png,type Upload} from '../../adapters/stash/artwork'

// Decode only static SVG geometry in image mode. Never mount imported markup.
async function staticSvg(file:File) {
  const invalid=Error('Choose a simple static SVG without scripts, styles or external references.')
  if(file.size>1024*1024) throw invalid
  const text=await file.text()
  if(/<!DOCTYPE|<!ENTITY|<\?(?!xml\s)/i.test(text)) throw invalid
  const doc=new DOMParser().parseFromString(text,'image/svg+xml')
  const root=doc.documentElement
  if(root.localName!=='svg' || doc.querySelector('parsererror')) throw invalid
  const elements=new Set('svg g path circle ellipse line polyline polygon rect title desc'.split(' '))
  const attributes=new Set(('xmlns viewBox width height x y x1 y1 x2 y2 r rx ry cx cy d points transform '+
    'fill fill-rule fill-opacity stroke stroke-width stroke-linecap stroke-linejoin stroke-opacity opacity '+
    'stroke-dasharray stroke-dashoffset stroke-miterlimit preserveAspectRatio id version').split(' '))
  for(const node of doc.querySelectorAll('*')) {
    if(node.namespaceURI!=='http://www.w3.org/2000/svg' || !elements.has(node.localName)) throw invalid
    for(const attr of node.attributes) {
      if(!attributes.has(attr.name) || /url|[\\()]/i.test(attr.value) && attr.name!=='transform') throw invalid
    }
  }
  const svg=new XMLSerializer().serializeToString(root)
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
}

export async function decodeFile(file:File) {
  if(!file.size || file.size>10*1024*1024) throw Error('Choose an image up to 10 MB.')
  if(file.type==='image/svg+xml' || (!file.type && /\.svg$/i.test(file.name))) {
    const img=new Image()
    img.src=await staticSvg(file)
    await img.decode()
    return img
  }
  const header=Array.from(new Uint8Array(await file.slice(0,12).arrayBuffer()),n=>n.toString(16).padStart(2,'0')).join('')
  const kind=header.startsWith('89504e470d0a1a0a')?'png':header.startsWith('ffd8ff')?'jpeg':
    /^52494646.{8}57454250/.test(header)?'webp':/^47494638(37|39)61/.test(header)?'gif':''
  if(!kind || (file.type && file.type!=='image/'+kind)) throw Error('Choose a PNG, JPEG, WebP, GIF or static SVG image.')
  return createImageBitmap(file)
}

export async function normalize(source:ImageBitmap|HTMLImageElement):Promise<Upload> {
  try {
    const w=source.width,h=source.height
    if(!w || !h || w*h>32000000) throw Error('Choose an image up to 32 megapixels.')
    const canvas=document.createElement('canvas')
    let scale=Math.min('close' in source?1:4,1024/Math.max(w,h))
    let data=''
    do {
      canvas.width=Math.max(1,Math.round(w*scale))
      canvas.height=Math.max(1,Math.round(h*scale))
      canvas.getContext('2d')!.drawImage(source,0,0,canvas.width,canvas.height)
      data=canvas.toDataURL('image/png').slice(png.length)
      scale*=0.75
    } while(data.length>1500000)
    const key=await digest(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)
    return {key,data}
  } finally { if('close' in source) source.close() }
}
