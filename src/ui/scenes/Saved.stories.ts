import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import Saved from './Saved.svelte'
import { noop, sampleQuery } from '../../../.storybook/storyFixtures'
import type { MockScenario } from '../../../.storybook/mockData'

const parameters = (scenario: MockScenario = 'default') => ({ layout: 'padded', smxMock: { scenario } }) as const

const meta = {
  title: 'Scenes/Saved',
  component: Saved,
  tags: ['autodocs'],
  parameters: parameters(),
  argTypes: { query: { control: false }, onLoad: { control: false } },
  args: {},
} satisfies Meta<typeof Saved>

export default meta
type Story = StoryObj<typeof meta>

export const SavedFilters: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('Recent scenes')).toBeTruthy()
    expect(await canvas.findByText('Glasses scenes')).toBeTruthy()
  },
}

export const SaveCurrentSearch: Story = {
  args: { query: sampleQuery() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Recent scenes')
    await userEvent.type(canvas.getByLabelText('Search name'), 'Story search')
    await userEvent.click(canvas.getByRole('button', { name: 'Save as new' }))
    await userEvent.click(await canvas.findByRole('button', { name: 'Save' }))
    expect(await canvas.findByText('Saved filters updated.')).toBeTruthy()
    expect(await canvas.findByText('Story search')).toBeTruthy()
  },
}

export const LoadSearch: Story = {
  args: { query: sampleQuery(), onLoad: noop },
}

export const EmptyDataset: Story = {
  parameters: parameters('empty'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Save a search from Scenes to reuse it here.')).toBeTruthy()
  },
}

export const Loading: Story = {
  parameters: parameters('loading'),
}

export const ErrorState: Story = {
  parameters: parameters('error'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText(/Unable to read saved searches/)).toBeTruthy()
  },
}
