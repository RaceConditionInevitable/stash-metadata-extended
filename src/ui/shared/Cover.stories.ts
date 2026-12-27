import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Cover from './Cover.svelte'

const meta = {
  title: 'Shared/Cover',
  component: Cover,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: {
    kind: {
      control: { type: 'select' },
      options: ['scene', 'character', 'tag'],
      description: 'Generated cover illustration family.',
    },
    id: {
      control: 'text',
      description: 'Stable record ID used to seed the illustration.',
    },
  },
  args: { kind: 'scene', id: 'scene-night-signal' },
} satisfies Meta<typeof Cover>

export default meta
type Story = StoryObj<typeof meta>

export const Scene: Story = {
  args: { kind: 'scene', id: 'scene-night-signal' },
}

export const Character: Story = {
  args: { kind: 'character', id: 'performer/ada' },
}

export const Tag: Story = {
  args: { kind: 'tag', id: 'tag/glasses' },
}

export const StableVariants: Story = {
  name: 'Different IDs',
  args: { kind: 'scene', id: 'scene-planning-work' },
}
