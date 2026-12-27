import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Manager from './Manager.svelte'
import { noop, sampleCategories } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Taxonomy/Manager',
  component: Manager,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { categories: { control: false }, original: { control: false }, review: { control: false } },
  args: {
    categories: sampleCategories,
    parent: 'clothing',
    review: noop,
  },
} satisfies Meta<typeof Manager>

export default meta
type Story = StoryObj<typeof meta>

export const NewCategory: Story = {}

export const EditCategory: Story = {
  args: { original: sampleCategories[1] },
}

export const EditBranch: Story = {
  args: { original: sampleCategories[0], parent: null },
}
