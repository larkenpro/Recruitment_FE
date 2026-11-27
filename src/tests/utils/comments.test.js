import { describe, it, expect } from 'vitest'
import { COMMENT_SEPARATOR, joinComments, splitComments } from '../../utils/comments'

describe('splitComments', () => {
  it('splits on the separator into interviewer and panel comments', () => {
    expect(splitComments(`Strong on DSA${COMMENT_SEPARATOR}Panel liked the project`))
      .toEqual({ interviewer: 'Strong on DSA', panel: 'Panel liked the project' })
  })

  it('treats a comment with no separator as the interviewer comment', () => {
    expect(splitComments('Good')).toEqual({ interviewer: 'Good', panel: '' })
  })

  it('handles empty values and a leading separator', () => {
    for (const value of [null, undefined, '']) expect(splitComments(value)).toEqual({ interviewer: '', panel: '' })
    expect(splitComments(`${COMMENT_SEPARATOR}only panel`)).toEqual({ interviewer: '', panel: 'only panel' })
  })

  it('keeps everything after the first separator as the panel comment, and leaves spaces alone', () => {
    expect(splitComments(`a ${COMMENT_SEPARATOR} b${COMMENT_SEPARATOR}c`)).toEqual({ interviewer: 'a ', panel: ` b${COMMENT_SEPARATOR}c` })
  })
})

describe('joinComments', () => {
  it('is the inverse of splitComments', () => {
    for (const text of ['x', `x${COMMENT_SEPARATOR}y`, `${COMMENT_SEPARATOR}y`]) {
      const { interviewer, panel } = splitComments(text)
      expect(joinComments(interviewer, panel)).toBe(text)
    }
  })

  it('drops the separator when there is no panel comment, and returns null when both are empty', () => {
    expect(joinComments('only interviewer', '')).toBe('only interviewer')
    expect(joinComments('', '')).toBeNull()
    expect(joinComments(null, undefined)).toBeNull()
  })
})
