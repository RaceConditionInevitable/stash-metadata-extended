<script lang="ts">
  import Review from '../src/ui/shared/Review.svelte'
  import Notice from '../src/ui/shared/Notice.svelte'

  let {
    changes,
    noticeKind,
    noticeMessage,
    blocked = false,
  }: {
    changes: { label: string; before: string; after: string; conflict?: boolean }[]
    noticeKind?: 'loading' | 'empty' | 'missing' | 'permission' | 'error' | 'partial' | 'success' | 'unsaved' | 'conflict'
    noticeMessage?: string
    blocked?: boolean
  } = $props()
</script>

<div class="smx-section">
  {#if noticeKind && noticeMessage}
    <Notice kind={noticeKind} message={noticeMessage} />
  {/if}
  <Review {changes} />
  {#if blocked}
    <div class="smx-actions">
      <button type="button" data-primary disabled>Save changes</button>
    </div>
  {/if}
</div>
