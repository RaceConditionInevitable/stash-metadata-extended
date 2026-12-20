import {afterEach,expect,test,vi} from 'vitest'
import {cleanup,fireEvent,render} from '@testing-library/svelte'
import {cover} from '../../src/ui/shared/covers'
import Picture from '../../src/ui/taxonomy/Picture.svelte'
import {screenshot} from '../../src/adapters/stash/scenes'

afterEach(()=>{cleanup();vi.unstubAllGlobals()})

test.each(['scene','tag','character'] as const)('%s art is deterministic, varied and never embeds input',kind=>{
  const examples=Array.from({length:20},(_,i)=>cover(kind,String(i)))
  expect(new Set(examples).size).toBeGreaterThan(15)
  expect(cover(kind,'5')).toBe(examples[5])
  for(const url of [...examples,cover(kind,'"/><script>unsafe</script>')]){
    const svg=decodeURIComponent(url.split(',')[1])
    expect(svg).not.toMatch(/script|unsafe|href|NaN|undefined/)
    const parsed=new DOMParser().parseFromString(svg,'image/svg+xml')
    expect(parsed.documentElement.localName).toBe('svg')
    expect(parsed.querySelector('parsererror')).toBeNull()
  }
})

test('native tag images displace generated art and failed loads restore it',async()=>{
  const fallback={kind:'tag' as const,id:'8'}
  const view=render(Picture,{fallback})
  const src=()=>view.container.querySelector('img')!.getAttribute('src')
  expect(src()).toBe(cover('tag','8'))
  await view.rerender({src:'/tag/8/image',fallback})
  expect(src()).toBe('/tag/8/image')
  await fireEvent.error(view.container.querySelector('img')!)
  expect(src()).toBe(cover('tag','8'))
  await view.rerender({src:'/tag/8/image?t=1',fallback})
  expect(src()).toBe('/tag/8/image?t=1')
})

test('a successful Stash placeholder response is not a screenshot',async()=>{
  const request=vi.fn().mockResolvedValueOnce(new Response('<svg/>',{headers:{'Content-Type':'image/svg+xml'}}))
    .mockResolvedValueOnce(new Response('jpeg',{headers:{'Content-Type':'image/jpeg'}}))
  vi.stubGlobal('fetch',request)
  const {signal}=new AbortController()
  expect(await screenshot('2','https://invalid.example/scene/2/screenshot',signal)).toBeUndefined()
  expect(request).not.toHaveBeenCalled()
  expect(await screenshot('2','/scene/2/screenshot',signal)).toBeUndefined()
  expect((await screenshot('2','/scene/2/screenshot',signal))?.type).toBe('image/jpeg')
  expect(request).toHaveBeenCalledWith(location.origin+'/scene/2/screenshot',
    {signal,credentials:'same-origin',redirect:'error'})
})
