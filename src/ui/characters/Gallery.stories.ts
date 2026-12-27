import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Gallery from './Gallery.svelte'

const meta = {
  title: 'Characters/Gallery',
  component: Gallery,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { unknown: false },
} satisfies Meta<typeof Gallery>

export default meta
type Story = StoryObj<typeof meta>

export const Occurrences: Story = {}

export const UnknownCharacters: Story = {
  args: { unknown: true },
}
