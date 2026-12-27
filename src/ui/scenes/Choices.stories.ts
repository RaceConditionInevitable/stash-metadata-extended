import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import Choices from './Choices.svelte'
import { noop } from '../../../.storybook/storyFixtures'
import type { MockScenario } from '../../../.storybook/mockData'

const parameters = (scenario: MockScenario = 'default') => ({ layout: 'padded', smxMock: { scenario } }) as const

const meta = {
  title: 'Scenes/Choices',
  component: Choices,
  tags: ['autodocs'],
  parameters: parameters(),
  argTypes: { pick: { control: false } },
  args: { kind: 'performers', selected: [], pick: noop, present: [] },
} satisfies Meta<typeof Choices>

export default meta
type Story = StoryObj<typeof meta>

export const Performers: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('button', { name: 'Akira' })).toBeTruthy()
  },
}

export const Tags: Story = {
  args: { kind: 'tags' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.type(canvas.getByRole('searchbox', { name: 'Search Native tags' }), 'Glasses')
    expect(await canvas.findByRole('button', { name: 'Glasses · #1' })).toBeTruthy()
  },
}

export const Loading: Story = {
  parameters: parameters('loading'),
}

export const ErrorState: Story = {
  parameters: parameters('error'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('Cannot load choices.')).toBeTruthy()
  },
}
