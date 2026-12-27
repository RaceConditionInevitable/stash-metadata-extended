import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Soundtrack from './Soundtrack.svelte'
import { noop, sampleSceneDoc } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Soundtrack',
  component: Soundtrack,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { doc: { control: false }, edit: { control: false } },
  args: {
    doc: sampleSceneDoc(),
    edit: noop,
    duration: 3,
    position: 0,
    nativeTags: [{ id: '1', name: 'SMX Action' }],
  },
} satisfies Meta<typeof Soundtrack>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Summary: Story = {
  args: { summary: true },
}

export const Empty: Story = {
  args: { doc: { ...sampleSceneDoc(), songUsages: [] } },
}
