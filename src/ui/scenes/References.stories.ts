import type { Meta, StoryObj } from '@storybook/svelte-vite'

import References from './References.svelte'
import { noop, sampleIdentifiedCharacter } from '../../../.storybook/storyFixtures'

const item = {
  ...sampleIdentifiedCharacter,
  references: [{ timestamp: 1.5 }],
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
    item,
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
