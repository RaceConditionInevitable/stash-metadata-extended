import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Detail from './Detail.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Characters/Detail',
  component: Detail,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { hash: '#characters/1/char-a', guard: noop },
} satisfies Meta<typeof Detail>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const InvalidRoute: Story = {
  args: { hash: '#characters/invalid' },
}
