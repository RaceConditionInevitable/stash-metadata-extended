import type { Meta, StoryObj } from '@storybook/svelte-vite'

import MediaGridHarness from '../../../.storybook/MediaGridHarness.svelte'

const meta = {
  title: 'Shared/MediaGrid',
  component: MediaGridHarness,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    variant: {
      control: { type: 'select' },
      options: ['scene', 'character', 'unknown', 'tag', 'category', 'song', 'media', 'entity'],
    },
    size: { control: { type: 'range', min: 100, max: 460, step: 10 } },
    list: { control: 'boolean' },
    count: { control: { type: 'range', min: 1, max: 18, step: 1 } },
    state: {
      control: { type: 'select' },
      options: ['normal', 'selected', 'missing', 'failed', 'long'],
    },
  },
  args: {
    variant: 'scene',
    size: 260,
    list: false,
    count: 6,
    state: 'normal',
  },
} satisfies Meta<typeof MediaGridHarness>

export default meta
type Story = StoryObj<typeof meta>

export const Grid: Story = {
  args: { variant: 'scene', size: 260 },
}

export const SmallGrid: Story = {
  args: { variant: 'character', size: 170, count: 8 },
}

export const List: Story = {
  args: { variant: 'scene', size: 260, list: true, count: 4 },
}

export const SquareGrid: Story = {
  args: { variant: 'tag', size: 170, count: 8 },
}

export const SongGrid: Story = {
  args: { variant: 'song', size: 180, count: 6 },
}

export const SelectedCards: Story = {
  args: { variant: 'scene', size: 220, state: 'selected' },
}

export const MixedArtworkStates: Story = {
  args: { variant: 'tag', size: 170, state: 'missing' },
}

export const FailedArtworkFeedback: Story = {
  args: { variant: 'scene', size: 220, state: 'failed' },
}

export const LongTitles: Story = {
  args: { variant: 'character', size: 240, state: 'long', count: 6 },
}
