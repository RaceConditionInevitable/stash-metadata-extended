import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Library from './Library.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Songs/Library',
  component: Library,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { hash: '#songs', guard: noop },
} satisfies Meta<typeof Library>

export default meta
type Story = StoryObj<typeof meta>

export const Collection: Story = {}

export const Unidentified: Story = {
  args: { hash: '#unknown-songs' },
}

export const SongDetail: Story = {
  args: { hash: '#songs/work-a' },
}
