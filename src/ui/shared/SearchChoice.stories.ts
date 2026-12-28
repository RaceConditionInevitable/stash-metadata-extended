import type { Meta, StoryObj } from '@storybook/svelte-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import SearchChoice from './SearchChoice.svelte'
import SearchChoiceHarness from '../../../.storybook/SearchChoiceHarness.svelte'
import SearchChoiceDialogHarness from '../../../.storybook/SearchChoiceDialogHarness.svelte'
import SearchChoiceFormHarness from '../../../.storybook/SearchChoiceFormHarness.svelte'

const noop = () => {}

const options = [
  { id: 'work-a', name: 'Night Signal' },
  { id: 'work-b', name: 'Second Work' },
  { id: 'work-c', name: 'Archived Work' },
]

async function openMenu({ canvasElement }: { canvasElement: HTMLElement }) {
  const input = canvasElement.querySelector<HTMLInputElement>('input')!
  input.focus()
  if (input.getAttribute('aria-expanded') !== 'true') await userEvent.keyboard('{ArrowDown}')
  await within(canvasElement).findByRole('listbox')
}

const remoteRows = (query: string, page: number) => ({
  rows: [
    { id: `remote-${page}-1`, name: `Remote result ${page}.1 ${query}`.trim() },
    { id: `remote-${page}-2`, name: `Remote result ${page}.2 ${query}`.trim() },
  ],
  count: 24,
})

const meta = {
  title: 'Shared/SearchChoice',
  component: SearchChoice,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: {
    label: { control: 'text' },
    options: { control: 'object' },
    selection: { control: 'object' },
    choose: { control: false },
    load: { control: false },
    disabled: { control: 'boolean' },
    onClear: { control: false },
    option: { control: false },
  },
  args: {
    label: 'Song',
    options,
    selection: options[0],
    choose: noop,
  },
} satisfies Meta<typeof SearchChoice>

export default meta
type Story = StoryObj<typeof meta>

export const StaticOptions: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Song' }) as HTMLInputElement
    await userEvent.click(input)
    const listbox = await canvas.findByRole('listbox', { name: 'Available song' })
    expect(listbox).toBeTruthy()
    expect(input.getAttribute('aria-expanded')).toBe('true')
    const active = input.getAttribute('aria-activedescendant')
    expect(active).toBeTruthy()
    expect(document.getElementById(active!)?.textContent).toContain('Night Signal')

    await userEvent.keyboard('Second')
    const filtered = await canvas.findByRole('option', { name: 'Second Work' })
    expect(filtered).toBeTruthy()
    await waitFor(() => {
      const optionId = input.getAttribute('aria-activedescendant')
      expect(optionId).toBe(filtered.id)
    })
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(canvas.queryByRole('listbox')).toBeNull())
    expect(input.value).toBe('Night Signal')

    await userEvent.keyboard('{ArrowDown}')
    await canvas.findByRole('listbox')
    await userEvent.keyboard('Second')
    await canvas.findByRole('option', { name: 'Second Work' })
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(canvas.queryByRole('listbox')).toBeNull())
    expect(input.value).toBe('Night Signal')
    expect(document.activeElement).toBe(input)

    await userEvent.keyboard('{ArrowDown}')
    await canvas.findByRole('listbox')
    await userEvent.keyboard('{Tab}')
    await waitFor(() => expect(canvas.queryByRole('listbox')).toBeNull())
  },
}

export const ControlledSelection: Story = {
  render: () => ({ Component: SearchChoiceHarness, props: { label: 'Song', options, initialSelectedId: 'work-a', initialSelected: 'Night Signal', choose: noop } }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Song' }) as HTMLInputElement
    expect(input.value).toBe('Night Signal')
    await userEvent.click(input)
    expect((await canvas.findByRole('option', { name: 'Night Signal' })).getAttribute('aria-selected')).toBe('true')
    await userEvent.keyboard('Second')
    await canvas.findByRole('option', { name: 'Second Work' })
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(canvas.getByTestId('selected-id').textContent).toBe('"work-b"'))
    expect(canvas.getByTestId('last-chosen').textContent).toContain('"id":"work-b"')
    expect(input.value).toBe('Second Work')

    await userEvent.keyboard('{ArrowDown}')
    await canvas.findByRole('listbox')
    await userEvent.keyboard('Second')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(canvas.queryByRole('listbox')).toBeNull())
    expect(input.value).toBe('Second Work')

    await userEvent.click(canvas.getByRole('button', { name: 'Clear Song' }))
    await waitFor(() => expect(canvas.getByTestId('selected-id').textContent).toBe('none'))
    expect(canvas.getByTestId('clear-count').textContent).toBe('1')
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
  },
}

