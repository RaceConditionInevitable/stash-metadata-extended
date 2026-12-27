import type { Meta, StoryObj } from '@storybook/svelte-vite'

import QuestionDetail from './QuestionDetail.svelte'
import type { RuleConfig } from '../../core/rules/config'
import {
  noop,
  sampleRuleConfig,
  sampleRuleLibrary,
} from '../../../.storybook/storyFixtures'

const config = sampleRuleConfig()
const tagQuestion: RuleConfig['questions'][number] = {
  id: 'appearance-accessories',
  name: 'Visible accessories',
  label: 'Which accessories are visible?',
  context: 'appearance',
  kind: 'tag-selection',
  categoryId: 'accessories',
  includeDescendants: true,
  tagKeys: ['native:1'],
  closedWorld: false,
  defaultVisible: true,
}

const meta = {
  title: 'Rules/QuestionDetail',
  component: QuestionDetail,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    config: { control: false },
    library: { control: false },
    duplicate: { control: false },
  },
  args: {
    question: tagQuestion,
    config,
    library: sampleRuleLibrary(),
    saved: false,
    duplicate: noop,
  },
} satisfies Meta<typeof QuestionDetail>

export default meta
type Story = StoryObj<typeof meta>

export const TagSelection: Story = {}

export const SavedReviewQuestion: Story = {
  args: {
    question: config.questions.find(question => question.id === 'appearance')!,
    saved: true,
  },
}
