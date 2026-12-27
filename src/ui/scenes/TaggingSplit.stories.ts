import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'

import TaggingSplit from './TaggingSplit.svelte'

const left = createRawSnippet(() => ({
  render: () => `<div style="display:grid;place-items:center;min-height:220px;background:var(--raised);border:1px solid var(--line)">Player and timeline</div>`,
}))

const right = createRawSnippet(() => ({
  render: () => `<div style="display:grid;gap:8px;padding:12px;background:var(--panel);border:1px solid var(--line)"><strong>Tagging workspace</strong><p style="margin:0;color:var(--sub)">Questionnaire, roster and review controls.</p><button type="button">Sample action</button></div>`,
}))

const meta = {
  title: 'Scenes/TaggingSplit',
  component: TaggingSplit,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: { left: { control: false }, right: { control: false } },
  args: { left, right },
} satisfies Meta<typeof TaggingSplit>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
