<script lang="ts">
  import SearchChoice from '../src/ui/shared/SearchChoice.svelte'
  import Confirm from '../src/ui/shared/Confirm.svelte'

  let { label: _label, choose: _choose }: { label?: string; choose?: (choice: { id: string; name: string }) => void } = $props()
  let dialog = $state<Confirm>()
  let last = $state('')

  const options = [
    { id: 'work-a', name: 'Night Signal' },
    { id: 'work-b', name: 'Second Work' },
    { id: 'work-c', name: 'Archived Work' },
  ]
</script>

<button data-testid="dialog-opener" onclick={() => dialog?.show()}>Open dialog</button>
<Confirm bind:this={dialog} title="Nested picker dialog" action="Apply" confirm={() => { last = last || 'confirmed' }}>
  <SearchChoice label="Song" {options} selection={null} choose={item => { last = item.id }} />
  <p data-testid="dialog-choice">{last || 'none'}</p>
</Confirm>
