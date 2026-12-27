import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Detail from './Detail.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Detail',
  component: Detail,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { id: '1', guard: noop },
} satisfies Meta<typeof Detail>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const GuidedMode: Story = {
  args: { mode: 'guided' },
}
