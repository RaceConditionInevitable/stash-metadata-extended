import type { Meta, StoryObj } from '@storybook/svelte-vite'

import FilterChoices from './FilterChoices.svelte'

const meta = {
  title: 'Scenes/FilterChoices',
  component: FilterChoices,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  args: { kind: 'performers', selected: [] },
} satisfies Meta<typeof FilterChoices>

export default meta
type Story = StoryObj<typeof meta>

export const Performers: Story = {}

export const Tags: Story = {
  args: { kind: 'tags' },
}
