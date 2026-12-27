import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Field from './Field.svelte'

const meta = {
  title: 'Shared/Field',
  component: Field,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: {
    label: { control: 'text' },
    value: { control: 'text' },
    error: { control: 'text' },
    hint: { control: 'text' },
    disabled: { control: 'boolean' },
    required: { control: 'boolean' },
    input: { control: false },
  },
  args: {
    label: 'Scene title',
    value: 'Night Signal',
    hint: 'Shown in the scene grid, queue and detail view.',
  },
} satisfies Meta<typeof Field>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Error: Story = {
  args: {
    label: 'Rating',
    value: '120',
    error: 'Enter a whole number from 1 to 100, or leave it blank.',
  },
}

export const RequiredDisabled: Story = {
  args: {
    label: 'Scene code',
    value: '',
    required: true,
    disabled: true,
    hint: 'Read-only identifier from the source library.',
  },
}

export const WithoutHint: Story = {
  args: { label: 'Director', value: 'Example Director' },
}
