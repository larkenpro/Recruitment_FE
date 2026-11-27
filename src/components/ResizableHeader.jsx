import { useState } from 'react'

const MIN_WIDTH = 60

function ResizableTitle({ width, onResize, children, ...rest }) {
  if (!onResize) return <th {...rest}>{children}</th>

  const start = (e) => {
    // A column header is also a drag handle for reordering; this must not start that drag.
    e.preventDefault()
    e.stopPropagation()
    const x0 = e.clientX
    const move = (ev) => onResize(Math.max(MIN_WIDTH, width + ev.clientX - x0))
    const stop = () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', stop)
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', stop)
  }

  return (
    <th {...rest} style={{ ...rest.style, position: 'relative' }}>
      {children}
      <span className="col-resize" role="separator" aria-label="Resize column" onMouseDown={start} onClick={(e) => e.stopPropagation()} />
    </th>
  )
}

/**
 * Drag the right edge of a header to resize its column. `resizable(columns)` gives each column a width
 * (its own, else `defaultWidth`) and a header handle, keeping any `onHeaderCell` it already has (the
 * column picker's drag-to-reorder); pass `components` to the Table and set `tableLayout="fixed"`.
 */
export function useResizableColumns(defaultWidth = 160) {
  const [widths, setWidths] = useState({})

  const resizable = (columns) => columns.map((c) => {
    const key = c.key ?? c.title
    const width = widths[key] ?? c.width ?? defaultWidth
    return {
      ...c,
      width,
      onHeaderCell: (col) => ({ ...c.onHeaderCell?.(col), width, onResize: (w) => setWidths((prev) => ({ ...prev, [key]: w })) }),
    }
  })

  return { resizable, components: { header: { cell: ResizableTitle } } }
}
