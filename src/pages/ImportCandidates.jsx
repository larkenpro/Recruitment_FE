import { useState } from 'react'
import {
  Card, Steps, Upload, Button, Table, Select, InputNumber, Form, Input, Radio,
  Alert, Space, Tag, Typography, message, DatePicker, Popconfirm, Switch,
} from 'antd'
import { InboxOutlined, DownloadOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import {
  getImportFields, parseWorkbook, validateImport, runImport, downloadFailures,
  distinctPositions, isBadCell, unmatchedPositions, remapPosition, lowercaseColumn, autoMatchPositions, tidyPositions, rowsUsing, guessMapping, stripNonNumeric, NUMERIC_FIELDS, titleKey,
} from '../api/imports'
import SheetKeys from '../components/SheetKeys'
import TableToolbar, { ToolGroup } from '../components/TableToolbar'
import DownloadExcel from '../components/DownloadExcel'
import { useColumnChoice } from '../components/ColumnPicker'
import { useResizableColumns } from '../components/ResizableHeader'
import PositionMatcher from '../components/PositionMatcher'
import { getEvents } from '../api/events'
import { getPositionTypes, getPositions } from '../api/positions'
import { getColleges } from '../api/colleges'
import { getErrorMessage } from '../utils/errorUtils'
import { saveFile } from '../utils/download'
import dayjs from 'dayjs'
import { DATE_FORMAT } from '../utils/dates'

const { Text } = Typography

const REQUIRED = ['name', 'email', 'rollNo', 'preferredPositions']

const rowKey = (r) => `${r.sheet}-${r.rowNum}`

export default function ImportCandidates() {
  const [step, setStep] = useState(0)
  const [headers, setHeaders] = useState([])
  const [rows, setRows] = useState([])
  const [mapping, setMapping] = useState({})
  const [divisor, setDivisor] = useState(9.5)
  const [mode, setMode] = useState('existing')
  const [eventId, setEventId] = useState(null)
  const [typeId, setTypeId] = useState(null)
  // Captured when leaving step 2 — the Form unmounts there, so its instance can't be read later.
  const [newEvent, setNewEvent] = useState(null)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState(null)
  const [failures, setFailures] = useState([])
  const [corrections, setCorrections] = useState([])
  const [scan, setScan] = useState(null)
  const [created, setCreated] = useState(new Set())
  const [autoMatched, setAutoMatched] = useState([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [query, setQuery] = useState('')
  const [onlyErrors, setOnlyErrors] = useState(false)
  const columnsFor = useColumnChoice()
  const { resizable, components: tableComponents } = useResizableColumns(170)
  const [scanning, setScanning] = useState(false)
  const [newEventForm] = Form.useForm()

  const { data: fields } = useQuery({
    queryKey: ['import-fields'],
    queryFn: () => getImportFields().then((r) => r.data.data),
  })
  const { data: events } = useQuery({ queryKey: ['events'], queryFn: () => getEvents().then((r) => r.data.data) })
  const { data: colleges } = useQuery({ queryKey: ['colleges'], queryFn: () => getColleges().then((r) => r.data.data) })
  const { data: positions } = useQuery({ queryKey: ['positions'], queryFn: () => getPositions().then((r) => r.data.data) })
  const { data: positionTypes } = useQuery({ queryKey: ['positionTypes'], queryFn: () => getPositionTypes().then((r) => r.data.data) })

  const positionColumn = headers.findIndex((h) => mapping[h] === 'preferredPositions')
  const positionTitles = distinctPositions(rows, positionColumn)
  const mappedTargets = Object.values(mapping).filter(Boolean)
  const missing = REQUIRED.filter((t) => !mappedTargets.includes(t))

  const handleUpload = async (file) => {
    try {
      const res = await parseWorkbook(file)
      const { headers: parsedHeaders, rows: parsedRows } = res.data.data
      setHeaders(parsedHeaders)
      setRows(parsedRows)
      setMapping(guessMapping(parsedHeaders, fields))
      setCreated(new Set())
      setAutoMatched([])
      setPage(1)
      setStep(1)
      message.success(`Read ${parsedRows.length} rows`)
    } catch (err) {
      message.error(getErrorMessage(err))
    }
    return Upload.LIST_IGNORE
  }

  const goToReviewStep = async () => {
    let created = null
    if (mode === 'new') {
      try {
        const { startDate, ...values } = await newEventForm.validateFields()
        // An empty field posts '' or nothing — the backend can't parse that as a LocalDate.
        // The event is named for its start date's year (e.g. "IIT Madras 2026").
        created = Object.fromEntries(Object.entries({ ...values, recruitmentYear: startDate.year(), startDate: startDate.format('YYYY-MM-DD') })
          .filter(([, v]) => v !== '' && v != null))
      } catch {
        // validateFields already highlights the offending field
        return
      }
    }
    setNewEvent(created)
    setScan(null)
    setStep(3)
    scanRows(rows, created)
  }

  const basePayload = () => ({
    headers,
    mapping: Object.fromEntries(Object.entries(mapping).filter(([, target]) => target)),
    positionTitles,
    divisor,
    typeId,
  })

  const scanRows = async (scanned = rows, event = newEvent) => {
    setScanning(true)
    try {
      // Tidied first so the sheet's titles are what gets matched, and checked below.
      const matched = autoMatchPositions(tidyPositions(scanned, positionColumn), positionColumn, positions ?? [])
      const lowercased = lowercaseColumn(matched.rows, headers.findIndex((h) => mapping[h] === 'email'))
      const numericColumns = headers.flatMap((h, i) => (NUMERIC_FIELDS.includes(mapping[h]) ? [i] : []))
      const cleaned = stripNonNumeric(lowercased, numericColumns)
      const changedRows = (after, before) => (after === before ? 0 : after.filter((r, i) => r !== before[i]).length)
      const lowered = changedRows(lowercased, matched.rows)
      const stripped = changedRows(cleaned, lowercased)
      const res = await validateImport({
        ...basePayload(),
        positionTitles: distinctPositions(cleaned, positionColumn),
        rows: cleaned,
        eventId: mode === 'existing' ? eventId : null,
        newEvent: mode === 'new' ? event : null,
      })
      if (cleaned !== scanned) {
        setRows(cleaned)
        if (lowered > 0) message.info(`Lowercased ${lowered} email(s)`)
        if (stripped > 0) message.info(`Kept only digits and the decimal point in ${stripped} row(s)`)
      }
      if (matched.applied.length > 0) setAutoMatched((prev) => [...prev, ...matched.applied])
      setScan({ rows: cleaned, failures: res.data.data.failures ?? [] })
    } catch (err) {
      message.error(getErrorMessage(err))
    } finally {
      setScanning(false)
    }
  }

  const editCell = (row, index, value) => setRows((prev) => prev.map((r) => {
    if (r !== row) return r
    const values = [...r.values]
    values[index] = value
    return { ...r, values }
  }))

  const scanIsClean = scan?.rows === rows && scan.failures.length === 0

  const unmatched = positions ? unmatchedPositions(rows, positionColumn, positions) : []
  const unresolved = unmatched.filter((t) => !created.has(titleKey(t)))
  const rowCounts = Object.fromEntries(unmatched.map((t) => [titleKey(t), rowsUsing(rows, positionColumn, t)]))
  const mapTitle = (title, existing) => setRows((prev) => remapPosition(prev, positionColumn, title, existing))
  const keepTitle = (title) => setCreated((prev) => new Set(prev).add(titleKey(title)))

  const reasonByRow = new Map((scan?.failures ?? []).map((f) => [rowKey(f), f.reason]))
  const scannedRows = new Set(scan?.rows)

  const needle = query.trim().toLowerCase()
  const visibleRows = rows.filter((r) => (!onlyErrors || reasonByRow.has(rowKey(r)))
    && (!needle || r.values.some((v) => String(v ?? '').toLowerCase().includes(needle))))
  const pageCount = Math.max(1, Math.ceil(visibleRows.length / pageSize))

  const addRow = () => {
    const sheet = rows.at(-1)?.sheet ?? 'Sheet1'
    const rowNum = Math.max(0, ...rows.filter((r) => r.sheet === sheet).map((r) => r.rowNum)) + 1
    setRows((prev) => [...prev, { sheet, rowNum, values: headers.map(() => '') }])
    setQuery('')
    setOnlyErrors(false)
    setPage(Math.ceil((rows.length + 1) / pageSize))
  }
  const deleteRow = (row) => setRows((prev) => prev.filter((r) => r !== row))

  // Blank, unused columns (the trailing empty headers Excel leaves behind) are left out.
  const shownColumns = headers.map((_, i) => i).filter((i) => headers[i].trim() || rows.some((r) => (r.values[i] ?? '').trim()))
  const columnTitle = (i) => headers[i].trim() || `Column ${i + 1}`

  const startImport = async () => {
    setRunning(true)
    setResult(null)
    setFailures([])
    setCorrections([])
    try {
      const res = await runImport({
        ...basePayload(),
        rows,
        eventId: mode === 'existing' ? eventId : null,
        newEvent: mode === 'new' ? newEvent : null,
      })
      const done = res.data.data
      setCorrections(done.corrections ?? [])
      // No eventId: the server rolled the whole import back and these are the rows that stopped it.
      setFailures(done.failures ?? [])
      setResult({ imported: done.imported, total: rows.length, eventId: done.eventId, blocked: !done.eventId, createdPositions: done.createdPositions })
    } catch (err) {
      message.error(getErrorMessage(err))
    } finally {
      setRunning(false)
    }
  }

  const handleDownloadFailures = async (rejected) => {
    try {
      const res = await downloadFailures({ headers, failures: rejected })
      saveFile(new Blob([res.data]), 'import-failures.xlsx')
    } catch (err) {
      message.error(getErrorMessage(err))
    }
  }

  const mappingColumns = [
    { title: 'Sheet column', dataIndex: 'header', width: '35%', render: (h) => <Text strong>{h}</Text> },
    {
      title: 'Sample value',
      width: '30%',
      render: (_, r) => <Text type="secondary">{rows[0]?.values[r.index] || '—'}</Text>,
    },
    {
      title: 'Maps to',
      render: (_, r) => (
        <Select
          style={{ width: '100%' }}
          allowClear
          placeholder="— ignore this column —"
          value={mapping[r.header] || undefined}
          onChange={(value) => setMapping((prev) => ({ ...prev, [r.header]: value ?? '' }))}
          options={(fields ?? []).map((f) => ({
            value: f,
            label: f,
            disabled: mappedTargets.includes(f) && mapping[r.header] !== f,
          }))}
        />
      ),
    },
  ]

  const dataColumns = shownColumns.map((index) => {
    const title = columnTitle(index)
    const target = mapping[headers[index]]
    return {
      // Keyed by header text so a remembered column choice carries over to the next sheet with the same headers.
      key: shownColumns.filter((i) => columnTitle(i) === title).length > 1 ? `${title} #${index + 1}` : title,
      title: target ? `${title} → ${target}` : title,
      exportTitle: title,
      exportValue: (r) => r.values[index],
      render: (_, r) => (
        <Input
          size="small"
          value={r.values[index] ?? ''}
          status={target && scannedRows.has(r) && isBadCell(target, reasonByRow.get(rowKey(r)) ?? '') ? 'error' : undefined}
          onChange={(e) => editCell(r, index, e.target.value)}
        />
      ),
    }
  })
  const { shown: shownDataColumns, picker: columnPicker } = columnsFor('import:review', dataColumns)

  const reviewColumns = [
    ...resizable([
      { key: 'row', title: 'Row', width: 110, fixed: 'left', render: (_, r) => `${r.sheet} · ${r.rowNum}` },
      {
        key: 'check',
        title: 'Check',
        width: 300,
        fixed: 'left',
        render: (_, r) => {
          if (!scan) return null
          if (!scannedRows.has(r)) return <Tag>Edited — rescan</Tag>
          const reason = reasonByRow.get(rowKey(r))
          return reason ? <Text type="danger">{reason}</Text> : <Tag color="green">OK</Tag>
        },
      },
      ...shownDataColumns,
    ]),
    {
      title: '',
      width: 48,
      fixed: 'right',
      render: (_, r) => (
        <Popconfirm title="Delete this row?" okText="Delete" onConfirm={() => deleteRow(r)}>
          <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label="Delete row" />
        </Popconfirm>
      ),
    },
  ]

  const failureColumns = [
    { title: 'Sheet', dataIndex: 'sheet', width: 140 },
    { title: 'Row', dataIndex: 'rowNum', width: 80 },
    { title: 'Reason', dataIndex: 'reason' },
  ]

  return (
    <Card title="Import Candidates from Excel" bordered={false} style={{ borderRadius: 12 }}>
      <Steps
        current={step}
        style={{ marginBottom: 24 }}
        items={[{ title: 'Upload' }, { title: 'Map columns' }, { title: 'Event' }, { title: 'Review' }, { title: 'Import' }]}
      />

      {step === 0 && (
        <Upload.Dragger accept=".xlsx" beforeUpload={handleUpload} showUploadList={false}>
          <p className="ant-upload-drag-icon"><InboxOutlined /></p>
          <p className="ant-upload-text">Click or drag an .xlsx workbook here</p>
          <p className="ant-upload-hint">Every worksheet is read into the same event. All sheets must share one header row.</p>
        </Upload.Dragger>
      )}

      {step === 1 && (
        <>
          <Space style={{ marginBottom: 16 }} wrap>
            <Tag color="blue">{rows.length} rows</Tag>
            <Tag color="blue">{new Set(rows.map((r) => r.sheet)).size} worksheets</Tag>
            <Tag color={missing.length ? 'orange' : 'green'}>{mappedTargets.length} of {headers.filter((h) => h.trim()).length} columns mapped</Tag>
            {positionTitles.map((t) => <Tag key={t}>{t}</Tag>)}
          </Space>
          <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
            Columns are pre-filled by how close their names are to each field. Check them; a column left unmapped is ignored.
          </Text>
          <Table
            size="small"
            pagination={false}
            rowKey="header"
            columns={mappingColumns}
            dataSource={headers.map((header, index) => ({ header, index }))}
            scroll={{ x: 'max-content' }}
          />
          <Space style={{ marginTop: 16 }} align="center">
            <Text>Percentage → CGPA divisor</Text>
            <InputNumber min={1} step={0.1} value={divisor} onChange={(v) => setDivisor(v ?? 9.5)} />
            <Text type="secondary">Applied when the score-type column says “Percentage”.</Text>
          </Space>
          {missing.length > 0 && (
            <Alert style={{ marginTop: 16 }} type="warning" showIcon
              message={`Still to map: ${missing.join(', ')}`} />
          )}
          <div style={{ marginTop: 16 }}>
            <Space>
              <Button onClick={() => setStep(0)}>Back</Button>
              <Button type="primary" disabled={missing.length > 0} onClick={() => setStep(2)}>Next</Button>
            </Space>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <div style={{ marginBottom: 16, maxWidth: 480 }}>
            <Text strong style={{ display: 'block', marginBottom: 4 }}>Position type</Text>
            <Select
              style={{ width: '100%' }}
              placeholder="Internship, FTE or Intern-to-FTE"
              value={typeId}
              onChange={setTypeId}
              options={(positionTypes ?? []).map((t) => ({ value: t.id, label: t.name }))}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              The sheet only lists position titles, so every candidate&apos;s preferences are recorded under this type, and it is opened on the event&apos;s positions.
            </Text>
          </div>

          <Radio.Group value={mode} onChange={(e) => setMode(e.target.value)} style={{ marginBottom: 16 }}>
            <Radio.Button value="existing">Add to an existing event</Radio.Button>
            <Radio.Button value="new">Create a new event</Radio.Button>
          </Radio.Group>

          {mode === 'existing' ? (
            <>
              <Select
                style={{ width: '100%', maxWidth: 480 }}
                placeholder="Select an event"
                value={eventId}
                onChange={setEventId}
                options={(events ?? []).map((e) => ({
                  value: e.id,
                  label: `${e.college?.name ?? 'Event'} — ${e.recruitmentYear} (${e.status})`,
                }))}
              />
              <Alert style={{ marginTop: 16 }} type="info" showIcon
                message="The import is rejected if any position in the workbook isn't part of the event."
                description={`Workbook positions: ${positionTitles.join(', ') || 'none found'}`} />
            </>
          ) : (
            <>
              <Form form={newEventForm} layout="vertical" style={{ maxWidth: 480 }}>
                <Form.Item name="collegeId" label="College" rules={[{ required: true }]}>
                  <Select options={(colleges ?? []).map((c) => ({ value: c.id, label: c.name }))} />
                </Form.Item>
                <Form.Item name="startDate" label="Start Date" initialValue={dayjs()} rules={[{ required: true, message: 'Start date is required' }]}><DatePicker format={DATE_FORMAT} style={{ width: '100%' }} /></Form.Item>
                <Form.Item name="status" label="Status" initialValue="UPCOMING">
                  <Select options={['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'].map((s) => ({ value: s }))} />
                </Form.Item>
              </Form>
              <Alert type="info" showIcon
                message="The workbook's positions are attached to the new event automatically, and any title missing from the Positions table is created with a placeholder department and no job description."
                description={positionTitles.join(', ') || 'none found'} />
            </>
          )}

          <div style={{ marginTop: 16 }}>
            <Space>
              <Button onClick={() => setStep(1)}>Back</Button>
              <Button type="primary" disabled={!typeId || (mode === 'existing' && !eventId)} onClick={goToReviewStep}>Next</Button>
            </Space>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          {scan && (
            <Alert
              style={{ marginBottom: 16 }}
              type={scan.failures.length === 0 ? 'success' : 'error'}
              showIcon
              message={scan.failures.length === 0
                ? `All ${scan.rows.length} rows pass`
                : `${scan.failures.length} of ${scan.rows.length} rows have errors`}
              description={scanIsClean
                ? 'Continue to import.'
                : scan.rows === rows
                  ? 'Fix the highlighted cells, then rescan. Import unlocks once every row passes.'
                  : 'Edited since the last scan — rescan to check your changes.'}
            />
          )}

          {autoMatched.length > 0 && (
            <Alert
              style={{ marginBottom: 16 }}
              type="info"
              showIcon
              closable
              onClose={() => setAutoMatched([])}
              message={`Matched ${autoMatched.length} position title${autoMatched.length === 1 ? '' : 's'} to existing positions`}
              description={autoMatched.map((m) => `“${m.from}” → ${m.to} (${m.rows} ${m.rows === 1 ? 'row' : 'rows'})`).join('; ')
                + '. Edit the cell if one is wrong.'}
            />
          )}

          <PositionMatcher
            titles={unmatched}
            rowCounts={rowCounts}
            positions={positions ?? []}
            created={created}
            canCreate={mode === 'new'}
            onMap={mapTitle}
            onCreate={keepTitle}
          />

          <TableToolbar
            tools={(
              <>
                {columnPicker}
                <DownloadExcel title="Import sheet" columns={shownDataColumns} rows={visibleRows} />
              </>
            )}
          >
            <ToolGroup label="Check">
              <Button type="primary" loading={scanning} onClick={() => scanRows()}>
                {scan ? 'Rescan' : 'Scan'}
              </Button>
              <Button icon={<DownloadOutlined />} disabled={!scan?.failures.length} onClick={() => handleDownloadFailures(scan.failures)}>
                Download errors (.xlsx)
              </Button>
            </ToolGroup>
            <ToolGroup label="Rows">
              <Button icon={<PlusOutlined />} onClick={addRow}>Add row</Button>
            </ToolGroup>
            <ToolGroup label="Filter">
              <Input allowClear placeholder="Search any cell" style={{ width: 200 }} value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} />
              <Switch size="small" checked={onlyErrors} onChange={(on) => { setOnlyErrors(on); setPage(1) }} />
              <Text>Errors only</Text>
            </ToolGroup>
          </TableToolbar>

          <SheetKeys>
            <Table
              size="small"
              rowKey={rowKey}
              loading={scanning}
              dataSource={visibleRows}
              components={tableComponents}
              tableLayout="fixed"
              pagination={{
                pageSize,
                current: Math.min(page, pageCount),
                pageSizeOptions: [10, 25, 50, 100],
                showSizeChanger: true,
                showTotal: (total) => `${total} rows`,
                onChange: (next, size) => { setPage(next); setPageSize(size) },
              }}
              scroll={{ x: reviewColumns.reduce((sum, c) => sum + c.width, 0), y: 520 }}
              rowClassName={(r) => (reasonByRow.has(rowKey(r)) ? 'import-row-bad' : '')}
              columns={reviewColumns}
            />
          </SheetKeys>

          <div style={{ marginTop: 16 }}>
            <Space>
              <Button onClick={() => setStep(2)}>Back</Button>
              <Button type="primary" disabled={!scanIsClean || unresolved.length > 0} onClick={() => setStep(4)}>Continue to import</Button>
            </Space>
          </div>
        </>
      )}

      {step === 4 && (
        <>
          <Alert style={{ marginBottom: 16 }} type="info" showIcon
            message={`${rows.length} rows ready to import`}
            description="The whole import is one transaction: every row is written, or — if any row fails — nothing is, including the event and positions it would create. Fix the row and run it again." />

          {result && (
            <Alert
              style={{ margin: '16px 0' }}
              type={result.blocked ? 'error' : 'success'}
              showIcon
              message={result.blocked
                ? 'Nothing was imported — the whole import was rolled back'
                : `Imported all ${result.imported} rows`}
              description={[
                failures.length ? `Stopped at ${failures.length} row(s); nothing was written.` : null,
                result.createdPositions?.length
                  ? `Created ${result.createdPositions.length} new position(s) with a placeholder department and no job description: ${result.createdPositions.join(', ')} — fill them in on the Positions page.`
                  : null,
              ].filter(Boolean).join(' ') || null}
            />
          )}

          {corrections.length > 0 && (
            <>
              <Alert style={{ marginBottom: 12 }} type="info" showIcon
                message={`${corrections.length} row(s) auto-corrected before importing`} />
              <Table
                style={{ marginBottom: 16 }}
                size="small"
                rowKey={(r) => `fix-${r.sheet}-${r.rowNum}`}
                columns={[...failureColumns.slice(0, 2), { title: 'Correction', dataIndex: 'reason' }]}
                dataSource={corrections}
                pagination={{ pageSize: 5 }}
                scroll={{ x: 'max-content' }}
              />
            </>
          )}

          {failures.length > 0 && (
            <>
              <Space style={{ marginBottom: 12 }}>
                <Button icon={<DownloadOutlined />} onClick={() => handleDownloadFailures(failures)}>
                  Download failed rows (.xlsx)
                </Button>
              </Space>
              <Table
                size="small"
                rowKey={(r) => `${r.sheet}-${r.rowNum}`}
                columns={failureColumns}
                dataSource={failures}
                pagination={{ pageSize: 10 }}
                scroll={{ x: 'max-content' }}
              />
            </>
          )}

          <div style={{ marginTop: 16 }}>
            <Space>
              <Button onClick={() => setStep(3)} disabled={running}>Back</Button>
              <Button type="primary" loading={running} onClick={startImport}>
                {result ? 'Run again' : 'Start import'}
              </Button>
            </Space>
          </div>
        </>
      )}
    </Card>
  )
}
