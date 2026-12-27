import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Advanced from './Advanced.svelte'
import { blank } from '../../core/search'
import { sampleExpression } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Advanced',
  component: Advanced,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { query: { control: false } },
  args: { query: blank() },
} satisfies Meta<typeof Advanced>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}

export const WithCondition: Story = {
  args: { query: sampleExpression() },
}
