import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Library from './Library.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Rules/Library',
  component: Library,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { hash: '#rules-profiles/rules', guard: noop },
} satisfies Meta<typeof Library>

export default meta
type Story = StoryObj<typeof meta>

export const Rules: Story = {}

export const Profiles: Story = {
  args: { hash: '#rules-profiles/profiles' },
}

export const Questions: Story = {
  args: { hash: '#rules-profiles/questions' },
}
