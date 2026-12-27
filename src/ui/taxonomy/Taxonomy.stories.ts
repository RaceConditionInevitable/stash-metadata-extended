import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Taxonomy from './Taxonomy.svelte'
import { all, categories } from './routes'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Taxonomy/Taxonomy',
  component: Taxonomy,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { hash: all, guard: noop },
} satisfies Meta<typeof Taxonomy>

export default meta
type Story = StoryObj<typeof meta>

export const AllTags: Story = {}

export const Categories: Story = {
  args: { hash: categories },
}
