// navigator.clipboard only exists on HTTPS or localhost, so a plain-HTTP deployment (UAT) copies through a
// hidden textarea instead. Focus goes back where it was: the sheet keys keep theirs on the table cell.
export async function copyText(text) {
  if (window.isSecureContext && navigator.clipboard) return navigator.clipboard.writeText(text)
  const focused = document.activeElement
  const box = document.createElement('textarea')
  box.value = text
  box.setAttribute('readonly', '')
  box.style.position = 'fixed'
  box.style.opacity = '0'
  document.body.appendChild(box)
  box.focus()
  box.select()
  const copied = document.execCommand('copy')
  box.remove()
  focused?.focus({ preventScroll: true })
  if (!copied) throw new Error('Copy failed')
}
