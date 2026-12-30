import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import Gallery from './Gallery.svelte'
import type { MockScenario } from '../../../.storybook/mockData'

const parameters = (scenario: MockScenario = 'default') => ({ layout: 'fullscreen', smxMock: { scenario } }) as const

const meta = {
  title: 'Characters/Gallery',
  component: Gallery,
  tags: ['autodocs'],
  parameters: parameters(),
  args: { unknown: false },
} satisfies Meta<typeof Gallery>

export default meta
type Story = StoryObj<typeof meta>

export const Occurrences: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Character occurrences', level: 1 })).toBeTruthy()
    expect(await canvas.findByText('Rin')).toBeTruthy()
  },
}

export const UnknownCharacters: Story = {
  args: { unknown: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Unknown Characters', level: 1 })).toBeTruthy()
    expect(await canvas.findByText('Unknown #1')).toBeTruthy()
  },
}

export const FilterInteraction: Story = {
  args: { unknown: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Unknown #1')
    await userEvent.click(canvas.getByRole('button', { name: /Filters/ }))
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Multiple appearances' }))
    expect(await canvas.findByRole('button', { name: 'Multiple appearances ×' })).toBeTruthy()
  },
}

export const Inspection: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Rin')
    const select = canvas.getAllByRole('button', { name: /^Select / })[0]
    await userEvent.click(select)
    const inspector = await canvas.findByRole('complementary', { name: 'Inspector' })
    expect(within(inspector).getByRole('button', { name: 'Open details' })).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    expect(select).toHaveFocus()
  },
}

export const ListMode: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Rin')
    await userEvent.click(canvas.getByRole('button', { name: 'List' }))
    expect(canvasElement.querySelectorAll('article.list').length).toBeGreaterThan(0)
  },
}

export const LargeDataset: Story = {
  parameters: parameters('large'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Character occurrences', level: 1 })).toBeTruthy()
  },
}

export const EmptyDataset: Story = {
  parameters: parameters('empty'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('No local characters yet. Add one in a scene.')).toBeTruthy()
  },
}

export const Loading: Story = {
  parameters: parameters('loading'),
}

export const ErrorState: Story = {
  parameters: parameters('error'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText(/Cannot read the character library/)).toBeTruthy()
  },
}

export const MissingEvidence: Story = {
  parameters: parameters('missing'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText(/Incomplete results/)).toBeTruthy()
  },
}
