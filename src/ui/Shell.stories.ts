import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, within } from 'storybook/test'

import Shell from './Shell.svelte'
import type { MockScenario } from '../../.storybook/mockData'

const route = (hash: string, scenario: MockScenario = 'default') => ({
  beforeEach: () => {
    window.history.replaceState(null, '', hash)
  },
  parameters: { layout: 'fullscreen', smxMock: { scenario } },
})

const meta = {
  title: 'Shell/Shell',
  component: Shell,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default' } },
  args: {},
} satisfies Meta<typeof Shell>

export default meta
type Story = StoryObj<typeof meta>

export const Dashboard: Story = {
  ...route('#dashboard?profile=quick'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Library review' })).toBeTruthy()
  },
}

export const Scenes: Story = {
  ...route('#scenes'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Scenes', level: 1 })).toBeTruthy()
  },
}

export const Characters: Story = {
  ...route('#characters'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Characters', level: 1 })).toBeTruthy()
  },
}

export const Taxonomy: Story = {
  ...route('#all-tags'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'All Tags', level: 1 })).toBeTruthy()
  },
}

export const Songs: Story = {
  ...route('#songs'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Songs', level: 1 })).toBeTruthy()
  },
}

export const Queue: Story = {
  ...route('#queue?filter=pending&profile=quick'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Tagging queue', level: 1 })).toBeTruthy()
  },
}

export const Administration: Story = {
  ...route('#rules-profiles/rules'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Configuration', level: 1 })).toBeTruthy()
  },
}

export const Settings: Story = {
  ...route('#settings'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Settings', level: 1 })).toBeTruthy()
  },
}

export const GuidedTagger: Story = {
  ...route('#guided-tagger'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Guided Tagger', level: 1 })).toBeTruthy()
  },
}

export const SceneDetail: Story = {
  ...route('#scenes/1'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('heading', { name: 'Night Signal', level: 1 })).toBeTruthy()
  },
}

export const ErrorState: Story = {
  ...route('#settings', 'error'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText(/Preferences unavailable:/)).toBeTruthy()
  },
}
