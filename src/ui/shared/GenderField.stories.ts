import type { Meta, StoryObj } from '@storybook/svelte-vite'

import GenderField from './GenderField.svelte'

const meta = {
  title: 'Shared/GenderField',
  component: GenderField,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: {
    value: {
      control: { type: 'select' },
      options: [
        undefined,
        'MALE',
        'FEMALE',
        'TRANSGENDER_MALE',
        'TRANSGENDER_FEMALE',
        'INTERSEX',
        'NON_BINARY',
      ],
    },
    label: { control: 'text' },
    allowUnknown: { control: 'boolean' },
    change: { control: false },
  },
  args: {
    label: 'Gender',
    value: 'FEMALE',
    allowUnknown: false,
    change: () => {},
  },
} satisfies Meta<typeof GenderField>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const AllowUnknown: Story = {
  args: {
    label: 'Character gender',
    value: undefined,
    allowUnknown: true,
  },
}

export const UnknownValue: Story = {
  args: {
    label: 'Performer gender',
    value: '',
    allowUnknown: true,
  },
}

export const NonBinary: Story = {
  args: { value: 'NON_BINARY' },
}
