import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Scenes from './Scenes.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Scenes',
  component: Scenes,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { hash: '#scenes', guard: noop },
} satisfies Meta<typeof Scenes>

export default meta
type Story = StoryObj<typeof meta>

export const Library: Story = {}

export const GuidedTagger: Story = {
  args: { hash: '#guided-tagger' },
}

export const SceneDetail: Story = {
  args: { hash: '#scenes/1' },
}
