import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'

import Toolbar from './Toolbar.svelte'

const noop = () => {}

const extraAction = createRawSnippet(() => ({
  render: () => `<button type="button" style="padding:4px 8px">Custom action</button>`,
}))

const meta = {
  title: 'Shared/Toolbar',
  component: Toolbar,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    search: { control: 'text' },
    sort: { control: 'text' },
    list: { control: 'boolean' },
    size: { control: 'number' },
    paged: { control: 'boolean' },
    label: { control: 'text' },
    count: { control: 'number' },
    pagesOnly: { control: 'boolean' },
    sorts: { control: false },
    filters: { control: false },
    inspect: { control: false },
    options: { control: false },
    minSize: { control: 'number' },
    maxSize: { control: 'number' },
    step: { control: 'number' },
  },
  args: {
    search: '',
    sort: 'Default',
    list: false,
    size: 310,
    paged: false,
    label: 'Scenes',
    count: 2,
    pagesOnly: false,
    sorts: ['Default', 'Title A–Z', 'Title Z–A'],
    filters: noop,
    inspect: noop,
  },
} satisfies Meta<typeof Toolbar>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const ListMode: Story = {
  args: {
    label: 'Songs',
    count: 5,
    list: true,
    size: 210,
    minSize: 100,
    maxSize: 300,
    sorts: ['Default', 'Title A–Z', 'Title Z–A', 'Artist A–Z'],
  },
}

export const PagesOnlyWithOptions: Story = {
  args: {
    label: 'Tags',
    count: 1,
    size: 170,
    pagesOnly: true,
    options: extraAction,
    filters: noop,
    inspect: noop,
  },
}

export const TaggedFilter: Story = {
  args: {
    search: 'Night',
    count: 3,
    sort: 'Title Z–A',
    list: false,
    size: 220,
    paged: true,
    label: 'Characters',
    minSize: 100,
    maxSize: 460,
    step: 10,
  },
}
