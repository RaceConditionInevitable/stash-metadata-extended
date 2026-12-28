import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import FilterChoices from './FilterChoices.svelte'
import type { MockScenario } from '../../../.storybook/mockData'

const parameters = (scenario: MockScenario = 'default') => ({ layout: 'padded', smxMock: { scenario } }) as const

const meta = {
  title: 'Scenes/FilterChoices',
  component: FilterChoices,
  tags: ['autodocs'],
  parameters: parameters(),
  args: { kind: 'performers', selected: [] },
} satisfies Meta<typeof FilterChoices>

export default meta
type Story = StoryObj<typeof meta>

export const Performers: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('combobox', { name: 'Performers' }))
    const option = await canvas.findByRole('option', { name: /Akira/ })
    expect(option.textContent).toContain('Performer #2')
    expect(option.querySelector('img')).toBeTruthy()
  },
}

export const SearchInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Performers' })
    await userEvent.click(input)
    await userEvent.type(input, 'Akira')
    const option = await canvas.findByRole('option', { name: /Akira/ })
    await userEvent.click(option)
    expect(await canvas.findByRole('button', { name: 'Remove Akira' })).toBeTruthy()
  },
}

export const Tags: Story = {
  args: { kind: 'tags' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('Browse taxonomy')).toBeTruthy()
    const input = canvas.getByRole('combobox', { name: 'Native tags' })
    await userEvent.click(input)
    await userEvent.type(input, 'Glasses')
    expect(await canvas.findByRole('option', { name: 'Glasses' })).toBeTruthy()
  },
}

export const EmptyDataset: Story = {
  parameters: parameters('empty'),
  args: { kind: 'tags' },
}

export const ErrorState: Story = {
  parameters: parameters('error'),
  args: { kind: 'tags' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Cannot load taxonomy.')).toBeTruthy()
  },
}
