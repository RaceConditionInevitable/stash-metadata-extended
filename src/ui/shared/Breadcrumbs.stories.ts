import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Breadcrumbs from './Breadcrumbs.svelte'

const meta = {
  title: 'Shared/Breadcrumbs',
  component: Breadcrumbs,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    ancestors: { control: 'object' },
    current: { control: 'text' },
  },
  args: {
    ancestors: [
      { label: 'Scenes', href: '#scenes' },
      { label: 'Night Signal', href: '#scenes/1' },
    ],
    current: 'Scene details',
  },
} satisfies Meta<typeof Breadcrumbs>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const BackToResults: Story = {
  args: {
    ancestors: [
      { label: 'Scenes', href: '#scenes', back: true },
      { label: 'Night Signal', href: '#scenes/1' },
      { label: 'Soundtrack', href: '#scenes/1/soundtrack', back: () => {} },
    ],
    current: 'Edit soundtrack',
  },
}

export const SingleAncestor: Story = {
  args: {
    ancestors: [{ label: 'Characters', href: '#characters' }],
    current: 'SMX Ada',
  },
}
