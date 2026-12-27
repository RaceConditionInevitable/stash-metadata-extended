import type { Meta, StoryObj } from '@storybook/svelte-vite'

import QuestionStrip from './QuestionStrip.svelte'
import type { Step } from '../../core/questionnaire'
import { noop } from '../../../.storybook/storyFixtures'

const steps: Step[] = [
  {
    id: 'roster',
    kind: 'roster',
    key: 'roster|scene|1',
    entity: { type: 'scene', id: '1' },
    label: 'Night Signal',
    hidden: false,
    options: [],
  },
  {
    id: 'appearance',
    kind: 'review',
    key: 'appearance|appearance|look-a',
    entity: { type: 'appearance', id: 'look-a' },
    label: 'Default',
    hidden: false,
    options: [],
    answer: {
      questionId: 'appearance',
      entity: { type: 'appearance', id: 'look-a' },
      status: 'answered',
      excludedTagKeys: [],
      explicitNone: false,
    },
  },
  {
    id: 'scene',
    kind: 'review',
    key: 'scene|scene|1',
    entity: { type: 'scene', id: '1' },
    label: 'Night Signal',
    hidden: false,
    options: [],
    answer: {
      questionId: 'scene',
      entity: { type: 'scene', id: '1' },
      status: 'reviewed-unknown',
    },
  },
]

const meta = {
  title: 'Scenes/QuestionStrip',
  component: QuestionStrip,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { steps: { control: false }, select: { control: false } },
  args: { steps, index: 1, select: noop },
} satisfies Meta<typeof QuestionStrip>

export default meta
type Story = StoryObj<typeof meta>

export const MiddleStep: Story = {}

export const FirstStep: Story = {
  args: { index: 0 },
}

export const LastStep: Story = {
  args: { index: 2 },
}
