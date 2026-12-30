import type { Meta, StoryObj } from '@storybook/svelte-vite'

import References from './References.svelte'
import { noop, sampleIdentifiedCharacter } from '../../../.storybook/storyFixtures'
import { STORY_PNG_BASE64, STORY_PNG_KEY } from '../../../.storybook/mockData'

const timestampOnly = {
  ...sampleIdentifiedCharacter,
  references: [{ timestamp: 1.5 }],
}

const framed = {
  ...sampleIdentifiedCharacter,
  references: [{ assetId: STORY_PNG_KEY, timestamp: 1.5 }],
}

const unknownReference = {
  ...sampleIdentifiedCharacter,
  references: [{ assetId: 'unsaved-reference', timestamp: 1.5 }],
}

const meta = {
  title: 'Scenes/References',
  component: References,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    item: { control: false },
    add: { control: false },
    remove: { control: false },
    working: { control: false },
  },
  args: {
    item: timestampOnly,
    uploads: [],
    editing: true,
    add: noop,
    remove: noop,
    working: noop,
  },
} satisfies Meta<typeof References>

export default meta
type Story = StoryObj<typeof meta>

export const Editing: Story = {}

export const Readonly: Story = {
  args: { editing: false },
}

export const FramedReference: Story = {
  args: {
    item: framed,
    uploads: [{ key: STORY_PNG_KEY, data: STORY_PNG_BASE64 }],
  },
}

export const UnknownImageReference: Story = {
  args: {
    item: unknownReference,
  },
}
