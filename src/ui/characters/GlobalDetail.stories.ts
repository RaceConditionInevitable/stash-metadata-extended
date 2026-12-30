import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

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
    expect(await canvas.findByText('Global character · Native performer #1')).toBeTruthy()
    expect(await canvas.findByRole('link', { name: 'Edit global character' })).toBeTruthy()
    expect(canvasElement.querySelector('.detail-art [data-cover="character"]')).toBeTruthy()
    const tabs = canvas.getByRole('tablist', { name: 'Global character sections' })
    expect(within(tabs).getAllByRole('tab').map(tab => tab.textContent)).toEqual([
      'Overview', 'Scenes', 'Appearances', 'Relationships', 'Tags',
    ])
    expect(within(tabs).getAllByRole('tab')[0].getAttribute('aria-selected')).toBe('true')
    expect(await canvas.findByRole('heading', { name: 'Library summary', level: 2 })).toBeTruthy()
  },
}

export const EditMode: Story = {
  args: { edit: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('button', { name: 'Review global changes' })).toBeTruthy()
    expect(await canvas.findByLabelText('Global name')).toBeTruthy()
    expect(await canvas.findByRole('tablist', { name: 'Global character sections' })).toBeTruthy()
  },
}

export const ScenesTab: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Rin', level: 1 })
    await userEvent.click(canvas.getByRole('tab', { name: 'Scenes' }))
    expect(await canvas.findByRole('heading', { name: 'Scenes', level: 2 })).toBeTruthy()
    expect(await canvas.findByRole('link', { name: 'Open occurrence' })).toBeTruthy()
    expect(await canvas.findByRole('link', { name: 'Normal' })).toBeTruthy()
    expect(await canvas.findByRole('link', { name: 'Transformation' })).toBeTruthy()
    expect(canvasElement.querySelectorAll('.scene-entry article').length).toBe(1)
    expect(canvasElement.querySelectorAll('.scene-entry article img[data-cover="scene"]').length).toBe(1)
    const opener = canvas.getByRole('button', { name: 'Inspect contextual assignments' })
    opener.focus()
    await userEvent.click(opener)
    const heading = await canvas.findByRole('heading', { name: 'Contextual assignments · Scene #1' })
    await waitFor(() => expect(heading).toHaveFocus())
    await userEvent.click(canvas.getByRole('button', { name: 'Close contextual assignments' }))
    expect(canvas.queryByRole('heading', { name: 'Contextual assignments · Scene #1' })).toBeNull()
    await waitFor(() => expect(opener).toHaveFocus())
  },
}

export const NativeOnlyAssociations: Story = {
  args: { id: '2' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Akira', level: 1 })
    await userEvent.click(canvas.getByRole('tab', { name: 'Scenes' }))
    expect(await canvas.findByText(/Native association · no recorded occurrence/, {}, { timeout: 5000 })).toBeTruthy()
    expect(await canvas.findByRole('link', { name: 'Open occurrence' })).toBeTruthy()
    expect(canvasElement.querySelectorAll('.scene-entry article').length).toBe(2)
    expect(canvasElement.querySelectorAll('.scene-entry article img[data-cover="scene"]').length).toBe(2)
    const entry = Array.from(canvasElement.querySelectorAll<HTMLElement>('.scene-entry'))
      .find(node => node.textContent?.includes('Golden hour'))
    expect(entry).toBeTruthy()
    const opener = within(entry!).getByRole('button', { name: 'Inspect contextual assignments' })
    opener.focus()
    await userEvent.click(opener)
    const heading = await canvas.findByRole('heading', { name: 'Contextual assignments · Scene #2' })
    await waitFor(() => expect(heading).toHaveFocus())
    expect(await canvas.findByText('No relationships yet.')).toBeTruthy()
    await userEvent.click(canvas.getByRole('button', { name: 'Close contextual assignments' }))
    expect(canvas.queryByRole('heading', { name: 'Contextual assignments · Scene #2' })).toBeNull()
    await waitFor(() => expect(opener).toHaveFocus())
  },
}

export const AssociationInspections: Story = {
  args: { id: '2' },
}

export const ScrollableSceneAssociations: Story = {
  args: { id: '3' },
  parameters: { smxMock: { scenario: 'large' } },
}

