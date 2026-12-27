import type { Meta, StoryObj } from '@storybook/svelte-vite'

import SignatureTabs from './SignatureTabs.svelte'
import { appearanceSignature, noop, sceneSignature } from '../../../.storybook/storyFixtures'

const signatures = [structuredClone(appearanceSignature), structuredClone(sceneSignature)]

const meta = {
  title: 'Taxonomy/SignatureTabs',
  component: SignatureTabs,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { signatures: { control: false }, add: { control: false } },
  args: { signatures, selected: 0 },
} satisfies Meta<typeof SignatureTabs>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithAddAction: Story = {
  args: { add: noop, selected: 1 },
}
