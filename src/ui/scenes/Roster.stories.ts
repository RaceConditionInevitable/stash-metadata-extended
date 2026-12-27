import type { Meta, StoryObj } from '@storybook/svelte-vite'

import RosterComponent from './Roster.svelte'
import { noop, sampleSceneDoc } from '../../../.storybook/storyFixtures'

const doc = sampleSceneDoc()
const people = [{ id: '1', name: 'SMX Ada', image_path: null, gender: 'FEMALE' }]

const meta = {
  title: 'Scenes/Roster',
  component: RosterComponent,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    doc: { control: false },
    stored: { control: false },
    native: { control: false },
    people: { control: false },
    uploads: { control: false },
    select: { control: false },
    open: { control: false },
    add: { control: false },
    adopt: { control: false },
    adoptAll: { control: false },
  },
  args: {
    doc,
    stored: doc,
    native: [],
    people,
    uploads: [],
    select: noop,
    open: noop,
    add: noop,
    adopt: noop,
    adoptAll: noop,
  },
} satisfies Meta<typeof RosterComponent>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Overview: Story = {
  args: { overview: true },
}

export const Empty: Story = {
  args: {
    doc: { ...doc, characters: [], appearances: [] },
    stored: { ...doc, characters: [], appearances: [] },
  },
}
