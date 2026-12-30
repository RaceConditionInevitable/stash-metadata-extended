import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import GlobalGallery from './GlobalGallery.svelte'
import type { MockScenario } from '../../../.storybook/mockData'

const parameters = (scenario: MockScenario = 'default') => ({ layout: 'fullscreen', smxMock: { scenario } }) as const

const meta = {
  title: 'Characters/GlobalGallery',
  component: GlobalGallery,
  tags: ['autodocs'],
  parameters: parameters(),
  args: {},
} satisfies Meta<typeof GlobalGallery>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('5 global characters')).toBeTruthy()
    expect(await canvas.findByText('Rin')).toBeTruthy()
  },
}

export const SearchInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('5 global characters')
    await userEvent.type(canvas.getByRole('searchbox', { name: 'Search Characters' }), 'Rin')
    expect(await canvas.findByText('1 global characters')).toBeTruthy()
  },
}

export const Inspection: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('5 global characters')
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
    await canvas.findByText('5 global characters')
    await userEvent.click(canvas.getByRole('button', { name: 'List' }))
    expect(canvasElement.querySelectorAll('article.list').length).toBe(5)
  },
}

export const LargeDataset: Story = {
  parameters: parameters('large'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('48 global characters')).toBeTruthy()
    expect(await canvas.findByText(/Page 1 of 3/)).toBeTruthy()
  },
}

export const EmptyDataset: Story = {
  parameters: parameters('empty'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('0 global characters')).toBeTruthy()
    expect(await canvas.findByText('No matching global characters.')).toBeTruthy()
  },
}

export const MissingEvidence: Story = {
  parameters: parameters('missing'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText(/Appearance counts incomplete/)).toBeTruthy()
  },
}

export const Loading: Story = {
  parameters: parameters('loading'),
}

export const ErrorState: Story = {
  parameters: parameters('error'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('alert')).toBeTruthy()
  },
}
