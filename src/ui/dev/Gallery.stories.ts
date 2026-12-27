import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Gallery from './Gallery.svelte'

const meta = {
  title: 'Dev/Gallery',
  component: Gallery,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { hash: '#dev/components', root: '#dev/components' },
} satisfies Meta<typeof Gallery>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Detail: Story = {
  args: { hash: '#dev/components/m%2F01' },
}

export const Missing: Story = {
  args: { hash: '#dev/components/unknown' },
}
