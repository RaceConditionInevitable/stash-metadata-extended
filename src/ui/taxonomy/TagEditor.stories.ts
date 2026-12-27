import type { Meta, StoryObj } from '@storybook/svelte-vite'

import TagEditor from './TagEditor.svelte'
import {
  noop,
  sampleCategories,
  sampleSnapshot,
  sampleTag,
} from '../../../.storybook/storyFixtures'

const instance = sampleSnapshot().registry.instanceId!

const meta = {
  title: 'Taxonomy/TagEditor',
  component: TagEditor,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    tag: { control: false },
    categories: { control: false },
    review: { control: false },
    guard: { control: false },
    trail: { control: false },
  },
  args: {
    categories: sampleCategories,
    instance,
    review: noop,
    cancel: '#all-tags',
    primary: 'accessories',
    guard: noop,
  },
} satisfies Meta<typeof TagEditor>

export default meta
type Story = StoryObj<typeof meta>

export const NewTag: Story = {}

export const ExistingTag: Story = {
  args: {
    tag: sampleTag(),
    trail: (id: string) => id === 'accessories' ? [sampleCategories[0], sampleCategories[2]] : [],
    parents: [],
    editLink: '#all-tags/edit/1',
  },
}
