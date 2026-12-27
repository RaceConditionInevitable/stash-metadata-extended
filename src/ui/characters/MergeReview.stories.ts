import type { Meta, StoryObj } from '@storybook/svelte-vite'

import MergeReview from './MergeReview.svelte'
import { noop, sampleContext, sampleSceneDoc } from '../../../.storybook/storyFixtures'

const doc = sampleSceneDoc()
doc.characters = [
  { id: 'char-a', label: 'Ada lead', identityStatus: 'identified', performerId: '1' },
  { id: 'char-b', label: 'Unknown 2', identityStatus: 'unknown', performerId: null },
]
doc.appearances = [
  ...doc.appearances,
  { id: 'look-b', characterId: 'char-b', label: 'Alternate', intervals: [], timing: 'unknown' },
]

const meta = {
  title: 'Characters/MergeReview',
  component: MergeReview,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { doc: { control: false }, context: { control: false }, people: { control: false } },
  args: {
    doc,
    context: sampleContext(),
    people: [],
    source: 'char-b',
    destination: 'char-a',
    stage: noop,
    cancel: noop,
  },
} satisfies Meta<typeof MergeReview>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
