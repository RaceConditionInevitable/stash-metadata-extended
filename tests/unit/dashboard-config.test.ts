import {expect,test} from 'vitest'
import {dashboardSchema,dashboardSections} from '../../src/ui/dashboard/config'

test('dashboard sections support removal, ordering and bounded options',()=>{
  const pending={kind:'pending',title:'Review next',limit:3}
  const progress=dashboardSections.find(section=>section.kind==='progress')!
  const custom=dashboardSchema.parse([pending,progress])
  expect(custom.map(section=>section.kind)).toEqual(['pending','progress'])
  expect(custom[0]).toEqual(pending)
  expect(dashboardSchema.safeParse([pending,pending]).success).toBe(false)
  expect(dashboardSchema.safeParse([{...pending,limit:13}]).success).toBe(false)
})
