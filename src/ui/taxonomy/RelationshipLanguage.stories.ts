import type { Meta, StoryObj } from '@storybook/svelte-vite'

import RelationshipLanguage from './RelationshipLanguage.svelte'
import { appearanceSignature, sceneSignature } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Taxonomy/RelationshipLanguage',
  component: RelationshipLanguage,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { signature: { control: false } },
  args: {
    signature: structuredClone(appearanceSignature),
    tag: 'Glasses',
    editing: true,
  },
} satisfies Meta<typeof RelationshipLanguage>

export default meta
type Story = StoryObj<typeof meta>

export const Editable: Story = {}

export const Readonly: Story = {
  args: { editing: false },
}

export const SceneSignature: Story = {
  args: { signature: structuredClone(sceneSignature) },
}
