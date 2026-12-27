import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Shell from './Shell.svelte'

const meta = {
  title: 'Shell/Shell',
  component: Shell,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: {},
} satisfies Meta<typeof Shell>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
