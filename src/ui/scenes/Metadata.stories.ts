import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Metadata from './Metadata.svelte'
import { sampleSceneDetail } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Metadata',
  component: Metadata,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { row: { control: false } },
  args: { row: sampleSceneDetail(), sceneOnly: false },
} satisfies Meta<typeof Metadata>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const SceneOnly: Story = {
  args: { sceneOnly: true },
}
