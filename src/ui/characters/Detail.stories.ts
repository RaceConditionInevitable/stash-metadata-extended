import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, within } from 'storybook/test'

import Detail from './Detail.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Characters/Detail',
  component: Detail,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default' } },
  args: { hash: '#characters/1/char-a', guard: noop },
} satisfies Meta<typeof Detail>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Rin', level: 1 })).toBeTruthy()
    expect(await canvas.findByRole('heading', { name: 'Relationships' })).toBeTruthy()
  },
}

export const Appearance: Story = {
  args: { hash: '#characters/1/char-a/appearances/app-a1' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Normal', level: 1 })).toBeTruthy()
  },
}

export const UnknownCharacter: Story = {
  args: { hash: '#characters/1/char-u' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('Local unknown · Unknown #1')).toBeTruthy()
    expect(await canvas.findByRole('button', { name: 'Identify' })).toBeTruthy()
  },
}

export const MissingCharacter: Story = {
  args: { hash: '#characters/1/missing' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Character or appearance not found in this scene.')).toBeTruthy()
  },
}

export const InvalidRoute: Story = {
  args: { hash: '#characters/invalid' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Character or appearance not found in this scene.')).toBeTruthy()
  },
}

export const ErrorState: Story = {
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'error' } },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('alert')).toBeTruthy()
  },
}
