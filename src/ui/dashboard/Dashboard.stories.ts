import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Dashboard from './Dashboard.svelte'

const meta = {
  title: 'Dashboard/Dashboard',
  component: Dashboard,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { hash: '#dashboard' },
} satisfies Meta<typeof Dashboard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const DetailedProfile: Story = {
  args: { hash: '#dashboard?profile=detailed' },
}
