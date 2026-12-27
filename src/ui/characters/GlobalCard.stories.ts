import type { Meta, StoryObj } from '@storybook/svelte-vite'

import GlobalCard from './GlobalCard.svelte'
import { noop, samplePerformer } from '../../../.storybook/storyFixtures'

const person = samplePerformer()

const meta = {
  title: 'Characters/GlobalCard',
  component: GlobalCard,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: { person: { control: false }, open: { control: false }, select: { control: false } },
  args: {
    person,
    meta: '2 native scenes · 3 appearances',
    open: noop,
    select: noop,
  },
} satisfies Meta<typeof GlobalCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const SelectedList: Story = {
  args: { list: true, selected: true },
}
