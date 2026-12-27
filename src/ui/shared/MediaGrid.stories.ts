import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'

import MediaGrid from './MediaGrid.svelte'
import { cover } from './covers'

function cards(kind: 'scene' | 'character', count = 6) {
  return createRawSnippet(() => ({
    render: () => `<div style="display:contents">${Array.from({ length: count }, (_, index) => {
      const label = (kind === 'scene' ? 'Scene ' : 'Character ') + String(index + 1).padStart(2, '0')
      const image = cover(kind, `${kind}-${index + 1}`)
      return `<article style="min-width:0"><img src="${image}" alt="" style="display:block;width:100%;height:auto" /><b style="display:block;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${label}</b><small style="color:var(--sub)">Sample metadata · ${index + 1}</small></article>`
    }).join('')}</div>`,
  }))
}

function listRows(count = 4) {
  return createRawSnippet(() => ({
    render: () => `<div style="display:contents">${Array.from({ length: count }, (_, index) => `<article style="display:flex;align-items:center;gap:12px;padding:6px 0;border-bottom:1px solid var(--line);min-width:0"><img src="${cover('scene', `list-${index + 1}`)}" alt="" style="width:64px;height:36px;object-fit:cover;flex:none" /><span style="min-width:0"><b style="display:block;color:var(--ink)">List row ${index + 1}</b><small style="color:var(--sub)">Metadata Band · 2 recordings</small></span></article>`).join('')}</div>`,
  }))
}

const meta = {
  title: 'Shared/MediaGrid',
  component: MediaGrid,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    size: { control: { type: 'range', min: 100, max: 460, step: 10 } },
    list: { control: 'boolean' },
    children: { control: false },
  },
  args: {
    size: 260,
    list: false,
    children: cards('scene'),
  },
} satisfies Meta<typeof MediaGrid>

export default meta
type Story = StoryObj<typeof meta>

export const Grid: Story = {
  args: { size: 260, children: cards('scene') },
}

export const SmallGrid: Story = {
  args: { size: 170, children: cards('character') },
}

export const List: Story = {
  args: { size: 260, list: true, children: listRows() },
}
