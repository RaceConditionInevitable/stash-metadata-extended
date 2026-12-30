import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'
import { createRawSnippet } from 'svelte'

import Confirm from './Confirm.svelte'
import ConfirmHarness from '../../../.storybook/ConfirmHarness.svelte'

const body = (text: string) =>
  createRawSnippet(() => ({
    render: () => `<p style="margin:0;color:var(--sub)">${text}</p>`,
  }))

async function openDialog({ canvasElement }: { canvasElement: HTMLElement }) {
  const dialog = canvasElement.querySelector('dialog')
  if (!dialog || dialog.open) return
  if (typeof dialog.showModal === 'function') dialog.showModal()
  else dialog.setAttribute('open', '')
}

const meta = {
  title: 'Shared/Confirm',
  component: Confirm,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: {
    title: { control: 'text' },
    action: { control: 'text' },
    tone: {
      control: { type: 'select' },
      options: [undefined, 'success', 'danger'],
    },
    blocked: { control: 'boolean' },
    children: { control: false },
    confirm: { control: false },
    cancel: { control: false },
  },
  args: {
    title: 'Save scene changes?',
    action: 'Save changes',
    children: body('Review the changed fields and native links before saving to Stash.'),
    confirm: () => {},
    cancel: () => {},
  },
} satisfies Meta<typeof Confirm>

export default meta
type Story = StoryObj<typeof meta>

async function assertDialogOpen({ canvasElement }: { canvasElement: HTMLElement }) {
  const canvas = within(canvasElement)
  await openDialog({ canvasElement })
  expect(canvas.getByRole('heading', { name: /Save scene changes|Discard scene edits|Restore backup|Commit selected scenes/ })).toBeTruthy()
  expect(canvas.getByRole('button', { name: 'Cancel' })).toBeTruthy()
}

export const Default: Story = {
  play: async context => assertDialogOpen(context),
}

export const DangerTone: Story = {
  args: {
    title: 'Discard scene edits?',
    action: 'Discard edits',
    tone: 'danger',
    children: body('All unsaved changes and captured frames for this scene will be discarded.'),
  },
  play: assertDialogOpen,
}

export const SuccessTone: Story = {
  args: {
    title: 'Restore backup?',
    action: 'Restore',
    tone: 'success',
    children: body('The stopped development snapshot will replace the current lab data.'),
  },
  play: assertDialogOpen,
}

export const Blocked: Story = {
  args: {
    title: 'Commit selected scenes?',
    action: 'Commit selected scenes',
    blocked: true,
    children: body('Resolve the remaining native tag link choices before committing.'),
  },
  play: async ({ canvasElement }) => {
    await assertDialogOpen({ canvasElement })
    const button = within(canvasElement).getByRole('button', { name: 'Commit selected scenes' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
  },
}

export const CancelReturnsFocus: Story = {
  render: () => ({ Component: ConfirmHarness, props: { title: 'Discard scene edits?', action: 'Discard edits', tone: 'danger' as const, confirm: () => {} } }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const opener = canvas.getByRole('button', { name: 'Open confirmation' })
    await userEvent.click(opener)
    const dialog = canvasElement.querySelector('dialog')!
    expect(dialog.open).toBe(true)
    expect(within(dialog).getByRole('heading', { name: 'Discard scene edits?' })).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(opener)
    expect(canvas.getByTestId('confirm-result').textContent).toBe('cancelled')
  },
}
