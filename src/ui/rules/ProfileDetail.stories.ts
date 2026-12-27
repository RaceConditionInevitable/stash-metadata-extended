import type { Meta, StoryObj } from '@storybook/svelte-vite'

import ProfileDetail from './ProfileDetail.svelte'
import { sampleRuleConfig } from '../../../.storybook/storyFixtures'

const quickConfig = sampleRuleConfig()
const detailedConfig = sampleRuleConfig()

const meta = {
  title: 'Rules/ProfileDetail',
  component: ProfileDetail,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: { config: { control: false } },
  args: {
    profile: quickConfig.profiles[0],
    config: quickConfig,
  },
} satisfies Meta<typeof ProfileDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Quick: Story = {}

export const Detailed: Story = {
  args: {
    profile: detailedConfig.profiles.find(profile => profile.id === 'detailed')!,
    config: detailedConfig,
  },
}
