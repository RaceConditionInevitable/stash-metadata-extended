import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import Browser from './Browser.svelte'
import type { MockScenario } from '../../../.storybook/mockData'

const parameters = (scenario: MockScenario = 'default') => ({ layout: 'fullscreen', smxMock: { scenario } }) as const

const meta = {
  title: 'Scenes/Browser',
  component: Browser,
  tags: ['autodocs'],
  parameters: parameters(),
  args: { guided: false },
} satisfies Meta<typeof Browser>

export default meta
type Story = StoryObj<typeof meta>

export const Scenes: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('Night Signal')).toBeTruthy()
    expect(await canvas.findByText('6 results')).toBeTruthy()
  },
}

export const SearchInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const search = await canvas.findByRole('searchbox', { name: 'Search Scenes' })
    await userEvent.type(search, 'Golden hour')
    expect(await canvas.findByText('1 result')).toBeTruthy()
    expect(await canvas.findByText('Golden hour')).toBeTruthy()
  },
}

export const GuidedTagger: Story = {
  args: { guided: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Guided Tagger' })).toBeTruthy()
    expect(await canvas.findByRole('combobox', { name: 'Profile' })).toBeTruthy()
  },
}

export const LargeDataset: Story = {
  parameters: parameters('large'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('105 results')).toBeTruthy()
  },
}

export const EmptyDataset: Story = {
  parameters: parameters('empty'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('No scenes found.')).toBeTruthy()
  },
}

export const Loading: Story = {
  parameters: parameters('loading'),
}

export const ErrorState: Story = {
  parameters: parameters('error'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Unable to load scenes.')).toBeTruthy()
  },
}

export const MissingEvidence: Story = {
  parameters: parameters('missing'),
}
