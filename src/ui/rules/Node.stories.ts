import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Node from './Node.svelte'
import type { Action, Expression } from '../../core/rules/config'
import {
  noop,
  sampleArtwork,
  sampleCategories,
  sampleDefinitions,
  sampleRuleConfig,
} from '../../../.storybook/storyFixtures'

const condition: Expression = { op: 'hasTag', target: 'current', tagKey: 'native:1' }
const action: Action = { type: 'require', questionId: 'roster' }

const meta = {
  title: 'Rules/Node',
  component: Node,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    config: { control: false },
    definitions: { control: false },
    categories: { control: false },
    artwork: { control: false },
    change: { control: false },
  },
  args: {
    value: condition,
    change: noop,
    config: sampleRuleConfig(),
    definitions: sampleDefinitions,
    categories: sampleCategories,
    artwork: sampleArtwork,
    action: false,
    embedded: false,
    scope: 'scene',
  },
} satisfies Meta<typeof Node>

export default meta
type Story = StoryObj<typeof meta>

export const Condition: Story = {}

export const CountCondition: Story = {
  args: {
    value: { op: 'count', entityType: 'character', comparison: 'gte', value: 1 },
  },
}

export const ActionNode: Story = {
  args: { value: action, action: true },
}

export const CategoryCondition: Story = {
  args: {
    value: {
      op: 'hasCategory',
      target: 'current',
      categoryId: 'accessories',
      includeDescendants: true,
    },
  },
}
