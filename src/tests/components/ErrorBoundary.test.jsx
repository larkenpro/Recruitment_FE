// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ErrorBoundary from '../../components/ErrorBoundary'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

describe('ErrorBoundary', () => {
  let container
  let root
  let broken
  // React rethrows a crash to the window as well; the boundary is what is being tested.
  const swallow = (event) => event.preventDefault()

  const Page = () => {
    if (broken) throw new Error('boom from the page')
    return createElement('p', null, 'the page')
  }
  const onReset = vi.fn()
  const show = (resetKey = '/a') => act(() => root.render(createElement(ErrorBoundary, { resetKey, onReset }, createElement(Page))))
  const button = (text) => [...container.querySelectorAll('button')].find((b) => b.textContent.includes(text))

  beforeEach(() => {
    broken = false
    onReset.mockClear()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    window.addEventListener('error', swallow)
    container = document.createElement('div')
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    window.removeEventListener('error', swallow)
    vi.restoreAllMocks()
  })

  it('renders its children when nothing is wrong', async () => {
    await show()

    expect(container.textContent).toContain('the page')
    expect(container.textContent).not.toContain('Something went wrong')
  })

  it('replaces a crashed page with a message, the error, and Try again / Reload page', async () => {
    broken = true
    await show()

    expect(container.textContent).toContain('Something went wrong')
    expect(container.textContent).toContain('boom from the page')
    expect(button('Try again')).toBeTruthy()
    expect(button('Reload page')).toBeTruthy()
  })

  it('Try again shows the page again once it works', async () => {
    broken = true
    await show()
    broken = false
    await act(async () => button('Try again').click())

    expect(container.textContent).toContain('the page')
    expect(onReset).toHaveBeenCalledOnce()
  })

  it('Reload page reloads the browser page', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    broken = true
    await show()
    await act(async () => button('Reload page').click())

    expect(reload).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })

  it('clears the error when the route changes, so leaving a broken page recovers', async () => {
    broken = true
    await show('/a')
    broken = false
    await show('/b')

    expect(container.textContent).toContain('the page')
    expect(onReset).toHaveBeenCalledOnce()
  })

  it('keeps the error while the route stays the same', async () => {
    broken = true
    await show('/a')
    broken = false
    await show('/a')

    expect(container.textContent).toContain('Something went wrong')
    expect(onReset).not.toHaveBeenCalled()
  })
})
