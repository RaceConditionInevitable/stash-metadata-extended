import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { createRawSnippet } from 'svelte'

import TemplateEditor from './TemplateEditor.svelte'
import { noop } from '../../../.storybook/storyFixtures'

const tokens = [
  { label: 'Tag name', token: '{smx:tag}' },
  { label: 'Subject', token: '{smx:role:subject}' },
]

const controls = createRawSnippet(() => ({
  render: () => `<button type="button" style="padding:4px 8px">Preview from subject</button>`,
}))

const meta = {
  title: 'Taxonomy/TemplateEditor',
  component: TemplateEditor,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    tokens: { control: false },
    roles: { control: false },
    change: { control: false },
    controls: { control: false },
  },
  args: {
    label: 'Default description',
    value: '{smx:role:subject} wears {smx:tag}',
    tokens,
    roles: new Set(['subject']),
    change: noop,
    preview: 'Ada wears Glasses',
    fallback: 'Uses tag and role summary',
    readonly: false,
  },
} satisfies Meta<typeof TemplateEditor>

export default meta
type Story = StoryObj<typeof meta>

export const Editable: Story = {}

export const WithControls: Story = {
  args: { controls },
}

export const Readonly: Story = {
  args: { readonly: true },
}

export const InvalidTemplate: Story = {
  args: { value: '{smx:role:missing} at {{broken}}' },
}
