import type { Meta, StoryObj } from '@storybook/svelte-vite'

import GlobalGallery from './GlobalGallery.svelte'

const meta = {
  title: 'Characters/GlobalGallery',
  component: GlobalGallery,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: {},
} satisfies Meta<typeof GlobalGallery>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
