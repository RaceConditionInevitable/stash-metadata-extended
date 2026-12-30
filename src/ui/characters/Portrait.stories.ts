import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Portrait from './Portrait.svelte'
import { noop, sampleIdentifiedEntry, sampleUnknownEntry } from '../../../.storybook/storyFixtures'
import { STORY_PNG_BASE64, STORY_PNG_KEY } from '../../../.storybook/mockData'

function referenceFrameEntry() {
  const entry = sampleIdentifiedEntry()
  const look = { ...entry.look!, references: [{ assetId: STORY_PNG_KEY, timestamp: 1.5 }] }
  return { ...entry, look, variants: [look] }
}

const meta = {
  title: 'Characters/Portrait',
  component: Portrait,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: { entry: { control: false }, open: { control: false }, select: { control: false }, uploads: { control: false } },
  args: {
    entry: sampleUnknownEntry(),
    open: noop,
    select: noop,
  },
} satisfies Meta<typeof Portrait>

export default meta
type Story = StoryObj<typeof meta>

export const Unknown: Story = {}

export const IdentifiedAppearance: Story = {
  args: {
    entry: sampleIdentifiedEntry(),
    caption: 'Identified · 2 reviewed',
    selected: true,
  },
}

export const ReferenceFrame: Story = {
  args: {
    entry: referenceFrameEntry(),
    uploads: [{ key: STORY_PNG_KEY, data: STORY_PNG_BASE64 }],
    caption: 'Reference frame · contained at native aspect',
  },
}

export const ListMode: Story = {
  args: {
    entry: sampleIdentifiedEntry(),
    list: true,
    badge: 'Identified',
  },
}

export const SelectedListRow: Story = {
  args: {
    entry: sampleIdentifiedEntry(),
    list: true,
    selected: true,
    caption: 'Selected · 64px portrait well',
  },
}
