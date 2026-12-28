import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import Advanced from './Advanced.svelte'
import { blank } from '../../core/search'
import { sampleExpression } from '../../../.storybook/storyFixtures'

const meta = {
  title: 'Scenes/Advanced',
  component: Advanced,
  tags: ['autodocs'],
  parameters: { layout: 'padded', smxMock: { scenario: 'default' } },
  argTypes: { query: { control: false } },
  args: { query: blank() },
} satisfies Meta<typeof Advanced>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('No conditions added.')).toBeTruthy()
    expect(await canvas.findByText('Browse taxonomy')).toBeTruthy()
  },
}

export const WithCondition: Story = {
  args: { query: sampleExpression() },
}

export const AddConditionInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Browse taxonomy')
    const kind = canvas.getByLabelText('Condition')
    await userEvent.selectOptions(kind, 'gender')
    expect(await canvas.findByRole('combobox', { name: 'Gender' })).toBeTruthy()
  },
}

export const SongAnyRecordingInteraction: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Add condition' })
    const condition = canvasElement.querySelector<HTMLSelectElement>('.builder > label > select')!
    await userEvent.selectOptions(condition, 'song')
    const song = canvas.getByRole('combobox', { name: 'Song' })
    await userEvent.click(song)
    await userEvent.keyboard('Night')
    await canvas.findByRole('option', { name: /Night Signal/ })
    await userEvent.keyboard('{ArrowDown}{Enter}')
    const recording = await canvas.findByRole('combobox', { name: 'Recording (optional)' }) as HTMLInputElement
    expect(recording.value).toBe('Any recording')
    await userEvent.click(recording)
    expect((await canvas.findByRole('option', { name: 'Any recording' })).getAttribute('aria-selected')).toBe('true')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(recording.value).toBe('Radio Edit')
    await userEvent.click(canvas.getByRole('button', { name: 'Clear Recording (optional)' }))
    await waitFor(() => expect(recording.value).toBe('Any recording'))
    expect((canvas.getByRole('combobox', { name: 'Song' }) as HTMLInputElement).value).toContain('Night Signal')
    await userEvent.click(canvas.getByRole('button', { name: 'Clear Song' }))
    await waitFor(() => expect(canvas.queryByRole('combobox', { name: 'Recording (optional)' })).toBeNull())
    expect((canvas.getByRole('combobox', { name: 'Song' }) as HTMLInputElement).value).toBe('')
  },
}
