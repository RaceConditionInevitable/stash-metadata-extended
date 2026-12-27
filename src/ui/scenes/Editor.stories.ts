import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'

import Editor from './Editor.svelte'
import { noop, sampleSceneDetail } from '../../../.storybook/storyFixtures'

const player = createRawSnippet(() => ({
  render: () => `<div style="display:grid;place-items:center;aspect-ratio:16/9;background:var(--raised);color:var(--sub)">Player slot</div>`,
}))

const meta = {
  title: 'Scenes/Editor',
  component: Editor,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default' } },
  argTypes: {
    row: { control: false },
    update: { control: false },
    guard: { control: false },
    player: { control: false },
  },
  args: {
    row: sampleSceneDetail(),
    primary: true,
    update: noop,
    guard: noop,
    player,
  },
} satisfies Meta<typeof Editor>

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}
