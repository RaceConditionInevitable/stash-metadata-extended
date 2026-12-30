import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, within } from 'storybook/test'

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

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByLabelText('Scene title')
    const hint = canvas.getByText('Shown in the scene grid, queue and detail view.')
    expect(input.getAttribute('aria-describedby')).toBe(hint.id)
    expect(input.getAttribute('aria-invalid')).toBe('false')
  },
}

export const Error: Story = {
  args: {
    label: 'Rating',
    value: '120',
    error: 'Enter a whole number from 1 to 100, or leave it blank.',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByLabelText('Rating')
    const error = canvas.getByRole('alert')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBe(error.id)
    expect(error.textContent).toBe('Enter a whole number from 1 to 100, or leave it blank.')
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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByLabelText('Scene code') as HTMLInputElement
    expect(input.disabled).toBe(true)
    expect(input.required).toBe(true)
    expect(input.getAttribute('aria-describedby')).toBe(canvas.getByText('Read-only identifier from the source library.').id)
  },
}

export const WithoutHint: Story = {
  args: { label: 'Director', value: 'Example Director', hint: undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByLabelText('Director').getAttribute('aria-describedby')).toBeNull()
  },
}
