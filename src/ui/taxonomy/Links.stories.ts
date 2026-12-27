import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Links from './Links.svelte'
import { sampleCategories } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Taxonomy/Links',
  component: Links,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { categories: { control: false }, secondary: { control: 'object' } },
  args: {
    categories: sampleCategories,
    parent: false,
    primary: 'outfits',
    secondary: ['accessories'],
  },
} satisfies Meta<typeof Links>

export default meta
type Story = StoryObj<typeof meta>

export const LeafLinks: Story = {}

export const ParentLinks: Story = {
  args: { parent: true, primary: 'clothing', secondary: [] },
}
