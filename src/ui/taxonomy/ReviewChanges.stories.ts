import type { Meta, StoryObj } from '@storybook/svelte-vite'

import ReviewChanges from './ReviewChanges.svelte'
import type { Journal } from '../../core/taxonomy'
import { sampleSnapshot } from '../../../.storybook/storyFixtures'

const base = sampleSnapshot()
const proposal: Journal = {
  id: '00000000-0000-4000-8000-000000000002',
  categories: base.categories.map(category =>
    category.id === 'outfits' ? { ...category, label: 'Outfits & Uniforms' } : category,
  ),
  writes: [],
}

const meta = {
  title: 'Taxonomy/ReviewChanges',
  component: ReviewChanges,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { base: { control: false }, proposal: { control: false } },
  args: { base, proposal },
} satisfies Meta<typeof ReviewChanges>

export default meta
type Story = StoryObj<typeof meta>

export const CategoryChange: Story = {}
