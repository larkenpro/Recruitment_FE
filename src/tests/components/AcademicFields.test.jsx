import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Form } from 'antd'
import AcademicFields, { InternshipAvailabilityField } from '../../components/AcademicFields'

const requiredLabels = (props) =>
  [...renderToStaticMarkup(<Form><AcademicFields {...props} /></Form>)
    .matchAll(/ant-form-item-required[^>]*title="([^"]*)"/g)].map((m) => m[1])

describe('AcademicFields required marks', () => {
  it('asks candidates for batch, 10th, 12th, CGPA and backlogs', () => {
    expect(requiredLabels({})).toEqual([
      'Year of Graduation (Batch)', '10th Mark %', '12th Mark %', 'UG CGPA', 'Active Backlogs', 'Total Backlogs',
    ])
  })

  it('shows only the optional fields the apply link asks for, still optional', () => {
    const props = { shown: new Set(['diplomaMark', 'pgCgpa']) }
    const html = renderToStaticMarkup(<Form><AcademicFields {...props} /></Form>)

    expect(html).toContain('Diploma Mark % (if applicable)')
    expect(html).toContain('PG CGPA (if applicable)')
    expect(html).not.toContain('Entrance Ranking')
    expect(html).not.toContain('UG Specialization')
    expect(html).not.toContain('PG Degree')
    expect(requiredLabels(props)).toEqual(requiredLabels({}))
  })

  it('shows every optional field when not told otherwise', () => {
    const html = renderToStaticMarkup(<Form><AcademicFields /></Form>)
    for (const label of ['Diploma Mark %', 'Entrance Ranking', 'UG Specialization', 'PG Degree', 'PG CGPA']) {
      expect(html).toContain(`${label} (if applicable)`)
    }
  })

  it('leaves them optional for an admin entering someone', () => {
    expect(requiredLabels({ requireCore: false })).toEqual([])
  })
})

describe('InternshipAvailabilityField', () => {
  it('is a text box with the word-limit comment, not a date picker', () => {
    const html = renderToStaticMarkup(<Form><InternshipAvailabilityField size="middle" /></Form>)

    expect(html).toContain('<textarea')
    expect(html).toContain('Type in under 100 words')
    expect(html).not.toContain('ant-picker')
  })
})
