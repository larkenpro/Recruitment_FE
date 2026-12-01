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

  it('also asks for the optional fields the apply link requires, without "(if applicable)"', () => {
    expect(requiredLabels({ required: new Set(['diplomaMark', 'pgCgpa']) })).toEqual([
      'Year of Graduation (Batch)', '10th Mark %', '12th Mark %', 'Diploma Mark %', 'UG CGPA', 'PG CGPA',
      'Active Backlogs', 'Total Backlogs',
    ])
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
