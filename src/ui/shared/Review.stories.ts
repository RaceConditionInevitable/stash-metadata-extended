import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Review from './Review.svelte'

const meta = {
  title: 'Shared/Review',
  component: Review,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    changes: { control: 'object' },
  },
  args: {
    changes: [
      { label: 'Title', before: 'Night Signal', after: 'Night Signal (Remastered)' },
      { label: 'Scene tags', before: 'SMX Action', after: 'SMX Action, SMX Legacy' },
    ],
  },
} satisfies Meta<typeof Review>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithConflict: Story = {
  args: {
    changes: [
      { label: 'Title', before: 'Night Signal', after: 'Edited title', conflict: true },
      { label: 'Rating', before: '80', after: '90' },
      { label: 'URLs', before: 'None', after: 'https://example.invalid/scene' },
    ],
  },
}

export const NoChanges: Story = {
  args: { changes: [] },
}