export const AppearancesTab: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Rin', level: 1 })
    await userEvent.click(canvas.getByRole('tab', { name: 'Appearances' }))
    expect(await canvas.findByRole('heading', { name: 'Appearances', level: 2 })).toBeTruthy()
    expect(await canvas.findAllByText('Scene #1 · Night Signal')).toHaveLength(2)
    const normal = await canvas.findByRole('link', { name: 'Normal' })
    const transformation = await canvas.findByRole('link', { name: 'Transformation' })
    expect(normal.tagName).toBe('A')
    expect(normal.getAttribute('href')).toBe('#characters/1/char-a/appearances/app-a1')
    expect(transformation.getAttribute('href')).toBe('#characters/1/char-a/appearances/app-a2')
    expect(canvas.queryByRole('button', { name: 'Normal' })).toBeNull()
  },
}

export const ScaffoldedTabs: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Rin', level: 1 })
    await userEvent.click(canvas.getByRole('tab', { name: 'Relationships' }))
    expect(await canvas.findByRole('heading', { name: 'Relationships', level: 2 })).toBeTruthy()
    expect(await canvas.findByText('Cross-scene relationship browsing is not implemented in this milestone.')).toBeTruthy()
    await userEvent.click(canvas.getByRole('tab', { name: 'Tags' }))
    expect(await canvas.findByRole('heading', { name: 'Tags', level: 2 })).toBeTruthy()
    expect(await canvas.findByRole('heading', { name: 'General performer tags', level: 3 })).toBeTruthy()
    expect(await canvas.findByRole('heading', { name: 'Contextual tags', level: 3 })).toBeTruthy()
    expect(await canvas.findByText(/remain scene-local and are not merged/)).toBeTruthy()
    expect(await canvas.findByRole('link', { name: 'Edit global character' })).toBeTruthy()
  },
}

export const KeyboardTabs: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Rin', level: 1 })
    const tabs = within(canvas.getByRole('tablist', { name: 'Global character sections' })).getAllByRole('tab')
    tabs[0].focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(tabs[1]).toHaveFocus()
    expect(tabs[1].getAttribute('aria-selected')).toBe('true')
    expect(await canvas.findByRole('heading', { name: 'Scenes', level: 2 })).toBeTruthy()
    await userEvent.keyboard('{ArrowRight}')
    expect(tabs[2].getAttribute('aria-selected')).toBe('true')
    expect(await canvas.findByRole('heading', { name: 'Appearances', level: 2 })).toBeTruthy()
    await userEvent.keyboard('{ArrowRight}')
    expect(tabs[3].getAttribute('aria-selected')).toBe('true')
    await userEvent.keyboard('{ArrowRight}')
    expect(tabs[4].getAttribute('aria-selected')).toBe('true')
    expect(await canvas.findByRole('heading', { name: 'Rin', level: 1 })).toBeTruthy()
  },
}

export const ReviewLock: Story = {
  args: { edit: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Rin', level: 1 })
    const name = await canvas.findByLabelText('Global name')
    await userEvent.clear(name)
    await userEvent.type(name, 'Rin Edited')
    await userEvent.click(canvas.getByRole('button', { name: 'Review global changes' }))
    const heading = await canvas.findByRole('heading', { name: 'Review global character changes' })
    await waitFor(() => expect(heading).toHaveFocus())
    expect(await canvas.findByText(/Profile review is active/)).toBeTruthy()
    const locked = within(canvas.getByRole('tablist', { name: 'Global character sections' })).getAllByRole('tab')
    expect(locked[0]).not.toBeDisabled()
    for (const tab of locked.slice(1)) expect(tab).toBeDisabled()
    ;(locked[1] as HTMLButtonElement).click()
    expect(locked[0].getAttribute('aria-selected')).toBe('true')
    locked[0].focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(locked[0]).toHaveFocus()
    expect(locked[0].getAttribute('aria-selected')).toBe('true')
    expect(canvas.getByRole('heading', { name: 'Review global character changes' })).toBeTruthy()
    await userEvent.click(canvas.getByRole('button', { name: 'Back to editing' }))
    expect(canvas.queryByRole('heading', { name: 'Review global character changes' })).toBeNull()
    expect((canvas.getByLabelText('Global name') as HTMLInputElement).value).toBe('Rin Edited')
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Review global changes' })).toHaveFocus())
    const unlocked = within(canvas.getByRole('tablist', { name: 'Global character sections' })).getAllByRole('tab')
    for (const tab of unlocked) expect(tab).not.toBeDisabled()
  },
}

