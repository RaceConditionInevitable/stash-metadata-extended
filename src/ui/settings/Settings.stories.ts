import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Settings from './Settings.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Settings/Settings',
  component: Settings,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { guard: noop },
} satisfies Meta<typeof Settings>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