export const DuplicateIds: Story = {
  render: () => ({
    Component: SearchChoiceHarness,
    props: {
      label: 'Performer',
      options: [
        { id: 'performer-2', name: 'Ada', meta: 'Performer #2' },
        { id: 'performer-7', name: 'Ada', meta: 'Performer #7' },
      ],
      initialSelectedId: 'performer-2',
      initialSelected: 'Ada',
      choose: noop,
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Performer' })
    await userEvent.click(input)
    const second = await canvas.findByRole('option', { name: /Performer #7/ })
    expect(second).toBeTruthy()
    await userEvent.click(second)
    await waitFor(() => expect(canvas.getByTestId('selected-id').textContent).toBe('"performer-7"'))
    expect(canvas.getByTestId('last-chosen').textContent).toContain('"id":"performer-7"')
  },
}

export const DisabledChoices: Story = {
  render: () => ({
    Component: SearchChoiceHarness,
    props: {
      label: 'Performer',
      options: [
        { id: 'off', name: 'Disabled choice', disabled: true },
        { id: 'on', name: 'Enabled choice' },
      ],
      choose: noop,
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Performer' })
    await userEvent.click(input)
    const disabled = await canvas.findByRole('option', { name: 'Disabled choice' })
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    await waitFor(() => {
      const active = input.getAttribute('aria-activedescendant')
      expect(document.getElementById(active!)?.textContent).toContain('Enabled choice')
    })
    await userEvent.click(disabled)
    expect(canvas.getByTestId('selected-id').textContent).toBe('none')
    await userEvent.keyboard('{ArrowDown}')
    await waitFor(() => {
      const active = input.getAttribute('aria-activedescendant')
      expect(document.getElementById(active!)?.textContent).toContain('Enabled choice')
    })
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(canvas.getByTestId('selected-id').textContent).toBe('"on"'))
  },
}

export const ExplicitSentinel: Story = {
  render: () => ({
    Component: SearchChoiceHarness,
    props: {
      label: 'Recording',
      options: [
        { id: '', name: 'Any recording' },
        { id: 'rec-1', name: 'Radio Edit' },
        { id: 'rec-2', name: 'Slowed' },
      ],
      initialSelectedId: '',
      initialSelected: 'Any recording',
      afterClearId: '',
      afterClearLabel: 'Any recording',
      choose: noop,
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Recording' }) as HTMLInputElement
    expect(input.value).toBe('Any recording')
    await userEvent.click(input)
    expect((await canvas.findByRole('option', { name: 'Any recording' })).getAttribute('aria-selected')).toBe('true')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await waitFor(() => expect(canvas.getByTestId('selected-id').textContent).toBe('"rec-1"'))
    await userEvent.keyboard('{ArrowDown}')
    await canvas.findByRole('listbox')
    await userEvent.click(canvas.getByRole('button', { name: 'Clear Recording' }))
    await waitFor(() => expect(canvas.getByTestId('selected-id').textContent).toBe('""'))
    expect(canvas.getByTestId('selected-label').textContent).toBe('Any recording')
    expect(canvas.getByTestId('clear-count').textContent).toBe('1')
    expect(input.value).toBe('Any recording')
    await userEvent.click(input)
    expect((await canvas.findByRole('option', { name: 'Any recording' })).getAttribute('aria-selected')).toBe('true')
  },
}

export const EmptyOptions: Story = {
  args: { label: 'Tags', options: [], selection: null, choose: noop },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await openMenu({ canvasElement })
    expect(await canvas.findByText('No matches')).toBeTruthy()
  },
}

export const Disabled: Story = {
  args: { label: 'Song', options, selection: options[0], disabled: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Song' })
    expect((input as HTMLInputElement).disabled).toBe(true)
  },
}

export const RemoteLoading: Story = {
  args: {
    label: 'Tag',
    options: [],
    selection: null,
    choose: noop,
    load: async (query: string, page: number) => remoteRows(query, page),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Tag' })
    await userEvent.click(input)
    expect(await canvas.findByText('Loading…')).toBeTruthy()
    await canvas.findByRole('option', { name: /Remote result 1\.1/ })
    expect((await canvas.findByRole('button', { name: 'Next page' })).hasAttribute('disabled')).toBe(false)
  },
}

export const AsyncPagingKeyboard: Story = {
  render: () => ({
    Component: SearchChoiceHarness,
    props: {
      label: 'Tag',
      options: [],
      choose: noop,
      load: async (query: string, page: number) => remoteRows(query, page),
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Tag' })
    await userEvent.click(input)
    await canvas.findByRole('option', { name: /Remote result 1\.1/ })
    await userEvent.keyboard('{Tab}')
    const previous = canvas.getByRole('button', { name: 'Previous page' }) as HTMLButtonElement
    const next = canvas.getByRole('button', { name: 'Next page' }) as HTMLButtonElement
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(next))
    await userEvent.keyboard('{Enter}')
    await canvas.findByRole('option', { name: /Remote result 2\.1/ })
    await waitFor(() => {
      const active = input.getAttribute('aria-activedescendant')
      expect(active).toBeTruthy()
      expect(document.getElementById(active!)?.textContent).toContain('Remote result 2.1')
    })
    await waitFor(() => expect(document.activeElement).toBe(previous))
  },
}

export const AsyncPagingPointer: Story = {
  render: () => ({
    Component: SearchChoiceHarness,
    props: {
      label: 'Tag',
      options: [],
      choose: noop,
      load: async (query: string, page: number) => remoteRows(query, page),
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Tag' })
    await userEvent.click(input)
    await canvas.findByRole('option', { name: /Remote result 1\.1/ })
    await userEvent.click(canvas.getByRole('button', { name: 'Next page' }))
    await canvas.findByRole('option', { name: /Remote result 2\.1/ })
    expect(await canvas.findByRole('listbox')).toBeTruthy()
    await waitFor(() => {
      const active = input.getAttribute('aria-activedescendant')
      expect(active).toBeTruthy()
      expect(document.getElementById(active!)?.textContent).toContain('Remote result 2.1')
    })
  },
}

export const RemoteFocusDeparture: Story = {
  render: () => ({
    Component: SearchChoiceHarness,
    props: {
      label: 'Tag',
      choose: noop,
      showExit: true,
      load: async (query: string, page: number) => {
        await new Promise(resolve => setTimeout(resolve, 500))
        return remoteRows(query, page)
      },
    },
  }),
}

export const AsyncRetryPointer: Story = {
  render: () => {
    let attempts = 0
    return {
      Component: SearchChoiceHarness,
      props: {
        label: 'Performer',
        options: [],
        choose: noop,
        load: async (query: string, page: number) => {
          attempts += 1
          if (attempts === 1) throw new Error('offline')
          return remoteRows(query, page)
        },
      },
    }
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Performer' })
    await userEvent.click(input)
    expect(await canvas.findByText('Cannot load choices.')).toBeTruthy()
    await userEvent.click(canvas.getByRole('button', { name: 'Retry' }))
    await canvas.findByRole('option', { name: /Remote result 1\.1/ })
    expect(await canvas.findByRole('listbox')).toBeTruthy()
    expect(canvas.queryByText('Cannot load choices.')).toBeNull()
  },
}

export const AsyncErrorRetry: Story = {
  render: () => {
    let attempts = 0
    return {
      Component: SearchChoiceHarness,
      props: {
        label: 'Performer',
        options: [],
        choose: noop,
        load: async (query: string, page: number) => {
          attempts += 1
          if (attempts === 1) throw new Error('offline')
          return remoteRows(query, page)
        },
      },
    }
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Performer' })
    await userEvent.click(input)
    expect(await canvas.findByText('Cannot load choices.')).toBeTruthy()
    await userEvent.keyboard('{Tab}')
    await waitFor(() => expect(document.activeElement).toBe(canvas.getByRole('button', { name: 'Retry' })))
    await userEvent.keyboard('{Enter}')
    await canvas.findByRole('option', { name: /Remote result 1\.1/ })
    expect(canvas.queryByText('Cannot load choices.')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(input))
  },
}

export const AsyncEmpty: Story = {
  args: {
    label: 'Tag',
    options: [],
    selection: null,
    choose: noop,
    load: async () => ({ rows: [], count: 0 }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await openMenu({ canvasElement })
    expect(await canvas.findByText('No matches')).toBeTruthy()
  },
}

export const AsyncSupersededRequest: Story = {
  render: () => ({
    Component: SearchChoiceHarness,
    props: {
      label: 'Tag',
      options: [],
      choose: noop,
      load: async (query: string) => {
        await new Promise(resolve => setTimeout(resolve, query === 'slow' ? 500 : 10))
        return { rows: [{ id: query, name: query === 'slow' ? 'Stale result' : 'Fresh result' }], count: 1 }
      },
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Tag' })
    await userEvent.click(input)
    await userEvent.keyboard('slow')
    await new Promise(resolve => setTimeout(resolve, 240))
    await userEvent.clear(input)
    await userEvent.keyboard('fresh')
    await canvas.findByRole('option', { name: 'Fresh result' })
    await new Promise(resolve => setTimeout(resolve, 540))
    expect(canvas.queryByRole('option', { name: /Stale result/ })).toBeNull()
    expect(await canvas.findByRole('option', { name: 'Fresh result' })).toBeTruthy()
  },
}

export const RichPortraitFallback: Story = {
  render: () => ({
    Component: SearchChoiceHarness,
    props: {
      label: 'Performer',
      choose: noop,
      rich: true,
      options: [
        { id: '1', name: 'Ada', image_path: null },
        { id: '2', name: 'Bo', image_path: '/performer/2/image' },
        { id: '3', name: 'Cy' },
      ],
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Performer' })
    await userEvent.click(input)
    const option = await canvas.findByRole('option', { name: /Ada Performer #1/ })
    expect(option.querySelector('img[title*="Generated cover"]')).toBeTruthy()
    await userEvent.click(option)
    await waitFor(() => expect(canvas.getByTestId('selected-id').textContent).toBe('"1"'))
    expect(canvas.getByTestId('last-chosen').textContent).toContain('"image_path":null')
    expect(canvasElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  },
}

export const MixedLongText: Story = {
  render: () => ({
    Component: SearchChoiceHarness,
    props: {
      label: 'Contextual tag',
      choose: noop,
      options: [
        { id: 'long-1', name: 'A deliberately very long contextual tag name that still needs to remain readable inside a narrow picker popup', meta: 'Tag #long-1' },
        { id: 'long-2', name: 'Another long tag name with punctuation — “quoted”, ampersands & unbroken-token-abcdefghijklmnopqrstuvwxyz0123456789', meta: 'Tag #long-2' },
      ],
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('combobox', { name: 'Contextual tag' }))
    expect(await canvas.findByRole('option', { name: /deliberately very long/ })).toBeTruthy()
    expect(canvasElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  },
}

export const NestedConfirmDialog: Story = {
  render: () => ({ Component: SearchChoiceDialogHarness, props: { label: 'Song', choose: noop } }),
  parameters: { layout: 'centered' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Open dialog' }))
    const dialog = await canvas.findByRole('dialog')
    const inside = within(dialog)
    const input = inside.getByRole('combobox', { name: 'Song' })
    await userEvent.click(input)
    await inside.findByRole('listbox')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(inside.queryByRole('listbox')).toBeNull())
    expect((dialog as HTMLDialogElement).open).toBe(true)
    expect(document.activeElement).toBe(input)
    await userEvent.tab({ shift: true })
    expect(dialog.contains(document.activeElement)).toBe(true)
    await userEvent.tab()
    expect(dialog.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).toBe(input)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(inside.queryByRole('listbox')).toBeNull())
    expect((dialog as HTMLDialogElement).open).toBe(true)
    // The trusted second Escape is covered by the Playwright native-dialog test.
    await userEvent.click(inside.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect((dialog as HTMLDialogElement).open).toBe(false))
    expect(document.activeElement).toBe(canvas.getByRole('button', { name: 'Open dialog' }))
  },
}


export const FormSubmissionGuard: Story = {
  render: () => ({ Component: SearchChoiceFormHarness, props: { label: 'Song', choose: noop } }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('combobox', { name: 'Song' })
    await userEvent.click(input)
    await userEvent.keyboard('Second')
    await canvas.findByRole('option', { name: 'Second Work' })
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await waitFor(() => expect(canvas.getByTestId('form-chosen').textContent).toBe('work-b'))
    expect(canvas.getByTestId('form-submits').textContent).toBe('0')
  },
}
