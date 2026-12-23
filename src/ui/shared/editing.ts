import type {EntityRef, Signature} from '../../core/model'
import type {CoverKind} from './covers'
import type {Interval} from '../../core/time'

/** Controlled role editor: callers own the shared scene draft and domain validation. */
export type SlotEditorProps = {
  signature: Signature
  slots: Readonly<Record<string, readonly EntityRef[]>>
  candidates: readonly {ref:EntityRef; label:string; image?:string; fallback?:{kind:CoverKind;id:string}}[]
  issues: readonly {slotId?:string; message:string}[]
  change: (slotId:string, participants:EntityRef[])=>void
}

/** A timeline lane represents one existing timed record on the selected file. */
export type TimelineLane = {
  id:string
  label:string
  record:{kind:'appearance'|'assignment'|'song_usage'; id:string}
  editable:boolean
  timing:'unknown'|'whole-file'|'ranges'
  intervals: readonly Interval[]
}
export type TimelineProps = {
  duration:number|undefined
  position:number
  lanes:readonly TimelineLane[]
  seek:(seconds:number)=>void
  select:(laneId:string, intervalIndex?:number)=>void
  change:(laneId:string, timing:TimelineLane['timing'], intervals:Interval[])=>void
}
