import type { Meta, StoryObj } from '@storybook/svelte-vite'

import GlobalDetail from './GlobalDetail.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Characters/GlobalDetail',
  component: GlobalDetail,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { id: '1', edit: false, guard: noop },
} satisfies Meta<typeof GlobalDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Profile: Story = {}

export const EditMode: Story = {
  args: { edit: true },
}