export const SaveFailure: Story = {
  args: { edit: true },
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default', fail: 'PerformerWrite' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Rin', level: 1 })
    const name = await canvas.findByLabelText('Global name')
    await userEvent.clear(name)
    await userEvent.type(name, 'Rin Failed')
    await userEvent.click(canvas.getByRole('button', { name: 'Review global changes' }))
    await canvas.findByRole('heading', { name: 'Review global character changes' })
    await userEvent.click(canvas.getByRole('button', { name: 'Save global character' }))
    const alert = await canvas.findByRole('alert')
    expect(alert.textContent).toContain('could not be verified')
    expect(canvas.getByRole('heading', { name: 'Review global character changes' })).toBeTruthy()
    const locked = within(canvas.getByRole('tablist', { name: 'Global character sections' })).getAllByRole('tab')
    for (const tab of locked.slice(1)) expect(tab).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Back to editing' }))
    expect((canvas.getByLabelText('Global name') as HTMLInputElement).value).toBe('Rin Failed')
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Review global changes' })).toHaveFocus())
  },
}

export const SaveSuccess: Story = {
  args: { edit: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Rin', level: 1 })
    const name = await canvas.findByLabelText('Global name')
    await userEvent.clear(name)
    await userEvent.type(name, 'Rin Saved')
    await userEvent.click(canvas.getByRole('button', { name: 'Review global changes' }))
    await canvas.findByRole('heading', { name: 'Review global character changes' })
    await userEvent.click(canvas.getByRole('button', { name: 'Save global character' }))
    expect(await canvas.findByText('Global character saved and verified.')).toBeTruthy()
    expect(await canvas.findByRole('heading', { name: 'Rin Saved', level: 1 })).toBeTruthy()
    expect(canvas.queryByRole('heading', { name: 'Review global character changes' })).toBeNull()
    const unlocked = within(canvas.getByRole('tablist', { name: 'Global character sections' })).getAllByRole('tab')
    for (const tab of unlocked) expect(tab).not.toBeDisabled()
    expect((canvas.getByLabelText('Global name') as HTMLInputElement).value).toBe('Rin Saved')
  },
}

export const InspectionFailure: Story = {
  args: { id: '2' },
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default', fail: 'SceneDetail' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Akira', level: 1 })
    await userEvent.click(canvas.getByRole('tab', { name: 'Scenes' }))
    await canvas.findByText(/Native association · no recorded occurrence/, {}, { timeout: 5000 })
    const entry = Array.from(canvasElement.querySelectorAll<HTMLElement>('.scene-entry'))
      .find(node => node.textContent?.includes('Golden hour'))
    expect(entry).toBeTruthy()
    const opener = within(entry!).getByRole('button', { name: 'Inspect contextual assignments' })
    opener.focus()
    await userEvent.click(opener)
    expect(await canvas.findByText('SceneDetail HTTP 503')).toBeTruthy()
    expect(await canvas.findByRole('heading', { name: 'Contextual assignments · Scene #2' })).toBeTruthy()
    expect(canvasElement.querySelector('.smx-notice[data-kind="partial"]')).toBeNull()
    await userEvent.click(canvas.getByRole('tab', { name: 'Overview' }))
    await canvas.findByRole('heading', { name: 'Library summary', level: 2 })
    const summary = Object.fromEntries(Array.from(canvasElement.querySelectorAll('.summary > div')).map(row => [
      row.querySelector('dt')?.textContent, row.querySelector('dd')?.textContent,
    ]))
    expect(summary).toMatchObject({'Native scenes': '2', 'Recorded occurrences': '1', 'Recorded appearances': '1'})
    expect(canvas.queryByText('Unavailable')).toBeNull()
    await userEvent.click(canvas.getByRole('tab', { name: 'Appearances' }))
    expect(await canvas.findByRole('heading', { name: 'Appearances', level: 2 })).toBeTruthy()
    expect(await canvas.findByRole('link', { name: 'Default' })).toBeTruthy()
    expect(canvas.queryByRole('alert')).toBeNull()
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
