<script lang="ts">
  import type { Snippet } from 'svelte'
  import { tick, untrack } from 'svelte'
  import type { Signature } from '../src/core/model'
  import SignatureTabs from '../src/ui/taxonomy/SignatureTabs.svelte'
  import Signatures, { type SignaturePreset } from '../src/ui/taxonomy/Signatures.svelte'

  let {
    signatures,
    selected: initialSelected = 0,
    add,
    showAdd = false,
    editing = true,
    panel: _panel,
    maxWidth,
  }: {
    signatures: Signature[]
    selected?: number
    add?: () => void
    showAdd?: boolean
    editing?: boolean
    panel?: Snippet<[number]>
    maxWidth?: number
  } = $props()

  let values = $state<Signature[]>(untrack(() => structuredClone(signatures)))
  let selected = $state(untrack(() => initialSelected))
  let preset = $state<SignaturePreset>('Simple')
  let tabs = $state<SignatureTabs>()
  let editor = $state<Signatures>()

  function removed() {
    void tick().then(() => tabs?.focusActive())
  }

</script>

{#snippet panel(index:number)}
    <Signatures bind:this={editor} bind:values bind:selected {editing} bind:preset onremoved={removed}/>
  {/snippet}

<div style:max-width={maxWidth ? maxWidth + 'px' : undefined}>
  <SignatureTabs bind:this={tabs} signatures={values} bind:selected
    add={showAdd ? () => editor?.openAdd() : add} {panel}/>
</div>
