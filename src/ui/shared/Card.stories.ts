import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'

import Card from './Card.svelte'
import { cover, type CoverKind } from './covers'

const noop = () => {}

type CardVariant = 'scene' | 'character' | 'unknown' | 'tag' | 'category' | 'song' | 'media' | 'entity'

const coverKinds: Record<CardVariant, CoverKind> = {
  scene: 'scene',
  media: 'scene',
  character: 'character',
  unknown: 'character',
  entity: 'character',
  tag: 'tag',
  category: 'tag',
  song: 'tag',
}

function placeholder(variant: CardVariant, id: string) {
  return createRawSnippet(() => ({
    render: () => `<img src="${cover(coverKinds[variant], id)}" alt="" />`,
  }))
}

const meta = {
  title: 'Shared/Card',
  component: Card,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Shared media/entity card for scene, character, tag, category, song, media and entity collections. Supports static, link, button and separate select actions, plus list mode, selected/current state, badges, durations, descriptions and generated placeholder cover art.',
      },
    },
  },
  argTypes: {
    variant: {
      control: { type: 'select' },
      options: ['scene', 'character', 'unknown', 'tag', 'category', 'song', 'media', 'entity'],
      description: 'Collection kind; controls the media aspect ratio.',
    },
    title: { control: 'text' },
    meta: { control: 'text' },
    href: { control: 'text' },
    image: { control: 'text' },
    art: { control: false },
    open: { control: false },
    select: { control: false },
    selected: { control: 'boolean' },
    current: { control: 'boolean' },
    list: { control: 'boolean' },
    duration: { control: 'text' },
    description: { control: 'text' },
    badge: { control: 'text' },
    actionLabel: { control: 'text' },
  },
  args: {
    variant: 'scene',
    title: 'Night Signal',
    meta: 'Metadata Band · 2 recordings',
    art: placeholder('scene', 'scene-night-signal'),
    open: noop,
    select: noop,
  },
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

export const SceneCard: Story = {
  args: {
    variant: 'scene',
    title: 'Night Signal',
    meta: 'Metadata Band · 2 recordings',
    art: placeholder('scene', 'scene-night-signal'),
    duration: '0:42',
    badge: 'Current',
    description: 'Scene card with duration, badge, description and separate open and select actions.',
    actionLabel: 'Open Night Signal',
    selected: true,
  },
}

export const CharacterCard: Story = {
  args: {
    variant: 'character',
    title: 'SMX Ada',
    meta: 'Identified · 2 appearances',
    art: placeholder('character', 'performer/ada'),
    badge: 'Identified',
    description: 'Portrait-oriented character card with a secondary status badge.',
  },
}

export const UnknownCharacterCard: Story = {
  args: {
    variant: 'unknown',
    title: 'Unknown 1',
    meta: 'Sample solo · 1 appearance',
    art: placeholder('unknown', 'scene-solo/unknown-1'),
    badge: 'Unidentified',
    description: 'Unknown character card using the portrait ratio.',
  },
}

export const TagCard: Story = {
  args: {
    variant: 'tag',
    title: 'Glasses',
    meta: 'Clothing / Accessories',
    art: placeholder('tag', 'tag/glasses'),
    badge: 'Catalog',
    description: 'Square tag card with a generated placeholder illustration.',
  },
}

export const CategoryCard: Story = {
  args: {
    variant: 'category',
    title: 'Clothing',
    meta: 'Branch category',
    art: placeholder('category', 'category/clothing'),
    description: 'Square category card with title, metadata and description.',
  },
}

export const SongCard: Story = {
  args: {
    variant: 'song',
    title: 'Night Signal',
    meta: 'Metadata Band · 2 recordings',
    art: placeholder('song', 'song/work-a'),
    href: '#songs/work-a',
    selected: true,
    description: 'Linked song card with a separate pressed selection control.',
  },
}

export const MediaCard: Story = {
  args: {
    variant: 'media',
    title: 'solo.mp4',
    meta: '320 × 180 · 3.0 s',
    art: placeholder('media', 'media/solo'),
    duration: '0:03',
    badge: 'Scene',
    description: '16:9 media card with duration overlay and badge.',
  },
}

export const EntityCard: Story = {
  args: {
    variant: 'entity',
    title: 'Planning work',
    meta: '2 recordings',
    art: placeholder('entity', 'entity/planning-work'),
    description: 'Generic entity card using the portrait ratio.',
  },
}

export const ListRow: Story = {
  args: {
    variant: 'scene',
    title: 'Night Signal',
    meta: 'Metadata Band · 2 recordings',
    art: placeholder('scene', 'scene-night-signal'),
    duration: '0:42',
    description: 'List mode uses a compact 64px thumbnail row.',
    list: true,
    selected: true,
    current: true,
  },
}

export const LinkOnly: Story = {
  args: {
    variant: 'scene',
    title: 'Archived Work',
    meta: 'Archive Artist · 1 recording',
    art: placeholder('scene', 'scene-work-c'),
    href: '#songs/work-c',
    open: undefined,
    select: undefined,
    description: 'Link-only card without a separate selection action.',
  },
}

export const StaticCard: Story = {
  args: {
    variant: 'tag',
    title: 'Draft',
    meta: 'No actions',
    art: placeholder('tag', 'tag/draft'),
    open: undefined,
    select: undefined,
    description: 'Static card rendered as non-interactive content.',
  },
}
