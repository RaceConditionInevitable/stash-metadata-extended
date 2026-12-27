import type { Meta, StoryObj } from '@storybook/svelte-vite'

import SceneTags from './SceneTags.svelte'
import { sampleSceneDoc } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/SceneTags',
  component: SceneTags,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { tags: { control: false }, doc: { control: false }, load: { control: false } },
  args: {
    tags: [{ id: '1', name: 'SMX Action' }],
    doc: sampleSceneDoc(),
    edits: { add: [], remove: [] },
    load: async () => [
      { id: '2', name: 'SMX Legacy', stamp: '2026-12-27T00:00:00Z', revision: 1 },
      { id: '3', name: 'SMX Ambient', stamp: '2026-12-27T00:00:00Z', revision: 1 },
    ],
  },
} satisfies Meta<typeof SceneTags>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const NoTags: Story = {
  args: { tags: [] },
}
