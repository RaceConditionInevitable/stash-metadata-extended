// The pinned Stash GenderEnum uses these six values. Character metadata may
// contain legacy display labels; normalize those without treating missing
// or unsupported evidence as a negative comparison.
export const genders = {
  MALE:'Male', FEMALE:'Female', TRANSGENDER_MALE:'Transgender male',
  TRANSGENDER_FEMALE:'Transgender female', INTERSEX:'Intersex', NON_BINARY:'Non-binary'
} as const
export type Gender = keyof typeof genders

export function normalizeGender(value:unknown):Gender|undefined {
  if(typeof value!=='string') return
  const key=value.trim().toUpperCase().replace(/[-\s]+/g,'_')
  if(Object.hasOwn(genders,key)) return key as Gender
}
