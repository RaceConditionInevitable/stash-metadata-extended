import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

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

export const PerformerFilterInteraction: Story = {
  args: { guided: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Night Signal')
    const before = await canvasElement.querySelectorAll('main [id^="scene-"]').length
    await userEvent.click(canvas.getByRole('button', { name: /^Filters \(/ }))
    await canvas.findByRole('complementary', { name: 'Filters' })
    const input = await canvas.findByRole('combobox', { name: 'Performers' })
    await userEvent.click(input)
    await userEvent.keyboard('Akira')
    const option = await canvas.findByRole('option', { name: /Akira/ })
    expect(option.textContent).toContain('Performer #2')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(await canvas.findByRole('button', { name: 'Remove Akira' })).toBeTruthy()
    await waitFor(() => expect((input as HTMLInputElement).value).toBe(''))
    expect(await canvas.findByText('Unapplied changes')).toBeTruthy()
    expect(canvasElement.querySelectorAll('main [id^="scene-"]').length).toBe(before)
    await userEvent.click(canvas.getByRole('button', { name: 'Apply filters' }))
    expect(await canvas.findByText('2 results')).toBeTruthy()
    expect(await canvas.findByRole('button', { name: /Performer · Akira/ })).toBeTruthy()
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

export const Inspection: Story = {
  args: { guided: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Night Signal')
    await userEvent.click(canvas.getByRole('checkbox', { name: /Inspect on click/ }))
    const cards = await canvas.findAllByRole('article')
    const trigger = within(cards[0]).getAllByRole('button')[0]
    await userEvent.click(trigger)
    const inspector = await canvas.findByRole('complementary', { name: 'Inspector' })
    expect(within(inspector).getByRole('button', { name: 'Open details' })).toBeTruthy()
    expect(canvasElement.querySelector<HTMLElement>('article button.check')).toBeNull()
    await userEvent.keyboard('{Escape}')
    expect(trigger).toHaveFocus()
  },
}

export const ListMode: Story = {
  args: { guided: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Night Signal')
    await userEvent.click(canvas.getByRole('button', { name: 'List' }))
    expect(canvasElement.querySelectorAll('article.list').length).toBeGreaterThan(0)
    expect(canvasElement.querySelectorAll('article button.item').length).toBe(6)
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

export const ContextualClearKeepsTerms: Story = {
  args: { guided: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Night Signal')
    await userEvent.click(canvas.getByRole('button', { name: /^Filters \(/ }))
    await userEvent.click(await canvas.findByRole('button', { name: /^Contextual search/ }))
    const region = await canvas.findByRole('region', { name: 'Contextual query' })
    const tag = within(region).getByRole('combobox', { name: 'Contextual tag' })
    await userEvent.click(tag)
    await userEvent.keyboard('Glasses')
    await userEvent.click(await within(region).findByRole('option', { name: 'Glasses' }))
    await userEvent.click(within(region).getByRole('button', { name: 'Add condition' }))
    await within(region).findByText('Glasses')
    const nextTag = within(region).getByRole('combobox', { name: 'Contextual tag' })
    await userEvent.click(nextTag)
    await userEvent.keyboard('White Hair')
    await within(region).findByRole('option', { name: 'White Hair' })
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await userEvent.click(within(region).getByRole('button', { name: 'Clear Contextual tag' }))
    await waitFor(() => expect((nextTag as HTMLInputElement).value).toBe(''))
    expect(await within(region).findByText('Glasses')).toBeTruthy()
    expect(canvas.queryByText('2 results')).toBeNull()
  },
}
