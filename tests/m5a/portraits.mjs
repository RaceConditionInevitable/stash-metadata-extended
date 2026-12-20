// Lab only. Rasterize the supplied fictional portraits as images, never inline markup.
import {chromium} from '@playwright/test'
import {readFileSync} from 'node:fs'

const browser=await chromium.launch({
  channel:process.platform==='win32'?'msedge':undefined,
  args:['--disable-background-networking','--no-proxy-server']
})
try {
  const page=await browser.newPage()
  await page.route('**/*',route=>route.abort())
  const portraits=[]
  for(let i=0;i<14;i++){
    const svg=readFileSync('docs/ui-reference/assets/char-'+String(i).padStart(2,'0')+'.svg')
    portraits.push(await page.evaluate(async data=>{
      const image=new Image()
      image.src='data:image/svg+xml;base64,'+data
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=240
      canvas.height=360
      canvas.getContext('2d').drawImage(image,0,0,240,360)
      return canvas.toDataURL().split(',')[1]
    },svg.toString('base64')))
  }
  process.stdout.write(JSON.stringify(portraits))
} finally {await browser.close()}
