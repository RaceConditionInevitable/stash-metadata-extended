<script lang="ts">
  import SearchChoice from '../src/ui/shared/SearchChoice.svelte'
  import Confirm from '../src/ui/shared/Confirm.svelte'

  let { label: _label, choose: _choose }: { label?: string; choose?: (choice: { id: string; name: string }) => void } = $props()
  let dialog = $state<Confirm>()
  let host = $state<HTMLDivElement | null>(null)
  let last = $state('')

  function windowKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    const element = host?.querySelector<HTMLDialogElement>('dialog[open]')
    if (!element || element.querySelector('[role=listbox]')) return
    event.preventDefault()
    element.dispatchEvent(new Event('cancel', { cancelable: true }))
  }

  const options = [
    { id: 'work-a', name: 'Night Signal' },
    { id: 'work-b', name: 'Second Work' },
    { id: 'work-c', name: 'Archived Work' },
  ]
</script>

<svelte:window onkeydown={windowKeydown} />
<div bind:this={host}>
<button data-testid="dialog-opener" onclick={() => dialog?.show()}>Open dialog</button>
<Confirm bind:this={dialog} title="Nested picker dialog" action="Apply" confirm={() => { last = last || 'confirmed' }}>
  <SearchChoice label="Song" {options} selectedId={null} selected="" choose={item => { last = item.id }} />
  <p data-testid="dialog-choice">{last || 'none'}</p>
</Confirm>
</div>
