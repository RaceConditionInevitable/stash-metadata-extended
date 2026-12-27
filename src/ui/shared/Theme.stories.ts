import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'

import Theme from './Theme.svelte'

const sample = createRawSnippet(() => ({
  render: () => `<div style="display:grid;gap:12px;min-width:300px;padding:16px">
    <h1 style="margin:0">SMX theme preview</h1>
    <p style="margin:0;color:var(--sub)">Graphite semantic tokens, spacing and shared controls.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button type="button">Secondary</button>
      <button type="button" data-primary>Primary</button>
      <button type="button" aria-pressed="true">Selected</button>
    </div>
    <label>Sample field<input value="Night Signal" /></label>
    <div style="padding:12px;background:var(--panel);border:1px solid var(--line)">Panel surface on the page background.</div>
  </div>`,
}))

const meta = {
  title: 'Shared/Theme',
  component: Theme,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    mode: {
      control: { type: 'select' },
      options: ['dark', 'light'],
    },
    density: {
      control: { type: 'select' },
      options: ['compact', 'comfortable'],
    },
    children: { control: false },
  },
  args: {
    mode: 'dark',
    density: 'compact',
    children: sample,
  },
} satisfies Meta<typeof Theme>

export default meta
type Story = StoryObj<typeof meta>

export const GraphiteCompact: Story = {}

export const GraphiteComfortable: Story = {
  args: { density: 'comfortable' },
}

export const LightCompact: Story = {
  args: { mode: 'light' },
}

export const LightComfortable: Story = {
  args: { mode: 'light', density: 'comfortable' },
}
