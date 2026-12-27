import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Collection from './Collection.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Dev/Collection',
  component: Collection,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { kind: 'scene', label: 'Scenes', detail: noop, shown: true },
} satisfies Meta<typeof Collection>

export default meta
type Story = StoryObj<typeof meta>

export const Scenes: Story = {}

export const Categories: Story = {
  args: { kind: 'category', label: 'Categories' },
}

export const Songs: Story = {
  args: { kind: 'song', label: 'Songs' },
}
