import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Choices from './Choices.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Choices',
  component: Choices,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { pick: { control: false } },
  args: { kind: 'performers', selected: [], pick: noop, present: [] },
} satisfies Meta<typeof Choices>

export default meta
type Story = StoryObj<typeof meta>

export const Performers: Story = {}

export const Tags: Story = {
  args: { kind: 'tags' },
}
