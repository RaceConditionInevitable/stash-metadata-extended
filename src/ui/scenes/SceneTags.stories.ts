import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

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

export const SelectionInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Scene tags' })
    await userEvent.click(input)
    await userEvent.type(input, 'Legacy')
    const option = await canvas.findByRole('option', { name: /SMX Legacy/ })
    await userEvent.click(option)
    expect(input.getAttribute('aria-expanded')).toBe('false')
  },
}

export const NoTags: Story = {
  args: { tags: [] },
}
