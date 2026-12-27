import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Queue from './Queue.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Dashboard/Queue',
  component: Queue,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { hash: '#queue?filter=all&profile=quick', guard: noop },
} satisfies Meta<typeof Queue>

export default meta
type Story = StoryObj<typeof meta>

export const AvailableWork: Story = {}

export const PendingFilter: Story = {
  args: { hash: '#queue?filter=pending&profile=detailed' },
}
