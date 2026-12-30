import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import Library from './Library.svelte'
import { noop } from '../../../.storybook/storyFixtures'
import type { MockScenario } from '../../../.storybook/mockData'

const parameters = (scenario: MockScenario = 'default') => ({ layout: 'fullscreen', smxMock: { scenario } }) as const

const meta = {
  title: 'Songs/Library',
  component: Library,
  tags: ['autodocs'],
  parameters: parameters(),
  args: { hash: '#songs', guard: noop },
} satisfies Meta<typeof Library>

export default meta
type Story = StoryObj<typeof meta>

export const Collection: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Songs', level: 1 })).toBeTruthy()
    expect(await canvas.findByText('Example Track')).toBeTruthy()
    expect(await canvas.findByText('3 / 4 songs')).toBeTruthy()
  },
}

export const SearchInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Example Track')
    await userEvent.type(canvas.getByRole('searchbox', { name: 'Search Songs' }), 'Night')
    expect(await canvas.findByText('Night Signal')).toBeTruthy()
    expect(await canvas.findByText('1 / 4 songs')).toBeTruthy()
  },
}

export const AddSongInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Example Track')
    await userEvent.click(canvas.getByRole('button', { name: 'Add song' }))
    await userEvent.type(await canvas.findByLabelText('Song title'), 'Storybook Song')
    await userEvent.click(canvas.getByRole('button', { name: 'Review changes' }))
    await userEvent.click(await canvas.findByRole('button', { name: 'Save catalog' }))
    expect(await canvas.findByText('Catalog saved and verified.')).toBeTruthy()
    expect(await canvas.findByText('Storybook Song')).toBeTruthy()
  },
}

export const Unidentified: Story = {
  args: { hash: '#unknown-songs' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Unidentified Songs', level: 1 })).toBeTruthy()
    expect(await canvas.findByText(/Unknown Song #1/)).toBeTruthy()
  },
}

export const SelectionAndDetail: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Example Track')
    const initialHash = window.location.hash
    const select = canvas.getAllByRole('button', { name: /^Select / })[0]
    await userEvent.click(select)
    const inspector = await canvas.findByRole('complementary', { name: 'Inspector' })
    expect(within(inspector).getByRole('button', { name: 'Open details' })).toBeTruthy()
    expect(window.location.hash).toBe(initialHash)
    await userEvent.keyboard('{Escape}')
    expect(select).toHaveFocus()
    const link = canvasElement.querySelector<HTMLAnchorElement>('article a.item')!
    await userEvent.click(link)
    expect(window.location.hash).not.toBe(initialHash)
    window.history.replaceState(null, '', initialHash || '#songs')
  },
}

export const ListMode: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Example Track')
    await userEvent.click(canvas.getByRole('button', { name: 'List' }))
    expect(canvasElement.querySelectorAll('article.list').length).toBeGreaterThan(0)
  },
}

export const SongDetail: Story = {
  args: { hash: '#songs/work-a' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Night Signal', level: 1 })).toBeTruthy()
    expect((await canvas.findAllByText('Radio Edit')).length).toBeGreaterThan(0)
  },
}

export const RecordingDetail: Story = {
  args: { hash: '#songs/work-a/recordings/rec-a1' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Radio Edit · Recording details' })).toBeTruthy()
    expect(await canvas.findByText('Linked scenes · Radio Edit')).toBeTruthy()
  },
}

export const MissingSong: Story = {
  args: { hash: '#songs/missing' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Song not found' })).toBeTruthy()
  },
}

export const LargeDataset: Story = {
  parameters: parameters('large'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText(/30 songs/)).toBeTruthy()
    expect(await canvas.findByRole('button', { name: 'Next' })).toBeTruthy()
  },
}

export const EmptyDataset: Story = {
  parameters: parameters('empty'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('No songs in the catalog yet. Add a song to begin.')).toBeTruthy()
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
