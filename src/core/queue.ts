export const queueLimit = 20000

export type QueuePosition = {
  ids: string[]
  cursor: number
  profile: string
}

export function queueCurrent(queue: Pick<QueuePosition,'ids'|'cursor'>) {
  return queue.cursor < queue.ids.length ? queue.ids[queue.cursor] : undefined
}

export function queueEnded(queue: Pick<QueuePosition,'ids'|'cursor'>) {
  return queue.cursor >= queue.ids.length
}

function unique(ids: readonly string[]) {
  return [...new Set(ids.filter(Boolean))]
}

function clamp(queue: QueuePosition) {
  return {...queue, ids: [...queue.ids], cursor: Math.max(0, Math.min(queue.ids.length, queue.cursor))}
}

export function appendQueue(current: QueuePosition, add: readonly string[], selectedProfile: string): QueuePosition {
  if(!current.ids.length) return replaceQueue(add, selectedProfile)
  const existing = new Set(current.ids)
  const additions = unique(add).filter(id => !existing.has(id))
  if(!additions.length) return clamp(current)
  const ids = [...current.ids, ...additions]
  const ended = queueEnded(current)
  return {ids, cursor: ended ? current.ids.length : current.cursor, profile: current.profile}
}

export function replaceQueue(ids: readonly string[], profile: string): QueuePosition {
  return {ids: unique(ids), cursor: 0, profile}
}

export function moveQueue(current: QueuePosition, index: number, delta: number): QueuePosition {
  const next = clamp(current)
  const target = index + delta
  if(index < 0 || index >= next.ids.length || target < 0 || target >= next.ids.length) return next
  const currentId = queueCurrent(next)
  const ids = [...next.ids]
  ;[ids[index], ids[target]] = [ids[target], ids[index]]
  return {ids, cursor: currentId === undefined ? ids.length : ids.indexOf(currentId), profile: next.profile}
}

export function removeQueue(current: QueuePosition, index: number): QueuePosition {
  const next = clamp(current)
  if(index < 0 || index >= next.ids.length) return next
  const ended = queueEnded(next)
  const ids = next.ids.filter((_, i) => i !== index)
  let cursor: number
  if(ended) cursor = ids.length
  else if(index < next.cursor) cursor = next.cursor - 1
  else cursor = next.cursor
  return {ids, cursor: Math.max(0, Math.min(ids.length, cursor)), profile: next.profile}
}

export function setQueueCursor(current: QueuePosition, cursor: number): QueuePosition {
  return {...clamp(current), cursor: Math.max(0, Math.min(current.ids.length, cursor))}
}

export function restartQueue(current: QueuePosition): QueuePosition {
  return {...clamp(current), cursor: 0}
}

export function queueChanged(a: Pick<QueuePosition,'ids'|'cursor'>, b: Pick<QueuePosition,'ids'|'cursor'>) {
  return a.cursor !== b.cursor || a.ids.length !== b.ids.length || a.ids.some((id, index) => id !== b.ids[index])
}

// Rebase staged order/removals after an external change has been explicitly
// reviewed. External additions are never removed; the saved profile wins.
export function reapplyQueueDraft(base: QueuePosition, fresh: QueuePosition, staged: QueuePosition): QueuePosition {
  const removed = new Set(base.ids.filter(id => !staged.ids.includes(id)))
  const kept = fresh.ids.filter(id => !removed.has(id))
  const keptSet = new Set(kept)
  const ordered = staged.ids.filter((id, index) => keptSet.has(id) && staged.ids.indexOf(id) === index)
  const orderedSet = new Set(ordered)
  const ids = [...ordered, ...kept.filter(id => !orderedSet.has(id))]
  let cursor: number
  if(queueEnded(staged)) cursor = ids.length
  else {
    const currentId = queueCurrent(staged)
    cursor = currentId !== undefined && ids.includes(currentId)
      ? ids.indexOf(currentId)
      : Math.min(staged.cursor, ids.length)
  }
  return {ids, cursor, profile: fresh.profile}
}
