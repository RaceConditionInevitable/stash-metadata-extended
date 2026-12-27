import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, within } from 'storybook/test'

import Scenes from './Scenes.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Scenes',
  component: Scenes,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default' } },
  args: { hash: '#scenes', guard: noop },
} satisfies Meta<typeof Scenes>

export default meta
type Story = StoryObj<typeof meta>

export const Library: Story = {
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Night Signal')).toBeTruthy()
  },
}

export const GuidedTagger: Story = {
  args: { hash: '#guided-tagger' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Guided Tagger' })).toBeTruthy()
  },
}

export const SceneDetail: Story = {
  args: { hash: '#scenes/1' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Night Signal' })).toBeTruthy()
    expect(await canvas.findByRole('button', { name: 'Relationships' })).toBeTruthy()
  },
}

export const SceneEdit: Story = {
  args: { hash: '#scenes/1/edit' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Free-form editing' })).toBeTruthy()
  },
}

export const GuidedSceneEdit: Story = {
  args: { hash: '#guided-tagger/1' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Guided tagging' })).toBeTruthy()
  },
}

export const MissingScene: Story = {
  args: { hash: '#scenes/999' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Scene not found.')).toBeTruthy()
  },
}
