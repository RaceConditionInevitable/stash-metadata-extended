import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, within } from 'storybook/test'

import TabsHarness from '../../../.storybook/TabsHarness.svelte'

const items = [
  { value: 'overview', label: 'Overview' },
  { value: 'details', label: 'Details', disabled: true },
  { value: 'history', label: 'History' },
]

const meta = {
  title: 'Shared/Tabs',
  component: TabsHarness,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  argTypes: {
    actions: { control: false },
    panel: { control: false },
  },
  args: {
    label: 'Example sections',
    items,
    initialValue: 'overview',
    showPanelAction: true,
    duplicate: false,
  },
} satisfies Meta<typeof TabsHarness>

export default meta
type Story = StoryObj<typeof meta>

async function verifyTabs({ canvasElement, includeKeyboard = true }: { canvasElement: HTMLElement; includeKeyboard?: boolean }) {
  const canvas = within(canvasElement)
  const lists = canvas.getAllByRole('tablist', { name: 'Example sections' })
  expect(lists.length).toBeGreaterThan(0)
  const list = lists[0]
  const root = list.closest<HTMLElement>('[data-tabs-root]')!
  const tabs = within(list).getAllByRole('tab')
  expect(tabs.map(tab => tab.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false'])
  expect(tabs.map(tab => tab.tabIndex)).toEqual([0, -1, -1])
  expect(tabs[1].hasAttribute('disabled')).toBe(true)
  for (const tab of tabs.filter(tab => !tab.hasAttribute('disabled'))) {
    const id = tab.getAttribute('aria-controls')
    expect(id).toBeTruthy()
    const panel = root.querySelector<HTMLElement>(`[role="tabpanel"]#${CSS.escape(id!)}`)
    expect(panel).toBeTruthy()
    expect(panel?.getAttribute('aria-labelledby')).toBe(tab.id)
  }
  expect(new Set(canvasElement.querySelectorAll('[id]')).size).toBe(canvasElement.querySelectorAll('[id]').length)
  const scoped = within(root)
  const activePanel = scoped.getByRole('tabpanel')
  expect(activePanel.textContent).toContain('Panel overview')
  expect(scoped.queryByText('Panel details')).toBeNull()
  expect(scoped.queryByRole('button', { name: 'Action in panel details' })).toBeNull()
  expect(root.querySelectorAll('[role="tabpanel"][hidden]').length).toBeGreaterThan(0)
  if (!includeKeyboard) return
  tabs[0].focus()
  await userEvent.keyboard('{ArrowRight}')
  expect(document.activeElement).toBe(tabs[2])
  expect(tabs[2].getAttribute('aria-selected')).toBe('true')
  expect(scoped.getByRole('tabpanel').textContent).toContain('Panel history')
  await userEvent.keyboard('{ArrowRight}')
  expect(document.activeElement).toBe(tabs[0])
  expect(tabs[0].getAttribute('aria-selected')).toBe('true')
  await userEvent.keyboard('{End}')
  expect(document.activeElement).toBe(tabs[2])
  await userEvent.keyboard('{Home}')
  expect(document.activeElement).toBe(tabs[0])
  await userEvent.keyboard('{ArrowLeft}')
  expect(document.activeElement).toBe(tabs[2])
  await userEvent.keyboard('{ArrowLeft}')
  expect(document.activeElement).toBe(tabs[0])
  await userEvent.keyboard('{Enter}')
  expect(tabs[0].getAttribute('aria-selected')).toBe('true')
  await userEvent.keyboard(' ')
  expect(tabs[0].getAttribute('aria-selected')).toBe('true')
  await userEvent.tab()
  expect(document.activeElement).toBe(scoped.getByRole('tabpanel'))
  await userEvent.tab({ shift: true })
  expect(document.activeElement).toBe(tabs[0])
}

export const Default: Story = {
  play: async context => verifyTabs(context),
}

export const TwoInstances: Story = {
  args: { duplicate: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const lists = canvas.getAllByRole('tablist')
    expect(lists).toHaveLength(2)
    const ids = [...canvasElement.querySelectorAll<HTMLElement>('[id]')].map(element => element.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(lists[1].getAttribute('aria-label')).toBe('Example sections copy')
    await verifyTabs({ canvasElement, includeKeyboard: false })
  },
}
