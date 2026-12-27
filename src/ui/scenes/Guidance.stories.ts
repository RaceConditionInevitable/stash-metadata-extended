import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Guidance from './Guidance.svelte'
import { questionnaire, type Profile } from '../../core/questionnaire'
import type { EditSession } from '../../adapters/stash/sceneEdit'
import {
  noop,
  sampleCategories,
  sampleContext,
  sampleRuleConfig,
  sampleSceneDoc,
} from '../../../.storybook/storyFixtures'

const draft = sampleSceneDoc()
const context = sampleContext()
const config = sampleRuleConfig()
const plan = questionnaire(draft, context, 'quick', config, [], true, [])
const session = {
  draft,
  context,
  artwork: new Map(),
  knownPeople: [],
  mappings: [],
  metadata: { title: 'Night Signal', date: null, director: '', code: '', rating100: null, organized: false, details: '', urls: [] },
} as unknown as EditSession

const meta = {
  title: 'Scenes/Guidance',
  component: Guidance,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    session: { control: false },
    plan: { control: false },
    categories: { control: false },
    review: { control: false },
  },
  args: {
    session,
    plan,
    cursor: plan.visible[0]?.key ?? '',
    profile: 'quick' as Profile,
    guided: true,
    categories: sampleCategories,
    review: noop,
  },
} satisfies Meta<typeof Guidance>

export default meta
type Story = StoryObj<typeof meta>

export const QuickGuided: Story = {}

export const DetailedGuided: Story = {
  args: {
    plan: questionnaire(draft, context, 'detailed', config, [], true, []),
    profile: 'detailed',
    cursor: '',
  },
}
