<script lang="ts">
  import MediaGrid from '../src/ui/shared/MediaGrid.svelte'
  import Card from '../src/ui/shared/Card.svelte'
  import Picture from '../src/ui/taxonomy/Picture.svelte'
  import Portrait from '../src/ui/characters/Portrait.svelte'
  import { poster } from '../src/ui/scenes/poster'
  import { noop, sampleIdentifiedEntry, sampleUnknownEntry } from './storyFixtures'
  import type { Kind } from '../src/ui/shared/media'

  let {
    variant = 'scene' as 'scene' | 'character' | 'unknown' | 'tag' | 'category' | 'song' | 'media' | 'entity',
    size = 310,
    list = false,
    count = 6,
    state = 'normal' as 'normal' | 'selected' | 'missing' | 'failed' | 'long',
  }: {
    variant?: 'scene' | 'character' | 'unknown' | 'tag' | 'category' | 'song' | 'media' | 'entity'
    size?: number
    list?: boolean
    count?: number
    state?: 'normal' | 'selected' | 'missing' | 'failed' | 'long'
  } = $props()

  const names: Record<string, string[]> = {
    scene: ['Night Signal', 'Golden hour', 'Afterimage', 'Quiet horizon', 'Neon divide', 'Violet crossing'],
    media: ['Clip 01', 'Clip 02', 'Clip 03', 'Clip 04', 'Clip 05', 'Clip 06'],
    tag: ['Glasses', 'White Hair', 'School Uniform', 'Ribbon', 'Cape', 'Sunglasses'],
    category: ['Clothing', 'Accessories', 'Outfits', 'Music style', 'Flow', 'Mood'],
    song: ['Night Signal', 'Example Track', 'Second Work', 'Archive Only', 'Golden hour', 'Fading light'],
    entity: ['Rin', 'Akira', 'Sara', 'Unknown 1', 'Unknown 2', 'Passenger'],
  }

  function entryFor(index: number, unknown: boolean) {
    const long = state === 'long' && index === 0
    const label = long
      ? 'A deliberately long character appearance label that must wrap or truncate cleanly without overflow'
      : `${unknown ? 'Unknown' : 'Distinct'} ${index + 1}`
    const look = { id: `look-${index + 1}`, characterId: `char-${index + 1}`, label: long ? label : unknown ? 'Default' : `Appearance ${index + 1}`, timing: 'unknown' as const, intervals: [] }
    const scene = String(index + 1)
    const title = `${names.scene[index % names.scene.length]} ${index + 1}`
    if (unknown) {
      return {
        scene, title, look,
        character: { id: `char-${index + 1}`, label, identityStatus: 'unknown' as const, performerId: null },
        variants: [look],
        facts: 0,
      }
    }
    const base = structuredClone(sampleIdentifiedEntry())
    const person = { ...base.person!, id: String(index + 1), name: `Character ${index + 1}` }
    return {
      ...base, scene, title, look,
      character: { id: `char-${index + 1}`, label, identityStatus: 'identified' as const, performerId: String(index + 1) },
      variants: [look], person,
    }
  }

  function itemTitle(index: number) {
    if (state === 'long' && index === 0) return 'A deliberately long collection title that must truncate cleanly without moving neighbouring cards or rows'
    const pool = names[variant] ?? names.tag
    return `${pool[index % pool.length]}${index >= pool.length ? ' ' + (Math.floor(index / pool.length) + 1) : ''}`
  }

  function itemMeta(index: number) {
    if (variant === 'scene' || variant === 'media') return `2026-${String(1 + (index % 11)).padStart(2, '0')}-${String(1 + (index * 7) % 27).padStart(2, '0')} · 1080p`
    if (variant === 'character' || variant === 'unknown' || variant === 'entity') return `${index + 1} appearances · Scene #${index + 1} ${names.scene[index % names.scene.length]} · ${variant === 'unknown' ? 'Unknown' : 'Identified'}`
    if (variant === 'song') return `${index % 2 ? 'Fixture Ensemble' : 'Metadata Band'} · ${1 + (index % 3)} recordings`
    if (variant === 'category') return `${index % 2 ? 'Leaf' : 'Branch'} · ${2 + index} tags`
    return `Clothing / Accessories · ID ${100 + index}`
  }
</script>

{#if variant === 'character' || variant === 'unknown'}
  <MediaGrid {size} {list}>
    {#each Array.from({ length: count }) as _, index}
      <Portrait entry={entryFor(index, variant === 'unknown')} {list} open={noop} select={noop}
        selected={state === 'selected' && index === 0}/>
    {/each}
  </MediaGrid>
{:else}
  <MediaGrid {size} {list}>
    {#each Array.from({ length: count }) as _, index}
      {@const id = `${variant}-${index + 1}`}
      <Card {variant} {list} title={itemTitle(index)} meta={itemMeta(index)} open={noop} select={noop}
        selected={state === 'selected' && index === 0}
        image={state === 'failed' && index === 0 ? '/__missing__/collection-art.png' : undefined}>
        {#snippet art()}
          {#if state === 'missing' && index === 0}
            <span class="smx-media-fallback">No image</span>
          {:else if variant === 'scene' || variant === 'media'}
            <img alt="" use:poster={{ id, raw: null }} />
          {:else}
            <Picture fallback={{ kind: 'tag', id }} />
          {/if}
        {/snippet}
      </Card>
    {/each}
  </MediaGrid>
{/if}
