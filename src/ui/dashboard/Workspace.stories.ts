import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, within } from 'storybook/test'

import Workspace from './Workspace.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Dashboard/Workspace',
  component: Workspace,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default' } },
  args: { hash: '#dashboard', guard: noop },
} satisfies Meta<typeof Workspace>

export default meta
type Story = StoryObj<typeof meta>

export const Dashboard: Story = {
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Library review' })).toBeTruthy()
  },
}

export const Queue: Story = {
  args: { hash: '#queue?filter=all' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Tagging queue' })).toBeTruthy()
  },
}
