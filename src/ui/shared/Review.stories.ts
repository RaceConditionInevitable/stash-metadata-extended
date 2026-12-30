import type { Meta, StoryObj } from '@storybook/svelte-vite'

import ReviewHarness from '../../../.storybook/ReviewHarness.svelte'

const meta = {
  title: 'Shared/Review',
  component: ReviewHarness,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    changes: { control: 'object' },
    noticeKind: {
      control: { type: 'select' },
      options: [undefined, 'error', 'conflict', 'partial', 'unsaved', 'missing', 'permission'],
    },
    noticeMessage: { control: 'text' },
    blocked: { control: 'boolean' },
  },
  args: {
    changes: [
      { label: 'Title', before: 'Night Signal', after: 'Night Signal (Remastered)' },
      { label: 'Scene tags', before: 'SMX Action', after: 'SMX Action, SMX Legacy' },
    ],
    blocked: false,
  },
} satisfies Meta<typeof ReviewHarness>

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

export const BlockedConflict: Story = {
  args: {
    changes: [
      { label: 'Native tags', before: 'SMX Action, External tag', after: 'SMX Action', conflict: true },
      { label: 'Characters', before: 'Unknown 1', after: 'SMX Ada' },
    ],
    noticeKind: 'conflict',
    noticeMessage: 'A native tag was removed externally. Review ownership before saving.',
    blocked: true,
  },
}

export const PartialReview: Story = {
  args: {
    changes: [
      { label: 'Soundtrack usage', before: 'Unidentified · 0–12 s', after: 'Night Signal · 0–12 s' },
      { label: 'Scene tags', before: 'SMX Action', after: 'SMX Action' },
    ],
    noticeKind: 'partial',
    noticeMessage: 'One linked scene reference could not be verified. Review the affected record before saving.',
    blocked: true,
  },
}

export const NoChanges: Story = {
  args: { changes: [] },
}
