import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, within } from 'storybook/test'

import TagUsage from './TagUsage.svelte'
import { sampleSnapshot, sampleTag } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Taxonomy/TagUsage',
  component: TagUsage,
  tags: ['autodocs'],
  parameters: { layout: 'padded', smxMock: { scenario: 'default' } },
  argTypes: { tag: { control: false } },
  args: {
    tag: sampleTag(),
    instance: sampleSnapshot().registry.instanceId!,
  },
} satisfies Meta<typeof TagUsage>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText(/Scanned 6 of 6 scenes/)).toBeTruthy()
    expect(await canvas.findByText('Night Signal')).toBeTruthy()
  },
}
