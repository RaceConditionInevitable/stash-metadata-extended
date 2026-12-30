<script lang="ts">
  import Card from '../src/ui/shared/Card.svelte'
  import Cover from '../src/ui/shared/Cover.svelte'
  import Picture from '../src/ui/taxonomy/Picture.svelte'
  import type { Kind } from '../src/ui/shared/media'
  import type { CoverKind } from '../src/ui/shared/covers'

  let {
    artMode = 'cover' as 'cover' | 'picture' | 'none',
    variant = 'scene' as 'media' | 'entity' | Kind,
    title = 'Night Signal',
    meta = '',
    href,
    image,
    open,
    select,
    selected = false,
    current = false,
    list = false,
    duration,
    description,
    badge,
    actionLabel,
  }: {
    artMode?: 'cover' | 'picture' | 'none'
    variant?: 'media' | 'entity' | Kind
    title?: string
    meta?: string
    href?: string
    image?: string
    open?: (event: MouseEvent) => void
    select?: () => void
    selected?: boolean
    current?: boolean
    list?: boolean
    duration?: string
    description?: string
    badge?: string
    actionLabel?: string
  } = $props()

  const coverKind = $derived<CoverKind>(
    variant === 'scene' || variant === 'media' ? 'scene'
      : variant === 'character' || variant === 'unknown' || variant === 'entity' ? 'character'
        : 'tag',
  )
  const pictureKind = $derived<CoverKind>(
    variant === 'character' || variant === 'unknown' || variant === 'entity' ? 'character' : 'tag',
  )
  const card = $derived({ variant, title, meta, href, image, open, select, selected, current, list, duration, description, badge, actionLabel })
  const artId = $derived(`${variant}/${title}`)
</script>

{#if artMode === 'none'}
  <Card {...card} />
{:else}
  <Card {...card}>
    {#snippet art()}
      {#if artMode === 'picture'}
        <Picture fallback={{ kind: pictureKind, id: artId }} />
      {:else}
        <Cover kind={coverKind} id={artId} />
      {/if}
    {/snippet}
  </Card>
{/if}
