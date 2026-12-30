import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import Settings from './Settings.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Settings/Settings',
  component: Settings,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default' } },
  args: { guard: noop },
} satisfies Meta<typeof Settings>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Settings' })).toBeTruthy()
    expect(await canvas.findByRole('option', { name: 'Detailed Tagging' })).toBeTruthy()
  },
}

export const Interaction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('option', { name: 'Detailed Tagging' })
    const profile = canvas.getByRole('combobox', { name: 'Profile' })
    await userEvent.selectOptions(profile, 'detailed')
    const save = canvas.getByRole('button', { name: 'Save preferences' })
    expect((save as HTMLButtonElement).disabled).toBe(false)
    await userEvent.click(save)
    expect(await canvas.findByText('Preferences saved and verified.')).toBeTruthy()
  },
}

export const CancelKeepsSavedValues: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('option', { name: 'Detailed Tagging' })
    const profile = canvas.getByRole('combobox', { name: 'Profile' }) as HTMLSelectElement
    const save = canvas.getByRole('button', { name: 'Save preferences' }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    await userEvent.selectOptions(profile, 'detailed')
    expect(save.disabled).toBe(false)
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel changes' }))
    const dialog = await canvas.findByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Discard changes' }))
    expect((canvas.getByRole('combobox', { name: 'Profile' }) as HTMLSelectElement).value).toBe('quick')
    expect(save.disabled).toBe(true)
    expect(await canvas.findByText('Changes discarded.')).toBeTruthy()
  },
}

export const LoadingProfiles: Story = {
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default', fail: 'Operation:rules.read' } },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText(/Profiles unavailable:/)).toBeTruthy()
  },
}

export const ErrorState: Story = {
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'error' } },
}
