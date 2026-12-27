import type { Meta, StoryObj } from '@storybook/svelte-vite'

import CreatePerformer from './CreatePerformer.svelte'
import { noop, sampleUnknownCharacter } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Characters/CreatePerformer',
  component: CreatePerformer,
  tags: ['autodocs'],
  parameters: { layout: 'padded', smxMock: { scenario: 'default' } },
  args: {
    scene: '1',
    file: '1',
    occurrence: sampleUnknownCharacter,
    pick: noop,
    cancel: noop,
    working: noop,
  },
} satisfies Meta<typeof CreatePerformer>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithOccurrenceNotes: Story = {
  args: {
    occurrence: { ...sampleUnknownCharacter, notes: 'Wears glasses in the opening shot.' },
  },
}
