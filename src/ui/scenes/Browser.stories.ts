import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Browser from './Browser.svelte'

const meta = {
  title: 'Scenes/Browser',
  component: Browser,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { guided: false },
} satisfies Meta<typeof Browser>

export default meta
type Story = StoryObj<typeof meta>

export const Scenes: Story = {}

export const GuidedTagger: Story = {
  args: { guided: true },
}
