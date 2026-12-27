import type { Recording, Scene, Song, SongUsage } from './model.ts'

export const songOrders = ['Title A–Z', 'Title Z–A'] as const
export type SongOrder = typeof songOrders[number]

export function compareSongTitles(a: Song, b: Song, order: SongOrder) {
  const result = a.title.localeCompare(b.title, 'en')
  return (order === 'Title Z–A' ? -result : result) || a.id.localeCompare(b.id, 'en')
}

export function filterSongs(songs: readonly Song[], search: string, includeArchived: boolean) {
  const query = search.trim().toLowerCase()
  return songs.filter(song => (includeArchived || !song.archived) &&
    (!query || [song.title, ...song.artists, ...(song.aliases ?? [])]
      .some(value => value.toLowerCase().includes(query))))
}

export function sortSongs(songs: readonly Song[], order: SongOrder) {
  return [...songs].sort((a, b) => compareSongTitles(a, b, order))
}

export function recordingsFor(recordings: readonly Recording[], songId: string) {
  return recordings.filter(recording => recording.songId === songId)
}

export function defaultRecording(recordings: readonly Recording[], songId: string) {
  const rows = recordingsFor(recordings, songId)
  return rows.find(recording => !recording.archived) ?? rows.find(recording => recording.archived)
}

export function recordingUsageCount(doc: Scene, recordingId: string) {
  return doc.songUsages.filter(usage => usage.identityStatus === 'identified' &&
    usage.recordingId === recordingId).length
}

export function unknownUsages<T extends { doc: Scene; row: { id: string } }>(rows: readonly T[]) {
  return rows.flatMap(item => item.doc.songUsages
    .filter(usage => usage.identityStatus === 'unknown')
    .map(usage => ({ ...item, usage })))
}

export function uniqueUsageCount(doc: Scene, recordingId: string) {
  return new Set(doc.songUsages.filter(usage => usage.identityStatus === 'identified' &&
    usage.recordingId === recordingId).map(usage => usage.id)).size
}

export function linkedScenes<T extends { doc: Scene; row: { id: string } }>(
  rows: readonly T[], recordingId: string
) {
  return rows.flatMap(item => {
    const usages = item.doc.songUsages.filter(usage => usage.identityStatus === 'identified' &&
      usage.recordingId === recordingId)
    return usages.length ? [{ ...item, usages, count: usages.length }] : []
  })
}

export type SoundtrackReferenceKind = 'usage' | 'assignment' | 'review'
export type SoundtrackReference = {
  kind: SoundtrackReferenceKind
  id: string
  referenceType?: 'song' | 'recording'
  referenceId?: string
}

// Archive protection must consider every typed catalogue reference, not only
// the recording currently displayed. Rows are already validated evidence.
export function soundtrackReferences<T extends { doc: Scene }>(
  rows: readonly T[], ids: ReadonlySet<string>
) {
  return rows.flatMap(item => {
    const references: SoundtrackReference[] = []
    for (const usage of item.doc.songUsages) {
      if (usage.identityStatus === 'identified' && ids.has(usage.recordingId))
        references.push({ kind: 'usage', id: usage.id, referenceType: 'recording', referenceId: usage.recordingId })
    }
    for (const assignment of item.doc.assignments) {
      for (const ref of Object.values(assignment.slots).flat()) {
        if ((ref.type === 'song' || ref.type === 'recording') && ids.has(ref.id))
          references.push({ kind: 'assignment', id: assignment.id, referenceType: ref.type, referenceId: ref.id })
      }
    }
    for (const review of item.doc.reviewStates) {
      const entity = review.entity
      if ((entity.type === 'song' || entity.type === 'recording') && ids.has(entity.id))
        references.push({ kind: 'review', id: review.questionId, referenceType: entity.type, referenceId: entity.id })
    }
    return references.length ? [{ ...item, references }] : []
  })
}
