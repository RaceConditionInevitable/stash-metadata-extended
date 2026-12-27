import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Preview from './Preview.svelte'

const meta = {
  title: 'Dev/Preview',
  component: Preview,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { example: 'Scenes', hash: '#dev/components', root: '#dev/components' },
} satisfies Meta<typeof Preview>

export default meta
type Story = StoryObj<typeof meta>

export const Scenes: Story = {}

export const Components: Story = {
  args: { example: 'Components' },
}

export const SceneDetail: Story = {
  args: { example: 'Scene detail' },
}

export const GuidedTagger: Story = {
  args: { example: 'Guided Tagger' },
}
