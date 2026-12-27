import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import Library from './Library.svelte'
import { noop } from '../../../.storybook/storyFixtures'
import type { MockScenario } from '../../../.storybook/mockData'

const parameters = (scenario: MockScenario = 'default') => ({ layout: 'fullscreen', smxMock: { scenario } }) as const

const meta = {
  title: 'Rules/Library',
  component: Library,
  tags: ['autodocs'],
  parameters: parameters(),
  args: { hash: '#rules-profiles/rules', guard: noop },
} satisfies Meta<typeof Library>

export default meta
type Story = StoryObj<typeof meta>

export const Rules: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Configuration', level: 1 })).toBeTruthy()
    expect(await canvas.findByText('r-glasses')).toBeTruthy()
    expect(await canvas.findByText('r-relations')).toBeTruthy()
  },
}

export const Profiles: Story = {
  args: { hash: '#rules-profiles/profiles' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('Quick Tagging')).toBeTruthy()
    expect(await canvas.findByText('Detailed Tagging')).toBeTruthy()
  },
}

export const Questions: Story = {
  args: { hash: '#rules-profiles/questions' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('eyewear')).toBeTruthy()
    await userEvent.type(canvas.getByRole('searchbox', { name: 'Search questions' }), 'hair')
    expect(await canvas.findByText('hair-color')).toBeTruthy()
    expect(canvas.queryByText('eyewear')).toBeNull()
  },
}

export const RuleDetail: Story = {
  args: { hash: '#rules-profiles/rules/r-glasses' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'r-glasses' })).toBeTruthy()
    await userEvent.click(canvas.getByRole('button', { name: 'Preview evaluator' }))
    expect(await canvas.findByText('Evaluator preview', { selector: 'h2' })).toBeTruthy()
  },
}

export const ProfileDetail: Story = {
  args: { hash: '#rules-profiles/profiles/quick' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Quick Tagging' })).toBeTruthy()
    expect(await canvas.findByText('Question sequence')).toBeTruthy()
  },
}

export const QuestionDetail: Story = {
  args: { hash: '#rules-profiles/questions/eyewear' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('Answer sources')).toBeTruthy()
    expect(await canvas.findByText('Question preview')).toBeTruthy()
  },
}

export const EmptyDataset: Story = {
  parameters: parameters('empty'),
  args: { hash: '#rules-profiles/rules' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('pair-required')).toBeTruthy()
  },
}

export const Loading: Story = {
  parameters: parameters('loading'),
}

export const ErrorState: Story = {
  parameters: parameters('error'),
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('alert')).toBeTruthy()
  },
}
