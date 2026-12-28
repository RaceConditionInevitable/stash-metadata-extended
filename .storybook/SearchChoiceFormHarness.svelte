<script lang="ts">
  import SearchChoice from '../src/ui/shared/SearchChoice.svelte'

  let { label: _label, choose: _choose }: { label?: string; choose?: (choice: { id: string; name: string }) => void } = $props()
  let submits = $state(0)
  let chosen = $state('')
  const options = [
    { id: 'work-a', name: 'Night Signal' },
    { id: 'work-b', name: 'Second Work' },
    { id: 'work-c', name: 'Archived Work' },
  ]
</script>

<form onsubmit={event => { event.preventDefault(); submits += 1 }}>
  <SearchChoice label="Song" {options} selectedId={null} selected="" choose={item => { chosen = item.id }} />
  <button type="submit">Submit outer form</button>
</form>
<p data-testid="form-submits">{submits}</p>
<p data-testid="form-chosen">{chosen || 'none'}</p>
