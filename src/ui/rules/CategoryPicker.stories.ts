import type { Meta, StoryObj } from '@storybook/svelte-vite'

import CategoryPicker from './CategoryPicker.svelte'
import {
  noop,
  sampleArtwork,
  sampleCategories,
  sampleDefinitions,
} from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Rules/CategoryPicker',
  component: CategoryPicker,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    categories: { control: false },
    definitions: { control: false },
    artwork: { control: false },
    onchange: { control: false },
  },
  args: {
    categories: sampleCategories,
    definitions: sampleDefinitions,
    artwork: sampleArtwork,
    scope: 'appearance',
    category: 'accessories',
    tags: ['native:1'],
    descendants: true,
    readonly: false,
    onchange: noop,
  },
} satisfies Meta<typeof CategoryPicker>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Readonly: Story = {
  args: { readonly: true },
}

export const Empty: Story = {
  args: { category: '', tags: [], descendants: false },
}
