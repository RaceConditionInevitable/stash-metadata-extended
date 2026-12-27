import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Portrait from './Portrait.svelte'
import { noop, sampleIdentifiedEntry, sampleUnknownEntry } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Characters/Portrait',
  component: Portrait,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: { entry: { control: false }, open: { control: false }, select: { control: false } },
  args: {
    entry: sampleUnknownEntry(),
    open: noop,
    select: noop,
  },
} satisfies Meta<typeof Portrait>

export default meta
type Story = StoryObj<typeof meta>

export const Unknown: Story = {}

export const IdentifiedAppearance: Story = {
  args: {
    entry: sampleIdentifiedEntry(),
    caption: 'Identified · 2 reviewed',
    selected: true,
  },
}

export const ListMode: Story = {
  args: {
    entry: sampleIdentifiedEntry(),
    list: true,
    badge: 'Identified',
  },
}
