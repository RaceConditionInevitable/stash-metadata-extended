import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Picture from './Picture.svelte'
import { cover } from '../shared/covers'

const meta = {
  title: 'Taxonomy/Picture',
  component: Picture,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: { fallback: { control: 'object' } },
  args: {
    src: '',
    alt: 'Glasses placeholder',
    fallback: { kind: 'tag', id: 'tag/glasses' },
  },
} satisfies Meta<typeof Picture>

export default meta
type Story = StoryObj<typeof meta>

export const Fallback: Story = {}

export const PlaceholderImage: Story = {
  args: { src: cover('tag', 'tag/glasses') },
}

export const CharacterFallback: Story = {
  args: { fallback: { kind: 'character', id: 'performer/ada' } },
}
