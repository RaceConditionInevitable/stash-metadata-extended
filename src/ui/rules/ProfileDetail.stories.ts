import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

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

export const Quick: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Quick', level: 2 })).toBeTruthy()
    expect(canvas.getByRole('heading', { name: 'Question sequence' })).toBeTruthy()
    const disclosure = canvas.getByText('Profile settings and active rules').closest('details')!
    expect(disclosure.open).toBe(false)
    await userEvent.click(canvas.getByText('Profile settings and active rules'))
    expect(disclosure.open).toBe(true)
    expect(canvas.getByLabelText('Profile name')).toBeTruthy()
  },
}

export const AttachQuestionDialog: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const opener = canvas.getByRole('button', { name: '+ Question' })
    await userEvent.click(opener)
    const dialog = canvasElement.querySelector('dialog')!
    expect(dialog.open).toBe(true)
    expect(within(dialog).getByRole('searchbox', { name: 'Find a question' })).toBeTruthy()
    expect(dialog.querySelectorAll('input[type=radio]').length).toBeGreaterThan(0)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(opener)
  },
}

export const Detailed: Story = {
  args: {
    profile: detailedConfig.profiles.find(profile => profile.id === 'detailed')!,
    config: detailedConfig,
  },
}
