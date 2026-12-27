import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Signatures from './Signatures.svelte'
import { appearanceSignature, sceneSignature } from '../../../.storybook/storyFixtures'

const signatures = () => [structuredClone(appearanceSignature), structuredClone(sceneSignature)]

const meta = {
  title: 'Taxonomy/Signatures',
  component: Signatures,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { values: { control: false } },
  args: {
    values: signatures(),
    selected: 0,
    editing: true,
  },
} satisfies Meta<typeof Signatures>

export default meta
type Story = StoryObj<typeof meta>

export const Editing: Story = {}

export const Readonly: Story = {
  args: { values: signatures(), editing: false },
}

export const SecondSignature: Story = {
  args: { values: signatures(), selected: 1 },
}
