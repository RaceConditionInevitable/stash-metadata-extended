import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Characters from './Characters.svelte'
import {
  noop,
  sampleContext,
  sampleSceneDoc,
} from '../../../.storybook/storyFixtures'

const people = [{ id: '1', name: 'SMX Ada', image_path: null, gender: 'FEMALE' }]

const meta = {
  title: 'Scenes/Characters',
  component: Characters,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    doc: { control: false },
    people: { control: false },
    uploads: { control: false },
    context: { control: false },
    working: { control: false },
  },
  args: {
    doc: sampleSceneDoc(),
    people,
    uploads: [],
    context: sampleContext(),
    editing: false,
    working: noop,
  },
} satisfies Meta<typeof Characters>

export default meta
type Story = StoryObj<typeof meta>

export const Readonly: Story = {}

export const Editing: Story = {
  args: { editing: true },
}
