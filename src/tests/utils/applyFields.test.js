import { describe, it, expect } from 'vitest'
import { OPTIONAL_APPLY_FIELDS, linkShowing, shownFields } from '../../utils/applyFields'

const ALL = OPTIONAL_APPLY_FIELDS.map((f) => f.value)

describe('apply link optional fields', () => {
  it('round-trips the chosen fields through the link and drops unknown names', () => {
    const url = linkShowing('https://x.test/apply/abc', ['githubLink', 'keamRank'])
    expect(url).toBe('https://x.test/apply/abc?fields=githubLink%2CkeamRank')
    expect([...shownFields(new URL(url).search)]).toEqual(['githubLink', 'keamRank'])
    expect([...shownFields('?fields=name,bogus,pgCgpa')]).toEqual(['pgCgpa'])
  })

  it('leaves the link bare when every field is shown, and a bare link shows them all', () => {
    expect(linkShowing('https://x.test/apply/abc?fields=pgCgpa', ALL)).toBe('https://x.test/apply/abc')
    expect([...shownFields('')]).toEqual(ALL)
  })

  it('can hide every optional field', () => {
    const url = linkShowing('https://x.test/apply/abc', [])
    expect(url).toBe('https://x.test/apply/abc?fields=')
    expect(shownFields(new URL(url).search).size).toBe(0)
  })
})
