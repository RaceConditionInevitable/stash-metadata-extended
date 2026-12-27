import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Facts from './Facts.svelte'
import { sampleSceneDetail } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Facts',
  component: Facts,
  tags: ['autodocs'],
  parameters: { layout: 'padded', smxMock: { scenario: 'default' } },
  argTypes: { row: { control: false } },
  args: { row: sampleSceneDetail() },
} satisfies Meta<typeof Facts>

export default meta
type Story = StoryObj<typeof meta>

export const NoRelationships: Story = {}

export const MissingAssignment: Story = {
  args: { focusId: 'missing' },
}
