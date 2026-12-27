import type { Meta, StoryObj } from '@storybook/svelte-vite'

import TagChip from './TagChip.svelte'
import { cover } from './covers'

const meta = {
  title: 'Shared/TagChip',
  component: TagChip,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: {
    label: { control: 'text' },
    icon: { control: 'text' },
    pressed: { control: 'boolean' },
    disabled: { control: 'boolean' },
    toggle: { control: false },
  },
  args: {
    label: 'SMX Action',
  },
} satisfies Meta<typeof TagChip>

export default meta
type Story = StoryObj<typeof meta>

export const Static: Story = {}

export const WithPlaceholderIcon: Story = {
  args: {
    label: 'Glasses',
    icon: cover('tag', 'tag/glasses'),
  },
}

export const ToggleOff: Story = {
  args: {
    label: 'Glasses',
    pressed: false,
    toggle: () => {},
  },
}

export const ToggleOn: Story = {
  args: {
    label: 'Glasses',
    pressed: true,
    toggle: () => {},
  },
}

export const Disabled: Story = {
  args: {
    label: 'Unavailable tag',
    pressed: false,
    disabled: true,
    toggle: () => {},
  },
}
