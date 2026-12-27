import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Media from './Media.svelte'

const meta = {
  title: 'Scenes/Media',
  component: Media,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  args: { sceneId: '1', screenshot: null },
} satisfies Meta<typeof Media>

export default meta
type Story = StoryObj<typeof meta>

export const MissingStream: Story = {}

export const UnavailableSource: Story = {
  args: { src: '/missing-stream.mp4' },
}
