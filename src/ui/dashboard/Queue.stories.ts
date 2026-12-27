import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import Queue from './Queue.svelte'
import { noop } from '../../../.storybook/storyFixtures'
import type { MockScenario } from '../../../.storybook/mockData'

const parameters = (scenario: MockScenario = 'default') => ({
  layout: 'fullscreen',
  smxMock: { scenario },
}) as const

const meta = {
  title: 'Dashboard/Queue',
  component: Queue,
  tags: ['autodocs'],
  parameters: parameters(),
  args: { hash: '#queue?filter=all&profile=quick', guard: noop },
} satisfies Meta<typeof Queue>

export default meta
type Story = StoryObj<typeof meta>

export const AvailableWork: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect((await canvas.findAllByText('Night Signal')).length).toBeGreaterThan(0)
    expect(await canvas.findByRole('heading', { name: 'Active queue' })).toBeTruthy()
  },
}

export const SelectionInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const checkbox = await canvas.findByRole('checkbox', { name: 'Select Night Signal for queue' })
    await userEvent.click(checkbox)
    expect(await canvas.findByText('1 selected for queue')).toBeTruthy()
  },
}

export const PendingFilter: Story = {
  args: { hash: '#queue?filter=pending&profile=detailed' },
}

export const LargeDataset: Story = {
  parameters: parameters('large'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText(/Page 1 \/ /)).toBeTruthy()
  },
}

export const EmptyDataset: Story = {
  parameters: parameters('empty'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('No scenes match this view.')).toBeTruthy()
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
