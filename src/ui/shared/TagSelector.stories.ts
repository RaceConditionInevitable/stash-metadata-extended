import type { Meta, StoryObj } from '@storybook/svelte-vite'

import TagSelector from './TagSelector.svelte'

const options = [
  { id: 'action', label: 'SMX Action' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'uniform', label: 'School Uniform' },
  { id: 'legacy', label: 'SMX Legacy', disabled: true },
]

const meta = {
  title: 'Shared/TagSelector',
  component: TagSelector,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: {
    label: { control: 'text' },
    options: { control: 'object' },
    selected: { control: 'object' },
  },
  args: {
    label: 'Scene tags',
    options,
    selected: ['glasses'],
  },
} satisfies Meta<typeof TagSelector>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const NothingSelected: Story = {
  args: { selected: [] },
}

export const MultipleSelected: Story = {
  args: { selected: ['action', 'glasses', 'uniform'] },
}

export const DisabledOption: Story = {
  args: { selected: ['action'], options },
}
