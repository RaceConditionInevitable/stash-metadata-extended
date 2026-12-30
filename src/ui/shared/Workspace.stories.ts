import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import WorkspaceHarness from '../../../.storybook/WorkspaceHarness.svelte'

const meta = {
  title: 'Shared/Workspace',
  component: WorkspaceHarness,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Responsive contextual workspace with mutually exclusive Filters and Inspector panels. Call show("Filters" | "Inspector") or close() through bind:this; panels dock at wide widths and overlay on narrower screens. Overlay panels trap keyboard focus and restore the opener on close or Escape.',
      },
    },
  },
  argTypes: {
    visible: { control: 'boolean' },
    expanded: { control: 'boolean' },
    initialPanel: {
      control: { type: 'select' },
      options: ['', 'Filters', 'Inspector'],
    },
    inspectorTitle: { control: 'text' },
  },
  args: {
    visible: true,
    expanded: false,
    initialPanel: '',
    inspectorTitle: 'Inspector',
  },
} satisfies Meta<typeof WorkspaceHarness>

export default meta
type Story = StoryObj<typeof meta>

export const BaseContent: Story = {}

export const InspectorOnly: Story = {
  args: { initialPanel: 'Inspector' },
}

export const Hidden: Story = {
  args: { visible: false },
}

export const ExpandedFilters: Story = {
  args: { expanded: true, initialPanel: 'Filters' },
}

export const OverlayKeyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = canvas.getByRole('button', { name: 'Open inspector' })
    trigger.focus()
    await userEvent.click(trigger)
    const panel = await canvas.findByRole('complementary', { name: 'Inspector' })
    expect(panel.getAttribute('data-layout')).toBe('overlay')
    expect(panel).toHaveFocus()
    const first = within(panel).getByRole('button', { name: 'Close workspace' })
    const note = within(panel).getByLabelText('Draft note')
    const customLink = within(panel).getByRole('link', { name: 'Custom tabbable link' })
    const last = within(panel).getByRole('button', { name: 'Open details' })
    customLink.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(last)
    await userEvent.tab()
    expect(document.activeElement).toBe(first)
    first.focus()
    await userEvent.tab({ shift: true })
    expect(document.activeElement).toBe(last)
    note.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(customLink)
    await userEvent.keyboard('{Escape}')
    expect(canvas.queryByRole('complementary', { name: 'Inspector' })).toBeNull()
    expect(trigger).toHaveFocus()
  },
}
