import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, within } from 'storybook/test'

import GlobalDetail from './GlobalDetail.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Characters/GlobalDetail',
  component: GlobalDetail,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default' } },
  args: { id: '1', edit: false, guard: noop },
} satisfies Meta<typeof GlobalDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Profile: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('heading', { name: 'Rin', level: 1 })).toBeTruthy()
    expect(await canvas.findByText('Rin', { selector: 'b' })).toBeTruthy()
  },
}

export const EditMode: Story = {
  args: { edit: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('button', { name: 'Review global changes' })).toBeTruthy()
    expect(await canvas.findByLabelText('Global name')).toBeTruthy()
  },
}

export const MissingCharacter: Story = {
  args: { id: '999' },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByText('This native performer no longer exists.')).toBeTruthy()
  },
}

export const ErrorState: Story = {
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'error' } },
  play: async ({ canvasElement }) => {
    expect(await within(canvasElement).findByRole('alert')).toBeTruthy()
  },
}
