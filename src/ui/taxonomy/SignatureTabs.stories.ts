import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import SignatureTabsHarness from '../../../.storybook/SignatureTabsHarness.svelte'
import { appearanceSignature, sceneSignature } from '../../../.storybook/storyFixtures'

const signatures = [structuredClone(appearanceSignature), structuredClone(sceneSignature)]
const single = [structuredClone(sceneSignature)]
const duplicateLabels = [structuredClone(sceneSignature), structuredClone(sceneSignature)]
const longLabels = [structuredClone(appearanceSignature), structuredClone(sceneSignature)]
longLabels[0].slots[0].label = 'Primary participants appearing across the entire section of the recording'
longLabels[1].slots[0].label = 'Scene reference chosen by reviewer'
const thirdSignature = structuredClone(sceneSignature)
thirdSignature.id = 'scene-extra'
thirdSignature.slots[0].id = 'moderator'
thirdSignature.slots[0].label = 'Moderator'
const threeSignatures = [...signatures.map(signature => structuredClone(signature)), thirdSignature]

const meta = {
  title: 'Taxonomy/SignatureTabs',
  component: SignatureTabsHarness,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: { signatures: { control: false }, panel: { control: false } },
  args: { signatures, selected: 0, showAdd: false, editing: true },
} satisfies Meta<typeof SignatureTabsHarness>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const list = canvas.getByRole('tablist', { name: 'Assignment signatures' })
    const tabs = within(list).getAllByRole('tab')
    expect(tabs.map(tab => tab.textContent)).toEqual(['Subject', 'Target'])
    expect(tabs[0].getAttribute('aria-selected')).toBe('true')
    expect(canvas.getByRole('tabpanel').textContent).toContain('Assignment structure')
  },
}

export const WithAddAction: Story = {
  args: { showAdd: true, selected: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByRole('button', { name: '+ Signature' })).toBeTruthy()
    expect(canvas.getByRole('tab', { name: 'Target' }).getAttribute('aria-selected')).toBe('true')
    expect(canvas.getByRole('tabpanel').textContent).toContain('Assignment structure')
  },
}

export const Single: Story = {
  args: { signatures: single },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getAllByRole('tab')).toHaveLength(1)
    expect(canvas.getByRole('tab').getAttribute('aria-selected')).toBe('true')
  },
}

export const DuplicateLabels: Story = {
  args: { signatures: duplicateLabels },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Target · 1', 'Target · 2'])
    const tabs = canvas.getAllByRole('tab')
    await userEvent.click(tabs[1])
    expect(tabs[1].getAttribute('aria-selected')).toBe('true')
    expect(canvas.getByRole('tabpanel').textContent).toContain('Assignment structure')
  },
}

export const LongLabels: Story = {
  args: { signatures: longLabels, maxWidth: 360 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const list = canvas.getByRole('tablist')
    expect(canvas.getAllByRole('tab')).toHaveLength(2)
    expect(list.scrollWidth).toBeGreaterThan(list.clientWidth)
    const tabs = canvas.getAllByRole('tab')
    expect(tabs[0].textContent).toBe('Primary participants appearing across the entire section of the recording')
    expect(tabs[0].scrollWidth).toBeLessThanOrEqual(tabs[0].clientWidth + 1)
    expect(tabs[0].getBoundingClientRect().width).toBeLessThanOrEqual(list.clientWidth + 1)
    expect(tabs[0].getBoundingClientRect().height).toBeGreaterThanOrEqual(40)
    tabs[0].focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(tabs[1].getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(tabs[1])
    expect(list.scrollLeft).toBeGreaterThan(0)
    expect(tabs[1].getBoundingClientRect().right).toBeLessThanOrEqual(list.getBoundingClientRect().right + 1)
  },
}

export const ThreeSignatures: Story = {
  args: { signatures: threeSignatures, showAdd: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Subject', 'Target', 'Moderator'])
    expect(canvas.getAllByRole('tab')[0].getAttribute('aria-selected')).toBe('true')
    expect(canvas.getByRole('button', { name: '+ Signature' })).toBeTruthy()
  },
}

export const ReadOnly: Story = {
  args: { editing: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByRole('tablist', { name: 'Assignment signatures' })).toBeTruthy()
    expect(canvas.queryByRole('button', { name: '+ Signature' })).toBeNull()
    expect(canvas.queryByText('Edit role')).toBeNull()
  },
}

export const Empty: Story = {
  args: { signatures: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.queryByRole('tablist')).toBeNull()
    expect(canvas.queryByRole('tab')).toBeNull()
    expect(canvas.getByText('No assignment signatures configured.')).toBeTruthy()
  },
}
