import type { Meta, StoryObj } from '@storybook/svelte-vite'

import ReferenceTree from './ReferenceTree.svelte'
import { cover } from './covers'
import type { Category } from '../../core/taxonomy'

const categories: Category[] = [
  {
    id: 'clothing',
    label: 'Clothing',
    description: 'Outfits and wearable accessories.',
    artwork: null,
    kind: 'branch',
    order: 0,
    primary: null,
    secondary: [],
  },
  {
    id: 'outfits',
    label: 'Outfits',
    description: 'Complete outfit tags.',
    artwork: null,
    kind: 'leaf',
    order: 1,
    primary: 'clothing',
    secondary: [],
  },
  {
    id: 'accessories',
    label: 'Accessories',
    description: 'Wearable accessory tags.',
    artwork: null,
    kind: 'leaf',
    order: 2,
    primary: 'clothing',
    secondary: [],
  },
]

const definitions = [
  {
    key: 'clothing/outfits/uniform',
    displayName: 'School Uniform',
    primaryCategoryId: 'outfits',
    secondaryCategoryIds: [],
  },
  {
    key: 'clothing/outfits/suit',
    displayName: 'Suit',
    primaryCategoryId: 'outfits',
    secondaryCategoryIds: [],
  },
  {
    key: 'clothing/accessories/glasses',
    displayName: 'Glasses',
    primaryCategoryId: 'accessories',
    secondaryCategoryIds: [],
  },
  {
    key: 'clothing/accessories/scarf',
    displayName: 'Scarf',
    primaryCategoryId: 'accessories',
    secondaryCategoryIds: [],
  },
  {
    key: 'misc/unknown-key',
    displayName: 'Uncategorized item',
    primaryCategoryId: 'uncategorized',
    secondaryCategoryIds: [],
  },
]

const artwork = [
  { key: 'clothing/accessories/glasses', native: cover('tag', 'tag/glasses'), artwork: null },
  { key: 'clothing/outfits/uniform', native: cover('tag', 'tag/uniform'), artwork: null },
]

async function openPicker({ canvasElement }: { canvasElement: HTMLElement }) {
  canvasElement.querySelector<HTMLButtonElement>('button.trigger')?.click()
  await new Promise(resolve => setTimeout(resolve, 20))
}

const noop = () => {}

const meta = {
  title: 'Shared/ReferenceTree',
  component: ReferenceTree,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    kind: {
      control: { type: 'select' },
      options: ['category', 'tag', 'question', 'selection'],
    },
    categories: { control: false },
    definitions: { control: false },
    artwork: { control: false },
    eligibleKeys: { control: false },
    selected: { control: 'text' },
    selectedTags: { control: 'object' },
    change: { control: false },
    changeTag: { control: false },
    changePath: { control: false },
    showArtwork: { control: 'boolean' },
    showKeys: { control: 'boolean' },
    showEligibleList: { control: 'boolean' },
    includeDescendants: { control: 'boolean' },
    collection: { control: 'boolean' },
    startVisual: { control: 'boolean' },
  },
  args: {
    kind: 'selection',
    selected: '',
    selectedTags: ['clothing/accessories/glasses'],
    categories,
    definitions,
    artwork,
    change: noop,
    changeTag: noop,
    changePath: noop,
    startVisual: true,
    showEligibleList: true,
  },
} satisfies Meta<typeof ReferenceTree>

export default meta
type Story = StoryObj<typeof meta>

export const VisualSelection: Story = {}

export const TreeSelection: Story = {
  args: {
    startVisual: false,
    selectedTags: ['clothing/outfits/uniform'],
  },
}

export const TagCollection: Story = {
  args: {
    kind: 'tag',
    collection: true,
    selected: 'clothing/accessories/glasses',
    selectedTags: [],
    startVisual: false,
  },
}

export const CategoryCollection: Story = {
  args: {
    kind: 'category',
    collection: true,
    selected: 'outfits',
    selectedTags: [],
    startVisual: false,
  },
}

export const OpenTagPicker: Story = {
  args: {
    kind: 'tag',
    collection: false,
    selected: 'clothing/accessories/glasses',
    selectedTags: [],
    startVisual: false,
  },
  play: openPicker,
}

export const WithoutArtwork: Story = {
  args: {
    artwork: [],
    showArtwork: false,
    showKeys: true,
  },
}
