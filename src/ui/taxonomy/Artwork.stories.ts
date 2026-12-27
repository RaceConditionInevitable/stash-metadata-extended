import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Artwork from './Artwork.svelte'
import { cover } from '../shared/covers'

const meta = {
  title: 'Taxonomy/Artwork',
  component: Artwork,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  args: { value: null, tag: false, working: false },
} satisfies Meta<typeof Artwork>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}

export const WithPlaceholderArtwork: Story = {
  args: { native: cover('tag', 'tag/glasses') },
}

export const TagArtwork: Story = {
  args: { tag: true, value: 'music/style/house', native: cover('tag', 'tag/house') },
}
