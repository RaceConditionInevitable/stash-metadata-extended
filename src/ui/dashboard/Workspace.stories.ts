import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Workspace from './Workspace.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Dashboard/Workspace',
  component: Workspace,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { hash: '#dashboard', guard: noop },
} satisfies Meta<typeof Workspace>

export default meta
type Story = StoryObj<typeof meta>

export const Dashboard: Story = {}

export const Queue: Story = {
  args: { hash: '#queue?filter=all' },
}
