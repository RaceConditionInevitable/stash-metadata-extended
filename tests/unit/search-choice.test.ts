import { afterEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/svelte'
import { tick } from 'svelte'
import SearchChoice from '../../src/ui/shared/SearchChoice.svelte'

vi.stubGlobal('ResizeObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
})
vi.stubGlobal('IntersectionObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
})
vi.stubGlobal('scrollTo', vi.fn())

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const options = [
  { id: 'one', name: 'Night Signal' },
  { id: 'two', name: 'Second Work', meta: 'Performer #2' },
  { id: 'three', name: 'Archived Work', disabled: true },
  { id: 'four', name: 'Second Work', meta: 'Performer #4' },
  { id: '', name: 'Any recording' },
]

async function openByFocus(element: HTMLElement) {
  element.focus()
  await tick()
  if (element.getAttribute('aria-expanded') !== 'true') {
    await fireEvent.keyDown(element, { key: 'ArrowDown' })
    await tick()
  }
}

describe('SearchChoice', () => {
  test('opens from focus, filters locally, navigates with arrows and commits one stable ID', async () => {
    const choose = vi.fn()
    const ui = render(SearchChoice, {
      label: 'Song',
      options,
      selected: '',
      selectedId: null,
      choose,
    })
    const input = ui.getByRole('combobox', { name: 'Song' }) as HTMLInputElement
    await openByFocus(input)
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(ui.getByRole('listbox', { name: 'Available song' })).toBeTruthy()
    expect(ui.getAllByRole('option').map(option => option.getAttribute('data-label'))).toEqual([
      'Night Signal',
      'Second Work',
      'Archived Work',
      'Second Work',
      'Any recording',
    ])
    expect(ui.getAllByRole('option')[1].textContent).toContain('Performer #2')
    expect(ui.getByRole('option', { name: /Archived Work/ }).getAttribute('aria-disabled')).toBe('true')

    input.value = '  second '
    await fireEvent.input(input)
    await tick()
    expect(ui.getAllByRole('option').map(option => option.getAttribute('data-label'))).toEqual(['Second Work', 'Second Work'])

    await fireEvent.keyDown(input, { key: 'ArrowDown' })
    await tick()
    await fireEvent.keyDown(input, { key: 'ArrowDown' })
    await tick()
    await fireEvent.keyDown(input, { key: 'Enter' })
    await tick()
    expect(choose).toHaveBeenCalledTimes(1)
    expect(choose.mock.calls[0][0].id).toBe('four')
    expect(input.getAttribute('aria-expanded')).toBe('false')
  })

  test('skips disabled options and never commits them', async () => {
    const choose = vi.fn()
    const ui = render(SearchChoice, {
      label: 'Tag',
      options: [{ id: 'off', name: 'Disabled choice', disabled: true }, { id: 'ok', name: 'Enabled choice' }],
      selectedId: null,
      choose,
    })
    const input = ui.getByRole('combobox', { name: 'Tag' }) as HTMLInputElement
    await openByFocus(input)
    await vi.waitFor(() => {
      const activeId = input.getAttribute('aria-activedescendant')
      expect(activeId).toBeTruthy()
      expect(document.getElementById(activeId!)?.textContent).toContain('Enabled choice')
    })
    await fireEvent.keyDown(input, { key: 'Enter' })
    await tick()
    expect(choose).toHaveBeenCalledTimes(1)
    expect(choose.mock.calls[0][0]).toMatchObject({ id: 'ok', name: 'Enabled choice' })
  })

  test('keeps no value, explicit empty-ID sentinel and ordinary IDs distinct and preserves option payloads', async () => {
    const choose = vi.fn()
    const richOption = { id: 'performer-7', name: 'Ada', image_path: null, gender: 'FEMALE' }
    const ui = render(SearchChoice, {
      label: 'Recording',
      options: [{ id: '', name: 'Any recording' }, { id: 'rec-1', name: 'Radio Edit' }],
      selectedId: null,
      choose,
    })
    const input = ui.getByRole('combobox', { name: 'Recording' })
    expect(input).toHaveProperty('value', '')
    await openByFocus(input)
    expect(ui.getByRole('option', { name: 'Any recording' }).getAttribute('aria-selected')).toBe('false')
    await fireEvent.keyDown(input, { key: 'Enter' })
    await tick()
    expect(choose).toHaveBeenLastCalledWith({ id: '', name: 'Any recording' })

    await ui.rerender({ label: 'Recording', options: [{ id: '', name: 'Any recording' }, { id: 'rec-1', name: 'Radio Edit' }], selectedId: '', selected: 'Any recording', choose })
    await tick()
    expect(input).toHaveProperty('value', 'Any recording')
    await openByFocus(input)
    expect(ui.getByRole('option', { name: 'Any recording' }).getAttribute('aria-selected')).toBe('true')
    await fireEvent.keyDown(input, { key: 'Escape' })
    await tick()
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input).toHaveProperty('value', 'Any recording')
    expect(choose).toHaveBeenCalledTimes(1)

    const rich = render(SearchChoice, { label: 'Performer', options: [richOption], selectedId: null, choose })
    const richInput = rich.getByRole('combobox', { name: 'Performer' })
    await openByFocus(richInput)
    await fireEvent.keyDown(richInput, { key: 'Enter' })
    await tick()
    expect(choose).toHaveBeenLastCalledWith(richOption)
  })

  test('clear intent is separate from text and only appears for a committed ordinary ID', async () => {
    const clear = vi.fn()
    const ui = render(SearchChoice, {
      label: 'Recording',
      options: [{ id: '', name: 'Any recording' }, { id: 'rec-1', name: 'Radio Edit' }],
      selectedId: 'rec-1',
      selected: 'Radio Edit',
      choose: vi.fn(),
      onClear: clear,
    })
    const input = ui.getByRole('combobox', { name: 'Recording' }) as HTMLInputElement
    expect(input).toHaveProperty('value', 'Radio Edit')
    await openByFocus(input)
    input.value = 'Ra'
    await fireEvent.input(input)
    await tick()
    expect(clear).not.toHaveBeenCalled()
    await fireEvent.click(ui.getByRole('button', { name: 'Clear Recording' }))
    await tick()
    expect(clear).toHaveBeenCalledTimes(1)

    await ui.rerender({ label: 'Recording', options: [{ id: '', name: 'Any recording' }, { id: 'rec-1', name: 'Radio Edit' }], selectedId: '', selected: 'Any recording', choose: vi.fn(), onClear: clear })
    await tick()
    expect(ui.queryByRole('button', { name: 'Clear Recording' })).toBeNull()
  })

  test('loads remote rows with the existing debounce, paging, no double-filtering and retry', async () => {
    let attempts = 0
    const load = vi.fn(async (query: string, page: number, signal: AbortSignal) => {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
      if (page === 1 && query === '' && attempts++ === 0) throw new Error('offline')
      if (query === 'Mismatch') return { rows: [{ id: 'remote', name: 'Server row' }], count: 1 }
      if (page === 2) return { rows: [{ id: 'two', name: 'Second page' }], count: 24 }
      return { rows: [{ id: 'one', name: `Page one ${query}` }], count: 24 }
    })
    const choose = vi.fn()
    const ui = render(SearchChoice, {
      label: 'Performer',
      options: [],
      selectedId: null,
      choose,
      load,
      rich: true,
    })
    const input = ui.getByRole('combobox', { name: 'Performer' }) as HTMLInputElement
    await openByFocus(input)
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1), { timeout: 1000 })
    await vi.waitFor(() => expect(ui.getByText('Cannot load choices.')).toBeTruthy(), { timeout: 1000 })
    expect(load.mock.calls[0][0]).toBe('')
    expect(load.mock.calls[0][1]).toBe(1)

    await fireEvent.click(ui.getByText('Retry').closest('button')!)
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2), { timeout: 1000 })
    await vi.waitFor(() => expect(ui.getByText('Page one')).toBeTruthy(), { timeout: 1000 })
    const nextButton = ui.getByText('Next', { selector: 'button' }) as HTMLButtonElement
    const previousButton = ui.getByText('Previous', { selector: 'button' }) as HTMLButtonElement
    expect(nextButton.disabled).toBe(false)
    expect(previousButton.disabled).toBe(true)

    await fireEvent.click(nextButton)
    await vi.waitFor(() => expect(load).toHaveBeenCalledWith('', 2, expect.any(AbortSignal)), { timeout: 1000 })
    await vi.waitFor(() => expect(ui.getByText('Second page')).toBeTruthy(), { timeout: 1000 })
    expect((ui.getByText('Next', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(true)
    expect(document.getElementById(input.getAttribute('aria-activedescendant')!)?.textContent).toContain('Second page')

    input.value = 'Mismatch'
    await fireEvent.input(input)
    await vi.waitFor(() => expect(load).toHaveBeenCalledWith('Mismatch', 1, expect.any(AbortSignal)), { timeout: 1000 })
    await vi.waitFor(() => expect(ui.getByText('Server row')).toBeTruthy(), { timeout: 1000 })
    expect(ui.queryByText('Page one Mismatch')).toBeNull()
  })

  test('debounces rapid input, aborts on close/unmount and ignores a late response that ignores abort', async () => {
    let resolveLate!: (value: { rows: { id: string; name: string }[]; count: number }) => void
    let lastSignal: AbortSignal | undefined
    const load = vi.fn((query: string, _page: number, signal: AbortSignal) => {
      lastSignal = signal
      if (query === 'slow') return new Promise<{ rows: { id: string; name: string }[]; count: number }>(resolve => { resolveLate = resolve })
      return Promise.resolve({ rows: [{ id: 'fresh', name: 'Fresh result' }], count: 1 })
    })
    const ui = render(SearchChoice, { label: 'Tag', options: [], selectedId: null, choose: vi.fn(), load })
    const input = ui.getByRole('combobox', { name: 'Tag' }) as HTMLInputElement
    await openByFocus(input)
    input.value = 'slow'
    await fireEvent.input(input)
    await vi.waitFor(() => expect(load).toHaveBeenCalledWith('slow', 1, expect.any(AbortSignal)), { timeout: 1000 })
    expect(lastSignal?.aborted).toBe(false)
    input.value = 'fresh'
    await fireEvent.input(input)
    await vi.waitFor(() => expect(load).toHaveBeenCalledWith('fresh', 1, expect.any(AbortSignal)), { timeout: 1000 })
    expect(lastSignal?.aborted).toBe(false)
    resolveLate({ rows: [{ id: 'stale', name: 'Stale result' }], count: 1 })
    await wait(20)
    await tick()
    expect(ui.queryByText('Stale result')).toBeNull()
    expect(ui.getByText('Fresh result')).toBeTruthy()

    const pending = new Promise<{ rows: { id: string; name: string }[]; count: number }>(() => {})
    load.mockImplementationOnce((_query, _page, signal) => {
      lastSignal = signal
      return pending
    })
    input.value = 'another'
    await fireEvent.input(input)
    await vi.waitFor(() => expect(lastSignal?.aborted).toBe(false), { timeout: 1000 })
    ui.unmount()
    expect(lastSignal?.aborted).toBe(true)
  })

  test('keeps Escape closed and restores the committed display on reopen', async () => {
    const choose = vi.fn()
    const ui = render(SearchChoice, {
      label: 'Song',
      options,
      selectedId: 'one',
      selected: 'Night Signal',
      choose,
    })
    const input = ui.getByRole('combobox', { name: 'Song' }) as HTMLInputElement
    expect(input).toHaveProperty('value', 'Night Signal')
    await openByFocus(input)
    expect(input).toHaveProperty('value', '')
    input.value = 'second'
    await fireEvent.input(input)
    await tick()
    await fireEvent.keyDown(input, { key: 'Escape' })
    await tick()
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input).toHaveProperty('value', 'Night Signal')
    expect(choose).not.toHaveBeenCalled()
    await openByFocus(input)
    expect(input).toHaveProperty('value', '')
  })
  test('add-only selection clears pending typing after closing and preserves payload', async () => {
    const choose = vi.fn()
    const ui = render(SearchChoice, {
      label: 'Performers',
      options,
      choose,
    })
    const input = ui.getByRole('combobox', { name: 'Performers' }) as HTMLInputElement
    await openByFocus(input)
    input.value = 'second'
    await fireEvent.input(input)
    await tick()
    await fireEvent.keyDown(input, { key: 'ArrowDown' })
    await tick()
    await fireEvent.keyDown(input, { key: 'Enter' })
    await tick()
    expect(choose).toHaveBeenCalledTimes(1)
    expect(choose.mock.calls[0][0]).toMatchObject({ id: 'four', name: 'Second Work', meta: 'Performer #4' })
    await vi.waitFor(() => expect(input.value).toBe(''))
    expect(input.getAttribute('aria-expanded')).toBe('false')
  })

  test('blur closes pending text and restores the committed display without choosing', async () => {
    const choose = vi.fn()
    const ui = render(SearchChoice, {
      label: 'Song',
      options,
      selectedId: 'one',
      selected: 'Night Signal',
      choose,
    })
    const input = ui.getByRole('combobox', { name: 'Song' }) as HTMLInputElement
    await openByFocus(input)
    input.value = 'second'
    await fireEvent.input(input)
    await tick()
    input.blur()
    await tick()
    await wait(10)
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input).toHaveProperty('value', 'Night Signal')
    expect(choose).not.toHaveBeenCalled()
    await openByFocus(input)
    expect(input).toHaveProperty('value', '')
  })

  test('Enter before an enabled option exists never chooses', async () => {
    const choose = vi.fn()
    const ui = render(SearchChoice, { label: 'Tag', options: [], selectedId: null, choose })
    const input = ui.getByRole('combobox', { name: 'Tag' })
    await openByFocus(input)
    await fireEvent.keyDown(input, { key: 'Enter' })
    await tick()
    expect(choose).not.toHaveBeenCalled()
  })

})
