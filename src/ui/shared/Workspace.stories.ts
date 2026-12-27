import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'

import Workspace from './Workspace.svelte'

const children = createRawSnippet(() => ({
  render: () => `<div style="display:grid;gap:8px;padding:16px">
    <h2 style="margin:0">Collection content</h2>
    <p style="margin:0;color:var(--sub)">The Workspace component wraps browsing content and exposes the Filters and Inspector panels through its show() method.</p>
    <button type="button">Sample action</button>
  </div>`,
}))

const filters = createRawSnippet(() => ({
  render: () => `<div style="display:grid;gap:8px">
    <label>Status<select aria-label="Status"><option>All</option><option>Pending</option></select></label>
    <label><input type="checkbox" /> Multiple appearances</label>
    <button type="button">Apply filters</button>
  </div>`,
}))

const inspector = createRawSnippet(() => ({
  render: () => `<div style="display:grid;gap:8px">
    <h3 style="margin:0">Selected record</h3>
    <p style="margin:0;color:var(--sub)">Metadata, preview and actions for the selected item appear here.</p>
    <button type="button">Open details</button>
  </div>`,
}))

const meta = {
  title: 'Shared/Workspace',
  component: Workspace,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Responsive contextual workspace with mutually exclusive Filters and Inspector panels. Call show("Filters" | "Inspector") or close() through bind:this; panels dock at wide widths and overlay on narrower screens.',
      },
    },
  },
  argTypes: {
    children: { control: false },
    filters: { control: false },
    inspector: { control: false },
    visible: { control: 'boolean' },
    expanded: { control: 'boolean' },
    inspectorTitle: { control: 'text' },
  },
  args: {
    children,
    filters,
    inspector,
    visible: true,
    expanded: false,
    inspectorTitle: 'Inspector',
  },
} satisfies Meta<typeof Workspace>

export default meta
type Story = StoryObj<typeof meta>

export const BaseContent: Story = {}

export const InspectorOnly: Story = {
  args: { filters: undefined },
}

export const Hidden: Story = {
  args: { visible: false },
}

export const ExpandedFilters: Story = {
  args: { expanded: true },
}
