import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Saved from './Saved.svelte'
import { noop, sampleQuery } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Saved',
  component: Saved,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { query: { control: false }, onLoad: { control: false } },
  args: {},
} satisfies Meta<typeof Saved>

export default meta
type Story = StoryObj<typeof meta>

export const SavedFilters: Story = {}

export const SaveCurrentSearch: Story = {
  args: { query: sampleQuery() },
}

export const LoadSearch: Story = {
  args: { query: sampleQuery(), onLoad: noop },
}
