// The ordered list is the dashboard layout. Section-specific options are
// deliberately bounded so a future preferences editor can validate them.
import {z} from 'zod'
const title=z.string().trim().min(1).max(80)
export const sectionSchema=z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('progress'),title}),
  z.strictObject({kind:z.literal('resume'),title}),
  z.strictObject({kind:z.literal('contexts'),title}),
  z.strictObject({kind:z.literal('identification'),title}),
  z.strictObject({kind:z.literal('pending'),title,limit:z.int().min(1).max(12)})
])
export const dashboardSchema=z.array(sectionSchema).refine(items=>new Set(items.map(i=>i.kind)).size===items.length)
export const dashboardSections=dashboardSchema.parse([
  {kind:'resume',title:'Continue tagging'},
  {kind:'progress',title:'Library review'},
  {kind:'contexts',title:'Review by context'},
  {kind:'identification',title:'Identification tasks'},
  {kind:'pending',title:'Scenes needing review',limit:6}
])
