<script lang="ts">
  import { tick } from 'svelte'
  import { Combobox } from 'bits-ui'
  import { portrait } from '../../adapters/stash/sceneEdit'
  import Cover from './Cover.svelte'

  export type SearchChoiceOption = {
    id: string
    name: string
    image_path?: string | null
    gender?: string | null
    disabled?: boolean
    meta?: string
  }

  type Props = {
    label: string
    options?: readonly SearchChoiceOption[]
    selected?: string
    selectedId?: string | null
    choose: (choice: SearchChoiceOption) => void
    load?: (query: string, page: number, signal: AbortSignal) => Promise<{ rows: readonly SearchChoiceOption[]; count: number }>
    disabled?: boolean
    rich?: boolean
    optionMeta?: (choice: SearchChoiceOption) => string | undefined
    onClear?: () => void
  }

  let {
    label,
    options = [],
    selected = '',
    selectedId = undefined,
    choose,
    load,
    disabled = false,
    rich = false,
    optionMeta,
    onClear,
  }: Props = $props()

  const inputId = $props.id()
  const valuePrefix = 'smx-choice:'
  const pageSize = 12
  const encode = (id: string) => valuePrefix + id
  const decode = (value: string) => value.startsWith(valuePrefix) ? value.slice(valuePrefix.length) : null

  let open = $state(false)
  let bitsValue = $state('')
  let query = $state('')
  let page = $state(1)
  let retry = $state(0)
  let remote = $state.raw<{ rows: readonly SearchChoiceOption[]; count: number }>()
  let loading = $state(false)
  let failed = $state(false)
  let remoteCount = $state(0)
  let input = $state<HTMLInputElement | null>(null)
  let wrapper = $state<HTMLDivElement | null>(null)
  let previousButton = $state<HTMLButtonElement | null>(null)
  let nextButton = $state<HTMLButtonElement | null>(null)
  let suppressFocusOpen = false
  let pendingPageFocus: 'previous' | 'next' | null = null
  let requestSerial = 0

  const selectedOption = $derived(selectedId !== undefined && selectedId !== null
    ? [...options, ...(remote?.rows ?? [])].find(option => option.id === selectedId)
    : undefined)
  const committedLabel = $derived(selectedId === undefined
    ? selected
    : selectedId === null
      ? ''
      : selectedOption?.name ?? selected)
  const displayValue = $derived(open ? query : committedLabel)
  const controlledValue = () => selectedId === undefined || selectedId === null ? '' : encode(selectedId)
  const rows = $derived(load
    ? remote?.rows ?? []
    : options.filter(option => option.name.toLowerCase().includes(query.trim().toLowerCase())))
  const encodedItems = $derived([...options, ...(remote?.rows ?? [])]
    .filter((option, index, all) => all.findIndex(item => item.id === option.id) === index)
    .map(option => ({ value: encode(option.id), label: option.name, disabled: option.disabled ?? false })))
  const clearVisible = $derived(!!onClear && selectedId !== undefined && selectedId !== null && selectedId !== '')
  const pagingVisible = $derived(remoteCount > 0 && (page > 1 || page * pageSize < remoteCount))
  const footerFocusable = $derived(!!load && (failed || pagingVisible))

  $effect(() => {
    bitsValue = controlledValue()
  })

  $effect(() => {
    const active = open && !!load && !disabled
    if (!active) {
      loading = false
      failed = false
      remote = undefined
      return
    }
    const reader = load!
    const search = query
    const requestedPage = page
    const request = ++requestSerial
    retry
    const controller = new AbortController()
    remote = undefined
    loading = true
    failed = false
    const timer = setTimeout(() => {
      Promise.resolve()
        .then(() => reader(search, requestedPage, controller.signal))
        .then(result => {
          if (controller.signal.aborted || request !== requestSerial) return
          remote = result
          remoteCount = result.count
          loading = false
          failed = false
        })
        .catch(() => {
          if (controller.signal.aborted || request !== requestSerial) return
          loading = false
          failed = true
          remote = undefined
        })
    }, 180)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  })

  $effect(() => {
    if (!open && input && input.value !== committedLabel) input.value = committedLabel
  })

  $effect(() => {
    if (disabled && open) changeOpen(false)
  })

  $effect(() => {
    if (loading || !open || !pendingPageFocus) return
    const direction = pendingPageFocus
    pendingPageFocus = null
    if (wrapper?.contains(document.activeElement)) return
    const target = direction === 'next'
      ? nextButton && !nextButton.disabled ? nextButton : previousButton
      : previousButton && !previousButton.disabled ? previousButton : nextButton
    if (target && !target.disabled) target.focus()
    else input?.focus()
  })

  function changeOpen(next: boolean) {
    if (open === next) return
    open = next
    query = ''
    page = 1
    remoteCount = 0
    remote = undefined
    failed = false
    loading = false
    pendingPageFocus = null
    if (!next && bitsValue !== controlledValue()) void tick().then(() => { bitsValue = controlledValue() })
  }

  function handleFocus() {
    if (disabled) return
    if (suppressFocusOpen) {
      suppressFocusOpen = false
      return
    }
    if (!open) changeOpen(true)
  }

  function handleInput(event: Event & { currentTarget: HTMLInputElement }) {
    if (event.currentTarget.value !== query) {
      query = event.currentTarget.value
      page = 1
      remoteCount = 0
    }
  }

  function selectedOptionFor(id: string) {
    return rows.find(option => option.id === id || undefined)
      ?? [...options, ...(remote?.rows ?? [])].find(option => option.id === id)
  }

  function handleValueChange(value: string) {
    const id = decode(value)
    if (id === null) return
    const choice = selectedOptionFor(id)
    if (!choice || choice.disabled) return
    bitsValue = encode(choice.id)
    choose(choice)
  }

  function handleInteractOutside(event: PointerEvent) {
    if (event.target instanceof Node && wrapper?.contains(event.target)) event.preventDefault()
  }

  function handlePointerMoveCapture(event: PointerEvent) {
    if (event.target instanceof Element && event.target.closest('[data-disabled]')) event.stopPropagation()
  }

  function handleKeydownCapture(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      changeOpen(false)
      input?.focus()
      return
    }
    if (event.key !== 'Tab' || event.shiftKey || !open || event.target !== input || !footerFocusable) return
    event.stopPropagation()
  }

  function handleFocusOut(event: FocusEvent & { currentTarget: HTMLDivElement }) {
    const next = event.relatedTarget
    if (next instanceof Node && event.currentTarget.contains(next)) return
    setTimeout(() => {
      if (!open || loading || pendingPageFocus) return
      if (wrapper && !wrapper.contains(document.activeElement)) changeOpen(false)
    }, 0)
  }

  function keepFocus(event: MouseEvent) {
    event.preventDefault()
  }

  function cssText(style: unknown) {
    if (typeof style === 'string') return style
    if (!style || typeof style !== 'object') return ''
    return Object.entries(style as Record<string, string | number | undefined>)
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .map(([key, value]) => `${key.startsWith('--') ? key : key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase())}:${value}`)
      .join(';')
  }

  function metaFor(choice: SearchChoiceOption) {
    return choice.meta ?? optionMeta?.(choice) ?? (rich ? `Performer #${choice.id}` : undefined)
  }

  async function clearSelection() {
    query = ''
    if (open) changeOpen(false)
    onClear?.()
    await tick()
    suppressFocusOpen = true
    input?.focus()
    setTimeout(() => { suppressFocusOpen = false }, 0)
  }

  async function retryLoad() {
    retry += 1
    await tick()
    input?.focus()
  }

  function changePage(next: number) {
    if (next < 1 || (remoteCount > 0 && next > Math.max(1, Math.ceil(remoteCount / pageSize)))) return
    pendingPageFocus = next > page ? 'next' : 'previous'
    page = next
  }
