import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, within } from 'storybook/test'

import Detail from './Detail.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Detail',
  component: Detail,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default' } },
  args: { id: '1', guard: noop },
} satisfies Meta<typeof Detail>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Night Signal' })).toBeTruthy()
    expect(await canvas.findByText('Glasses')).toBeTruthy()
  },
}

export const GuidedMode: Story = {
  args: { mode: 'guided' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Guided tagging' })).toBeTruthy()
  },
}

export const EditMode: Story = {
  args: { mode: 'edit', focusId: 'characters' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Free-form editing' })).toBeTruthy()
  },
}

export const MissingScene: Story = {
  args: { id: '999' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Scene not found.')).toBeTruthy()
  },
}

export const ErrorState: Story = {
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'error' } },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Could not load scene.')).toBeTruthy()
  },
}
