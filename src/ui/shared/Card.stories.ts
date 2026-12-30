import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { waitFor } from 'storybook/test'

import CardHarness from '../../../.storybook/CardHarness.svelte'

const noop = () => {}

const meta = {
  title: 'Shared/Card',
  component: CardHarness,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Shared media/entity card for scene, character, tag, category, song, media and entity collections. Supports static, link, button and separate select actions, plus list mode, selected/current state, badges, durations, descriptions and production Cover/Picture artwork with missing and failed fallbacks.',
      },
    },
  },
  argTypes: {
    artMode: {
      control: { type: 'select' },
      options: ['cover', 'picture', 'none'],
      description: 'Production artwork snippet used inside the reserved media well.',
    },
    variant: {
      control: { type: 'select' },
      options: ['scene', 'character', 'unknown', 'tag', 'category', 'song', 'media', 'entity'],
      description: 'Collection kind; controls the media aspect ratio.',
    },
    title: { control: 'text' },
    meta: { control: 'text' },
    href: { control: 'text' },
    image: { control: 'text' },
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
    artMode: 'cover',
    variant: 'scene',
    title: 'Night Signal',
    meta: 'Metadata Band · 2 recordings',
    open: noop,
    select: noop,
  },
} satisfies Meta<typeof CardHarness>

export default meta
type Story = StoryObj<typeof meta>

export const SceneCard: Story = {
  args: {
    variant: 'scene',
    title: 'Night Signal',
    meta: 'Metadata Band · 2 recordings',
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
    artMode: 'picture',
    badge: 'Identified',
    description: 'Portrait-oriented character card with a secondary status badge.',
  },
}

export const UnknownCharacterCard: Story = {
  args: {
    variant: 'unknown',
    title: 'Unknown 1',
    meta: 'Sample solo · 1 appearance',
    artMode: 'picture',
    badge: 'Unidentified',
    description: 'Unknown character card using the portrait ratio.',
  },
}

export const TagCard: Story = {
  args: {
    variant: 'tag',
    title: 'Glasses',
    meta: 'Clothing / Accessories',
    artMode: 'picture',
    badge: 'Catalog',
    description: 'Square tag card with a generated placeholder illustration.',
  },
}

export const CategoryCard: Story = {
  args: {
    variant: 'category',
    title: 'Clothing',
    meta: 'Branch category',
    artMode: 'picture',
    description: 'Square category card with title, metadata and description.',
  },
}

export const SongCard: Story = {
  args: {
    variant: 'song',
    title: 'Night Signal',
    meta: 'Metadata Band · 2 recordings',
    artMode: 'picture',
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
    artMode: 'picture',
    description: 'Generic entity card using the portrait ratio.',
  },
}

export const ListRow: Story = {
  args: {
    variant: 'scene',
    title: 'Night Signal',
    meta: 'Metadata Band · 2 recordings',
    duration: '0:42',
    description: 'List mode uses a compact 64px thumbnail row.',
    list: true,
    selected: true,
    current: true,
  },
}

export const PortraitListRow: Story = {
  args: {
    variant: 'character',
    title: 'SMX Ada',
    meta: 'Identified · 2 appearances',
    artMode: 'picture',
    list: true,
    description: 'Portrait list rows keep the 2:3 ratio inside the 64px media well.',
  },
}

export const LinkOnly: Story = {
  args: {
    variant: 'scene',
    title: 'Archived Work',
    meta: 'Archive Artist · 1 recording',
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
    artMode: 'picture',
    open: undefined,
    select: undefined,
    description: 'Static card rendered as non-interactive content.',
  },
}

export const MissingArtwork: Story = {
  args: {
    variant: 'scene',
    title: 'Missing artwork',
    meta: 'No stored image · generated fallback unavailable',
    artMode: 'none',
    description: 'Missing artwork keeps the reserved 16:9 well and visible fallback text.',
  },
}

export const FailedArtwork: Story = {
  args: {
    variant: 'scene',
    title: 'Failed artwork',
    meta: 'Image request failed · production Cover fallback',
    image: '/__missing__/card-artwork.png',
    description: 'A failed image request falls back to the production generated cover.',
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      if (!canvasElement.querySelector('[data-cover="scene"]')) throw new Error('Fallback cover not rendered yet')
    })
  },
}

export const LongTitle: Story = {
  parameters: { layout: 'padded' },
  args: {
    variant: 'scene',
    title: 'A deliberately long scene title that must truncate without moving or overflowing its neighbours',
    meta: '2026-12-27 · 1080p · Metadata Band · Extended performer, character and soundtrack metadata',
    actionLabel: 'Open a deliberately long scene title that must truncate without moving or overflowing its neighbours',
    description: 'Long names and metadata remain contained in both grid and list layouts without page overflow.',
  },
}