</script>

<label for={inputId}>{label}</label>
<div class="search" bind:this={wrapper} onkeydowncapture={handleKeydownCapture} onpointermovecapture={handlePointerMoveCapture} onfocusout={handleFocusOut}>
  <Combobox.Root
    type="single"
    value={bitsValue}
    onValueChange={handleValueChange}
    open={open}
    onOpenChange={changeOpen}
    inputValue={displayValue}
    items={encodedItems}
    disabled={disabled}
    allowDeselect={false}
    loop={false}
  >
    <div class="control">
      <Combobox.Input
        id={inputId}
        bind:ref={input}
        autocomplete="off"
        placeholder={'Search ' + label.toLowerCase() + '…'}
        onfocus={handleFocus}
        onclick={() => { if (!disabled && !open) changeOpen(true) }}
        oninput={handleInput}
      />
      {#if clearVisible}
        <button type="button" class="clear" aria-label={'Clear ' + label} title={'Clear ' + label} onclick={() => void clearSelection()}>×</button>
      {/if}
    </div>
    <Combobox.Content
      side="bottom"
      align="start"
      sideOffset={2}
      alignOffset={0}
      collisionPadding={8}
      avoidCollisions={true}
      strategy="fixed"
      preventScroll={false}
      escapeKeydownBehavior="close"
      onInteractOutside={handleInteractOutside}
    >
      {#snippet child({ props, wrapperProps })}
        <div
          {...wrapperProps}
          class="menu-shell"
          style={`${cssText(wrapperProps.style)};z-index:5;min-width:var(--bits-floating-anchor-width);max-width:min(440px,calc(100vw - 16px))`}
        >
          <div {...props} class="menu-list" aria-label={'Available ' + label.toLowerCase()}>
            <Combobox.Viewport class="menu-viewport">
              {#each rows as choice (choice.id)}
                <Combobox.Item
                  value={encode(choice.id)}
                  label={choice.name}
                  disabled={choice.disabled ?? false}
                  class={rich ? 'choice-item rich' : 'choice-item'}
                >
                  <span class="option-body">
                    {#if rich}
                      <span class="option-art" aria-hidden="true">
                        {#if choice.image_path && portrait(choice)}
                          <img src={portrait(choice)} alt="" />
                        {:else}
                          <Cover kind="character" id={'performer/' + choice.id} />
                        {/if}
                      </span>
                    {/if}
                    <span class="option-copy">
                      <span class="option-label">{choice.name}</span>
                      {#if metaFor(choice)}
                        <span class="option-meta">{metaFor(choice)}</span>
                      {/if}
                    </span>
                    <span class="option-check" aria-hidden="true">✓</span>
                  </span>
                </Combobox.Item>
              {/each}
            </Combobox.Viewport>
          </div>
          {#if load}
            {#if failed}
              <div class="menu-message" role="alert">
                <span>Cannot load choices.</span>
                <button type="button" class="menu-action" onmousedown={keepFocus} onclick={() => void retryLoad()}>Retry</button>
              </div>
            {:else if loading}
              <div class="menu-message" role="status">Loading…</div>
            {:else if !rows.length}
              <div class="menu-message" role="status">No matches</div>
            {/if}
            {#if pagingVisible}
              <div class="menu-pages">
                <button type="button" bind:this={previousButton} disabled={page <= 1} aria-label="Previous page" onmousedown={keepFocus} onclick={() => changePage(page - 1)}>Previous</button>
                <span>Page {page} of {Math.max(1, Math.ceil(remoteCount / pageSize))}</span>
                <button type="button" bind:this={nextButton} disabled={page * pageSize >= remoteCount} aria-label="Next page" onmousedown={keepFocus} onclick={() => changePage(page + 1)}>Next</button>
              </div>
            {/if}
          {:else if !rows.length}
            <div class="menu-message" role="status">No matches</div>
          {/if}
        </div>
      {/snippet}
    </Combobox.Content>
  </Combobox.Root>
</div>

<style>
  label { display: block; font-size: 13px; margin: 6px 0 4px; }
  .search { position: relative; min-width: 0; }
  .control { position: relative; display: flex; align-items: center; min-width: 0; }
  .control :global(input) { width: 100%; min-width: 0; }
  .clear { position: absolute; right: 2px; top: 50%; transform: translateY(-50%); min-height: 24px; min-width: 28px; padding: 0 4px; border: 0; background: transparent; color: var(--sub); line-height: 1; }
  .clear:hover { color: var(--ink); }
  .search :global(.menu-shell) { z-index: 5; background: var(--panel); border: 1px solid var(--edge); border-radius: var(--radius); overflow: hidden; color: var(--ink); }
  .search :global(.menu-list) { max-height: 220px; overflow: hidden; padding: 0; }
  .search :global(.menu-viewport) { max-height: 220px; overflow-y: auto; padding: 4px; }
  .search :global(.choice-item) { display: block; cursor: pointer; color: var(--ink); font-size: 13px; }
  .search :global(.choice-item[data-highlighted]) { background: var(--active); color: var(--accent); }
  .search :global(.choice-item[data-selected]) { color: var(--accent); }
  .search :global(.choice-item[data-disabled]) { color: var(--sub); opacity: .55; cursor: not-allowed; }
  .option-body { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 4px 6px; }
  .option-copy { display: grid; min-width: 0; flex: 1; gap: 1px; }
  .option-label { overflow-wrap: anywhere; }
  .option-meta { font-size: 12px; color: var(--sub); overflow-wrap: anywhere; }
  .option-check { visibility: hidden; color: var(--accent); flex: none; }
  .search :global(.choice-item[data-selected] .option-check) { visibility: visible; }
  .option-art { display: grid; place-items: center; width: 24px; height: 36px; flex: none; border: 1px solid var(--line); background: var(--raised); overflow: hidden; }
  .option-art :global(img) { display: block; width: 100%; height: 100%; object-fit: contain; }
  .menu-message { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 8px; color: var(--sub); font-size: 12px; border-top: 1px solid var(--line); }
  .menu-message:first-child { border-top: 0; }
  .menu-action { min-height: 24px; padding: 1px 6px; font-size: 12px; }
  .menu-pages { display: flex; justify-content: space-between; align-items: center; gap: 4px; padding: 4px 6px; border-top: 1px solid var(--line); font-size: 12px; color: var(--sub); }
  .menu-pages button { min-height: 24px; padding: 1px 6px; font-size: 12px; }
</style>
