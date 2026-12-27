import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Artwork from './Artwork.svelte'
import { collections } from './fixtures'

const meta = {
  title: 'Dev/Artwork',
  component: Artwork,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: { item: { control: false } },
  args: { item: collections.scene[0] },
} satisfies Meta<typeof Artwork>

export default meta
type Story = StoryObj<typeof meta>

export const Scene: Story = {}

export const Character: Story = {
  args: { item: collections.character[0] },
}

export const Tag: Story = {
  args: { item: collections.tag[0] },
}
