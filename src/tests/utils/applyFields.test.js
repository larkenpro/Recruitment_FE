import { describe, it, expect } from 'vitest'
import { linkRequiring, requiredFields } from '../../utils/applyFields'

describe('apply link required fields', () => {
  it('round-trips through the link and drops unknown names', () => {
    const url = linkRequiring('https://x.test/apply/abc', ['githubLink', 'keamRank'])
    expect(url).toBe('https://x.test/apply/abc?require=githubLink%2CkeamRank')
    expect([...requiredFields(new URL(url).search)]).toEqual(['githubLink', 'keamRank'])
    expect([...requiredFields('?require=name,bogus,pgCgpa')]).toEqual(['pgCgpa'])
  })

  it('leaves the link bare when nothing is required', () => {
    expect(linkRequiring('https://x.test/apply/abc?require=pgCgpa', [])).toBe('https://x.test/apply/abc')
    expect(requiredFields('').size).toBe(0)
  })
})
