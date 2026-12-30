import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, within } from 'storybook/test'

import Notice from './Notice.svelte'

const meta = {
  title: 'Shared/Notice',
  component: Notice,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    kind: {
      control: { type: 'select' },
      options: [
        'loading',
        'empty',
        'missing',
        'permission',
        'error',
        'partial',
        'success',
        'unsaved',
        'conflict',
      ],
    },
    message: { control: 'text' },
    retry: { control: false },
    dismiss: { control: false },
  },
  args: { kind: 'loading', message: 'Loading scenes…' },
} satisfies Meta<typeof Notice>

export default meta
type Story = StoryObj<typeof meta>

export const Loading: Story = {
  play: async ({ canvasElement }) => {
    expect(within(canvasElement).getByRole('status').textContent).toBe('Loading scenes…')
  },
}

export const Empty: Story = {
  args: { kind: 'empty', message: 'No scenes match the current filters.' },
}

export const Missing: Story = {
  args: { kind: 'missing', message: 'Character or appearance not found in this scene.' },
}

export const Permission: Story = {
  args: {
    kind: 'permission',
    message: 'Permission denied. Sign in through Classic Stash.',
    retry: () => {},
  },
}

export const Error: Story = {
  args: {
    kind: 'error',
    message: 'Scene save could not be verified. Review before retrying.',
    retry: () => {},
    dismiss: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByRole('alert').textContent).toBe('Scene save could not be verified. Review before retrying.')
    expect(canvas.getByRole('button', { name: 'Retry' })).toBeTruthy()
    expect(canvas.getByRole('button', { name: 'Dismiss' })).toBeTruthy()
  },
}

export const Partial: Story = {
  args: {
    kind: 'partial',
    message: 'Linked scene evidence is incomplete for 1 scene.',
    retry: () => {},
  },
}

export const Success: Story = {
  args: {
    kind: 'success',
    message: 'Scene saved and verified.',
    dismiss: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByRole('status').textContent).toBe('Scene saved and verified.')
    expect(canvas.getByRole('button', { name: 'Dismiss' })).toBeTruthy()
  },
}

export const Unsaved: Story = {
  args: { kind: 'unsaved', message: 'Unsaved draft' },
}

export const Conflict: Story = {
  args: {
    kind: 'conflict',
    message: 'Preferences changed elsewhere. Reload the saved values and review.',
    dismiss: () => {},
  },
}
