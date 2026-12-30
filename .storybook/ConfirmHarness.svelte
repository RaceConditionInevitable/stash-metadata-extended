<script lang="ts">
  import Confirm from '../src/ui/shared/Confirm.svelte'

  let {
    title = 'Discard scene edits?',
    action = 'Discard edits',
    tone = 'danger',
    blocked = false,
    confirm = () => {},
    cancel = () => {},
  }: {
    title?: string
    action?: string
    tone?: 'success' | 'danger'
    blocked?: boolean
    confirm?: () => void
    cancel?: () => void
  } = $props()

  let dialog = $state<Confirm>()
  let result = $state('idle')
</script>

<button type="button" onclick={() => dialog?.show()}>Open confirmation</button>
<p data-testid="confirm-result">{result}</p>
<Confirm bind:this={dialog} {title} {action} {tone} {blocked}
  confirm={() => { result = 'confirmed'; confirm() }} cancel={() => { result = 'cancelled'; cancel() }}>
  <p>Unsaved changes and captured frames will be discarded.</p>
</Confirm>
