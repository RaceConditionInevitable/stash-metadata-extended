import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import Browser from './Browser.svelte'
import { indexSnapshot } from '../../core/taxonomy'
import { all, categories } from './routes'
import { paths } from './catalog'
import { noop, sampleSnapshot } from '../../../.storybook/storyFixtures'

const data = sampleSnapshot()
const instance = data.registry.instanceId!
const index = indexSnapshot(data, paths)

const meta = {
  title: 'Taxonomy/Browser',
  component: Browser,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: { data: { control: false }, index: { control: false }, review: { control: false } },
  args: {
    data,
    index,
    route: all,
    instance,
    review: noop,
    shown: true,
  },
} satisfies Meta<typeof Browser>

export default meta
type Story = StoryObj<typeof meta>

export const AllTags: Story = {}

export const Categories: Story = {
  args: { route: categories },
}

export const Inspection: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Glasses')
    const select = canvas.getByRole('button', { name: 'Select Glasses' })
    await userEvent.click(select)
    const inspector = await canvas.findByRole('complementary', { name: 'Inspector' })
    expect(within(inspector).getByRole('link', { name: 'Open details →' })).toBeTruthy()
    expect(within(inspector).getByRole('link', { name: 'Edit tag' })).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    expect(select).toHaveFocus()
  },
}

export const ListMode: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Glasses')
    await userEvent.click(canvas.getByRole('button', { name: 'List' }))
    expect(canvasElement.querySelectorAll('article.list').length).toBeGreaterThan(0)
  },
}
