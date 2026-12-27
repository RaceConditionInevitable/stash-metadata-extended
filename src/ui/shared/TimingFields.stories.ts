import type { Meta, StoryObj } from '@storybook/svelte-vite'

import TimingFields from './TimingFields.svelte'

const meta = {
  title: 'Shared/TimingFields',
  component: TimingFields,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    item: { control: false },
    duration: { control: 'number' },
    position: { control: 'number' },
    caption: { control: 'text' },
    addLabel: { control: 'text' },
    removeLabel: { control: 'text' },
    intervalPolicy: {
      control: { type: 'select' },
      options: ['optional', 'required', 'forbidden'],
    },
    selectedRange: { control: 'number' },
  },
  args: {
    item: { timing: 'unknown', intervals: [] },
    duration: 6,
    position: 1.5,
    caption: 'Timing',
    addLabel: 'Add interval',
    removeLabel: 'Remove interval',
    intervalPolicy: 'optional',
  },
} satisfies Meta<typeof TimingFields>

export default meta
type Story = StoryObj<typeof meta>

export const Unknown: Story = {}

export const Ranges: Story = {
  args: {
    item: {
      timing: 'ranges',
      intervals: [
        { start: 0.5, end: 1.5 },
        { start: 2.2, end: 3.4 },
      ],
    },
    selectedRange: 1,
  },
}

export const WholeFile: Story = {
  args: {
    item: { timing: 'whole-file', intervals: [] },
  },
}

export const RequiredPolicy: Story = {
  args: {
    item: { timing: 'ranges', intervals: [{ start: 0.25, end: 2.75 }] },
    intervalPolicy: 'required',
    caption: 'Usage timing',
    addLabel: 'Add range',
    removeLabel: 'Remove range',
  },
}

export const ForbiddenPolicy: Story = {
  args: {
    item: { timing: 'whole-file', intervals: [] },
    intervalPolicy: 'forbidden',
    caption: 'Assignment timing',
  },
}
