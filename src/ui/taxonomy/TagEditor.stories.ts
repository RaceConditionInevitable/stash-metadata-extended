import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import TagEditor from './TagEditor.svelte'
import {
  noop,
  sampleCategories,
  sampleSnapshot,
  sampleTag,
} from '../../../.storybook/storyFixtures'

const instance = sampleSnapshot().registry.instanceId!

const meta = {
  title: 'Taxonomy/TagEditor',
  component: TagEditor,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default' } },
  argTypes: {
    tag: { control: false },
    categories: { control: false },
    review: { control: false },
    guard: { control: false },
    trail: { control: false },
  },
  args: {
    categories: sampleCategories,
    instance,
    review: noop,
    cancel: '#all-tags',
    primary: 'accessories',
    guard: noop,
  },
} satisfies Meta<typeof TagEditor>

export default meta
type Story = StoryObj<typeof meta>

const editableTag = () => ({
  ...sampleTag(),
  trail: (id: string) => id === 'accessories' ? [sampleCategories[0], sampleCategories[2]] : [],
  parents: [],
  editLink: '#all-tags/edit/1',
  initialEdit: true,
})

export const NewTag: Story = {}

export const ExistingTag: Story = {
  args: {
    tag: sampleTag(),
    trail: (id: string) => id === 'accessories' ? [sampleCategories[0], sampleCategories[2]] : [],
    parents: [],
    editLink: '#all-tags/edit/1',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('Aliases · Spectacles')).toBeTruthy()
    expect(await canvas.findByRole('link', { name: 'Edit tag' })).toBeTruthy()
  },
}

export const AssignmentSignatures: Story = {
  args: { tag: sampleTag(), ...editableTag() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Glasses', level: 1 })
    await userEvent.click(canvas.getByRole('button', { name: 'Assignment definition' }))
    const list = await canvas.findByRole('tablist', { name: 'Assignment signatures' })
    let tabs = within(list).getAllByRole('tab')
    expect(tabs.map(tab => tab.textContent)).toEqual(['Subject', 'Target'])
    expect(tabs[0].getAttribute('aria-selected')).toBe('true')
    expect(canvas.getByRole('tabpanel').textContent).toContain('Assignment structure')

    tabs[0].focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(tabs[1].getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(tabs[1])
    expect(canvas.getByText('Slot 1 · target')).toBeTruthy()

    const add = canvas.getByRole('button', { name: '+ Signature' })
    const listBox = list.getBoundingClientRect(), addBox = add.getBoundingClientRect()
    expect(Math.abs(listBox.height - addBox.height)).toBeLessThanOrEqual(1)
    await userEvent.click(add)
    let dialog = await canvas.findByRole('dialog', { name: 'Add assignment signature' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Group' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add signature' }))
    tabs = canvas.getAllByRole('tab')
    expect(tabs).toHaveLength(3)
    expect(tabs[2].textContent).toBe('Participants')
    expect(tabs[2].getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(add)

    await userEvent.click(canvas.getByText('Advanced signature constraints'))
    await userEvent.click(canvas.getByRole('button', { name: 'Remove signature' }))
    dialog = await canvas.findByRole('dialog', { name: 'Remove signature from draft?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(document.activeElement).toBe(canvas.getByRole('button', { name: 'Remove signature' }))

    await userEvent.click(canvas.getByRole('button', { name: 'Remove signature' }))
    dialog = await canvas.findByRole('dialog', { name: 'Remove signature from draft?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove signature' }))
    await new Promise(resolve => setTimeout(resolve, 0))
    tabs = canvas.getAllByRole('tab')
    expect(tabs.map(tab => tab.textContent)).toEqual(['Subject', 'Target'])
    expect(tabs[1].getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(tabs[1])

    await userEvent.click(canvas.getByRole('button', { name: '+ Signature' }))
    dialog = await canvas.findByRole('dialog', { name: 'Add assignment signature' })
    expect(within(dialog).getByRole('button', { name: 'Group' }).getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(document.activeElement).toBe(canvas.getByRole('button', { name: '+ Signature' }))

    await userEvent.click(canvas.getByText('Advanced signature constraints'))
    const signatureId = canvas.getByLabelText('Signature ID') as HTMLInputElement
    await userEvent.clear(signatureId)
    await userEvent.type(signatureId, 'subject')
    await userEvent.click(canvas.getByRole('tab', { name: 'Subject' }))
    expect(canvas.getByRole('tab', { name: 'Subject' }).getAttribute('aria-selected')).toBe('true')
    await userEvent.click(canvas.getByRole('button', { name: 'Relationship language' }))
    expect(canvas.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Subject', 'Target'])
    expect(canvas.getByRole('tab', { name: 'Subject' }).getAttribute('aria-selected')).toBe('true')
    expect(canvas.getByRole('tabpanel').textContent).toContain('Assignment language')
    await userEvent.click(canvas.getByRole('button', { name: 'Assignment definition' }))
    expect(canvas.getByRole('tab', { name: 'Subject' }).getAttribute('aria-selected')).toBe('true')
    await userEvent.click(canvas.getByRole('tab', { name: 'Target' }))
    await userEvent.click(canvas.getByText('Advanced signature constraints'))
    expect((canvas.getByLabelText('Signature ID') as HTMLInputElement).value).toBe('subject')
  },
}

export const MissingDefinition: Story = {
  args: { tag: { ...sampleTag(), extension: null }, ...editableTag() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Glasses', level: 1 })
    await userEvent.click(canvas.getByRole('button', { name: 'Assignment definition' }))
    expect(canvas.queryByRole('tablist')).toBeNull()
    expect(canvas.getByText('This native tag does not have an assignment definition yet.')).toBeTruthy()
    await userEvent.click(canvas.getByRole('button', { name: 'Configure assignment' }))
    const list = await canvas.findByRole('tablist', { name: 'Assignment signatures' })
    expect(within(list).getAllByRole('tab')).toHaveLength(1)
    expect(canvas.getAllByRole('tab')[0].getAttribute('aria-selected')).toBe('true')
  },
}
