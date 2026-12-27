import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, within } from 'storybook/test'

import Dashboard from './Dashboard.svelte'
import type { MockScenario } from '../../../.storybook/mockData'

const parameters = (scenario: MockScenario = 'default') => ({
  layout: 'fullscreen',
  smxMock: { scenario },
}) as const

const meta = {
  title: 'Dashboard/Dashboard',
  component: Dashboard,
  tags: ['autodocs'],
  parameters: parameters(),
  args: { hash: '#dashboard' },
} satisfies Meta<typeof Dashboard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Library review' })).toBeTruthy()
    expect(await canvas.findByText('Questions reviewed')).toBeTruthy()
    expect(await canvas.findByText('Night Signal')).toBeTruthy()
  },
}

export const DetailedProfile: Story = {
  args: { hash: '#dashboard?profile=detailed' },
}

export const LargeDataset: Story = {
  parameters: parameters('large'),
}

export const EmptyDataset: Story = {
  parameters: parameters('empty'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('No scenes needing review for this profile.')).toBeTruthy()
  },
}

export const Loading: Story = {
  parameters: parameters('loading'),
}

export const ErrorState: Story = {
  parameters: parameters('error'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText(/Profiles unavailable:/)).toBeTruthy()
  },
}

export const MissingEvidence: Story = {
  parameters: parameters('missing'),
}
