import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import Taxonomy from './Taxonomy.svelte'
import { all, categories } from './routes'
import { noop } from '../../../.storybook/storyFixtures'
import type { MockScenario } from '../../../.storybook/mockData'

const parameters = (scenario: MockScenario = 'default') => ({ layout: 'fullscreen', smxMock: { scenario } }) as const

const meta = {
  title: 'Taxonomy/Taxonomy',
  component: Taxonomy,
  tags: ['autodocs'],
  parameters: parameters(),
  args: { hash: all, guard: noop },
} satisfies Meta<typeof Taxonomy>

export default meta
type Story = StoryObj<typeof meta>

export const AllTags: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'All Tags', level: 1 })).toBeTruthy()
    expect(await canvas.findByText('Glasses')).toBeTruthy()
  },
}

export const SearchInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Glasses')
    await userEvent.type(canvas.getByRole('searchbox', { name: 'Search All Tags' }), 'Round')
    expect(await canvas.findByText('1 items')).toBeTruthy()
    expect(await canvas.findByText('Round Glasses')).toBeTruthy()
  },
}

export const Categories: Story = {
  args: { hash: categories },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Categories', level: 1 })).toBeTruthy()
    expect((await canvas.findAllByText('Music')).length).toBeGreaterThan(0)
  },
}

export const TagDetail: Story = {
  args: { hash: '#all-tags/view/1' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Glasses' })).toBeTruthy()
    expect(await canvas.findByText('Aliases · Spectacles')).toBeTruthy()
    await userEvent.click(canvas.getByRole('button', { name: 'Assignment definition' }))
    const list = await canvas.findByRole('tablist', { name: 'Assignment signatures' })
    expect(within(list).getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Wearer'])
    expect(within(list).getAllByRole('tab')[0].getAttribute('aria-selected')).toBe('true')
    await userEvent.click(canvas.getByRole('button', { name: 'Relationship language' }))
    expect(canvas.getByRole('tablist', { name: 'Assignment signatures' })).toBeTruthy()
    await userEvent.click(canvas.getByRole('button', { name: 'Overview' }))
    expect(canvas.getByText('Aliases · Spectacles')).toBeTruthy()
  },
}

export const TagEditSaveInteraction: Story = {
  args: { hash: '#all-tags/edit/1' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const name = await canvas.findByLabelText('Tag name')
    await userEvent.clear(name)
    await userEvent.type(name, 'Story spectacles')
    await userEvent.click(canvas.getByRole('button', { name: 'Review changes' }))
    await userEvent.click(await canvas.findByRole('button', { name: 'Save changes' }))
    expect(await canvas.findByText('Changes saved and verified.')).toBeTruthy()
    expect(await canvas.findByRole('heading', { name: 'Story spectacles' })).toBeTruthy()
    await userEvent.click(canvas.getByRole('button', { name: 'Assignment definition' }))
    const list = await canvas.findByRole('tablist', { name: 'Assignment signatures' })
    expect(within(list).getAllByRole('tab').every(tab => tab.getAttribute('aria-selected') === 'true' || tab.getAttribute('aria-selected') === 'false')).toBe(true)
    expect(within(list).getAllByRole('tab').filter(tab => tab.getAttribute('aria-selected') === 'true')).toHaveLength(1)
    await userEvent.click(canvas.getByRole('button', { name: 'Overview' }))
  },
}

export const Uncategorized: Story = {
  args: { hash: '#all-tags/uncategorized' },
}

export const CatalogMappings: Story = {
  args: { hash: '#all-tags/catalog' },
}

export const LargeDataset: Story = {
  parameters: parameters('large'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('187 items')).toBeTruthy()
    expect(await canvas.findByText('Glasses')).toBeTruthy()
  },
}

export const EmptyDataset: Story = {
  parameters: parameters('empty'),
  args: { hash: '#all-tags' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('No tags here.')).toBeTruthy()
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

export const MissingRecord: Story = {
  args: { hash: '#all-tags/view/missing' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Record not found')).toBeTruthy()
  },
}
