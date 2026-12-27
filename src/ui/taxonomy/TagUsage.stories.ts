import type { Meta, StoryObj } from '@storybook/svelte-vite'

import TagUsage from './TagUsage.svelte'
import { sampleSnapshot, sampleTag } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Taxonomy/TagUsage',
  component: TagUsage,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { tag: { control: false } },
  args: {
    tag: sampleTag(),
    instance: sampleSnapshot().registry.instanceId!,
  },
} satisfies Meta<typeof TagUsage>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
