import { z } from 'zod'

export const intervalSchema = z.strictObject({
  start: z.number().nonnegative(),
  end: z.number().positive()
}).refine(range => range.start < range.end, 'Interval must have positive length')

export type Interval = z.infer<typeof intervalSchema>

// Keep adjacent half-open ranges distinct. A shared endpoint is not an overlap.
export const intervalsSchema = z.array(intervalSchema)
  .transform(ranges => [...ranges].sort((a, b) => a.start - b.start || a.end - b.end))
  .refine(ranges => ranges.every((r, i) => i === 0 || ranges[i - 1].end <= r.start),
    'Intervals on a single record must be disjoint')

export const timingFields = {
  timing: z.enum(['unknown', 'whole-file', 'ranges']).optional(),
  intervals: intervalsSchema.default([])
}

type Timed = { timing?: 'unknown' | 'whole-file' | 'ranges', intervals: readonly Interval[] }

export function timingOf(item: Timed) {
  return item.timing ?? (item.intervals.length ? 'ranges' : 'unknown')
}

// Inputs are validated records on the same selected file.
export function overlap(a: Timed, b: Timed): boolean | 'unknown' {
  const x = timingOf(a)
  const y = timingOf(b)
  if (x === 'unknown' || y === 'unknown') return 'unknown'
  if (x === 'whole-file' || y === 'whole-file') return true
  let i = 0
  let j = 0
  while (i < a.intervals.length && j < b.intervals.length) {
    const left = a.intervals[i]
    const right = b.intervals[j]
    if (left.start < right.end && right.start < left.end) return true
    if (left.end <= right.start) i++
    else j++
  }
  return false
}
