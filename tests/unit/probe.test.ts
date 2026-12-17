import { describe, expect, test, vi } from 'vitest'
import { adapter, ApiError, decodeField, readResponse, reviewField } from '../../src/adapters/stash/probe'

const current = JSON.stringify({ version: 1, value: 'sample' })

describe('M1 document boundary', () => {
  test.each(['{', 'null', '{"version":2,"value":"later"}', '{"version":1,"value":7}', '{"version":1,"value":"x","extra":true}'])(
    'preserves malformed or unknown input %s as read-only', raw => {
      expect(decodeField(raw).kind).toBe('read-only')
      expect(reviewField(raw,raw)).toBe('read-only')
    })
  test('stale or removed values cause conflicts', () => {
    expect(reviewField(current,current)).toBe('unchanged')
    expect(reviewField(current,undefined)).toBe('conflict')
    expect(reviewField(current,'{"version":1,"value":"edit"}')).toBe('conflict')
  })
})

describe('Stash API boundary', () => {
  test('keeps IDs in variables and rejects partial responses even on HTTP 200',async () => {
    const send = vi.fn(async () => ({status:200,body:{data:{},errors:[{message:'rejected'}]}}))
    const variables = {scene:'1234', tag:'9876'}
    await expect(adapter(send)('Snapshot',variables)).rejects.toThrow(ApiError)
    expect(send).toHaveBeenCalledWith({query:expect.not.stringContaining('1234'),variables})
  })
  test('rejects HTTP errors, missing records and incompatible versions', () => {
    expect(() => readResponse('Operation',{status:401,body:null})).toThrow(ApiError)
    expect(() => readResponse('Snapshot',{status:200,body:{data:{findScene:null,findTag:null}}})).toThrow()
    expect(() => readResponse('Version',{status:200,body:{data:{
      version:{version:'v0.32.2',hash:'297623e8a'},systemStatus:{appSchema:86,databaseSchema:86,databasePath:"test"}
    }}})).toThrow()
  })
})
