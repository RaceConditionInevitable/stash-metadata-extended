import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import Advanced from './Advanced.svelte'
import { blank } from '../../core/search'
import { sampleExpression } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Advanced',
  component: Advanced,
  tags: ['autodocs'],
  parameters: { layout: 'padded', smxMock: { scenario: 'default' } },
  argTypes: { query: { control: false } },
  args: { query: blank() },
} satisfies Meta<typeof Advanced>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('No conditions added.')).toBeTruthy()
    expect(await canvas.findByText('Browse taxonomy')).toBeTruthy()
  },
}

export const WithCondition: Story = {
  args: { query: sampleExpression() },
}

export const AddConditionInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Browse taxonomy')
    const kind = canvas.getByLabelText('Condition')
    await userEvent.selectOptions(kind, 'gender')
    expect(await canvas.findByRole('combobox', { name: 'Gender' })).toBeTruthy()
  },
}
