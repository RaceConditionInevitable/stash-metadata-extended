import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'

import Confirm from './Confirm.svelte'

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

export const Default: Story = {
  play: openDialog,
}

export const DangerTone: Story = {
  args: {
    title: 'Discard scene edits?',
    action: 'Discard edits',
    tone: 'danger',
    children: body('All unsaved changes and captured frames for this scene will be discarded.'),
  },
  play: openDialog,
}

export const SuccessTone: Story = {
  args: {
    title: 'Restore backup?',
    action: 'Restore',
    tone: 'success',
    children: body('The stopped development snapshot will replace the current lab data.'),
  },
  play: openDialog,
}

export const Blocked: Story = {
  args: {
    title: 'Commit selected scenes?',
    action: 'Commit selected scenes',
    blocked: true,
    children: body('Resolve the remaining native tag link choices before committing.'),
  },
  play: openDialog,
}
