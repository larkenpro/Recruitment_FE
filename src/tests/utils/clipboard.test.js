// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { copyText } from '../../utils/clipboard'

const setSecure = (secure) => Object.defineProperty(window, 'isSecureContext', { value: secure, configurable: true })

afterEach(() => {
  vi.restoreAllMocks()
  delete document.execCommand
})

describe('copyText', () => {
  it('uses the Clipboard API on HTTPS', async () => {
    setSecure(true)
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })

    await copyText('https://x.test/apply/abc')

    expect(writeText).toHaveBeenCalledWith('https://x.test/apply/abc')
  })

  it('copies through a hidden textarea on plain HTTP, then gives focus back', async () => {
    setSecure(false)
    let copiedText
    document.execCommand = vi.fn(() => { copiedText = document.activeElement.value; return true })
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()

    await copyText('https://x.test/apply/abc')

    expect(document.execCommand).toHaveBeenCalledWith('copy')
    expect(copiedText).toBe('https://x.test/apply/abc')
    expect(document.querySelector('textarea')).toBeNull()
    expect(document.activeElement).toBe(input)
    input.remove()
  })

  it('rejects when the browser refuses to copy', async () => {
    setSecure(false)
    document.execCommand = vi.fn(() => false)

    await expect(copyText('x')).rejects.toThrow('Copy failed')
  })
})
