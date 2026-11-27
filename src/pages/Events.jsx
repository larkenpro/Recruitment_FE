import { useState } from 'react'
import { Card, Table, Button, Modal, Form, Select, Tag, message, Space, Popover, DatePicker } from 'antd'
import dayjs from 'dayjs'
import { PlusOutlined, LinkOutlined, DeleteOutlined, ExperimentOutlined, ImportOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { getEvents, createEvent, updateEventStatus, deleteEvent } from '../api/events'
import { getColleges } from '../api/colleges'
import { getPositions, getPositionTypes } from '../api/positions'
import PositionTypeFields, { toEventPositions } from '../components/PositionTypeFields'
import confirmByTyping from '../components/confirmByTyping'
import DevOnly from '../components/DevOnly'
import { SPACE } from '../theme'
import { useColumnFilter } from '../hooks/useColumnFilter'
import FilterBar from '../components/FilterBar'
import { getErrorMessage } from '../utils/errorUtils'
import { EVENT_MODE_OPTIONS, eventMode } from '../utils/eventModes'
import { requiredRule } from '../components/validation/rules'
import { DATE_FORMAT, formatDate } from '../utils/dates'

const FILTER_KEYS = [
  { key: 'college',         label: 'College', getVal: r => r.college?.name },
  { key: 'recruitmentYear', label: 'Year',    getVal: r => r.recruitmentYear },
  { key: 'status',          label: 'Status',  getVal: r => r.status },
  { key: 'mode',            label: 'Mode',    getVal: r => eventMode(r.mode).label },
]

export default function Events() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()

  const { data: events, isLoading } = useQuery({ queryKey: ['events'], queryFn: () => getEvents().then(r => r.data.data) })
  const { filteredData, filters, setFilter, removeFilter, optionMap } = useColumnFilter(events, FILTER_KEYS)
  const { data: colleges } = useQuery({ queryKey: ['colleges'], queryFn: () => getColleges().then(r => r.data.data) })
  const { data: positions } = useQuery({ queryKey: ['positions'], queryFn: () => getPositions().then(r => r.data.data) })
  const { data: positionTypes } = useQuery({ queryKey: ['positionTypes'], queryFn: () => getPositionTypes().then(r => r.data.data) })

  const createMutation = useMutation({
    mutationFn: createEvent,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      setOpen(false)
      form.resetFields()
      message.success('Event created — add positions and interview rounds to activate it.')
      navigate(`/events/${res.data.data.id}`)
    },
    onError: (err) => message.error(getErrorMessage(err)),
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => updateEventStatus(id, status),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['events'] }); message.success('Status updated!') },
    onError: (err) => message.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: ({ id, deleteCandidates }) => deleteEvent(id, deleteCandidates),
    onSuccess: (res) => { queryClient.invalidateQueries({ queryKey: ['events'] }); message.success(res.data.message) },
    onError: (err) => message.error(getErrorMessage(err)),
  })

  const fillEventTestData = () => {
    const college = colleges?.[Math.floor(Math.random() * (colleges?.length ?? 1))]
    const year = 2024 + Math.floor(Math.random() * 2)
    const month = String(Math.floor(Math.random() * 6) + 6).padStart(2, '0')
    form.setFieldsValue({
      collegeId: college?.id,
      startDate: dayjs(`${year}-${month}-01`),
      status: 'UPCOMING',
    })
  }

  const statusColor = { UPCOMING: 'blue', ACTIVE: 'green', COMPLETED: 'default', CANCELLED: 'red' }

  const columns = [
    { title: 'College', render: (_, r) => <a onClick={() => navigate(`/events/${r.id}`)}><strong>{r.college?.name}</strong></a> },
    {
      title: 'Positions', dataIndex: 'positions', width: 260,
      render: (ps, r) => {
        if (!ps?.length) return '—'
        // Each tag reads "Title · Internship, FTE"; a position with no type can't take applications.
        const tag = p => {
          const types = (r.positionTypes ?? []).filter(t => t.positionId === p.id).map(t => t.type.name)
          return (
            <Tag key={p.id} color={types.length ? undefined : 'red'}>
              {p.title} · {types.length ? types.join(', ') : 'no type'}
            </Tag>
          )
        }
        const shown = ps.slice(0, 2), rest = ps.slice(2)
        return (
          <>
            {shown.map(tag)}
            {rest.length > 0 && (
              <Popover content={rest.map(tag)}>
                <Tag style={{ cursor: 'pointer' }}>+{rest.length}</Tag>
              </Popover>
            )}
          </>
        )
      },
    },
    { title: 'Year', dataIndex: 'recruitmentYear' },
    {
      title: 'Mode', dataIndex: 'mode',
      render: m => <Tag color={eventMode(m).color}>{eventMode(m).label}</Tag>,
    },
    { title: 'Start Date', dataIndex: 'startDate', render: formatDate },
    {
      title: 'Status', dataIndex: 'status', render: (s, r) => (
        <Select value={s} size="small" style={{ width: 130 }}
          onChange={val => statusMutation.mutate({ id: r.id, status: val })}
          options={['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'].map(v => ({
            value: v, label: <Tag color={statusColor[v] ?? 'default'}>{v}</Tag>
          }))} />
      )
    },
    {
      title: 'Actions', render: (_, r) => (
        <Space>
          <Button size="small" icon={<LinkOutlined />} onClick={() => navigate(`/events/${r.id}`)}>
            Generate Link
          </Button>
          <Button size="small" danger icon={<DeleteOutlined />} onClick={() => confirmByTyping({
            title: 'Delete this event?',
            content: "Its candidates' applications, rounds and results go with it. The candidates themselves stay.",
            option: 'Also delete the candidates who only applied to this event',
            phrase: r.college?.name,
            onOk: (deleteCandidates) => deleteMutation.mutateAsync({ id: r.id, deleteCandidates }).catch(() => {}),
          })} />
        </Space>
      )
    },
  ]

  return (
    <>
      <Card
        title="Recruitment Events"
        extra={
          <Space>
            <Button icon={<ImportOutlined />} onClick={() => navigate('/import')}>Import from Excel</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>Create Event</Button>
          </Space>
        }
        bordered={false} style={{ borderRadius: 12 }}
      >
        <FilterBar
          filterKeys={FILTER_KEYS}
          optionMap={optionMap}
          filters={filters}
          setFilter={setFilter}
          removeFilter={removeFilter}
        />
        <Table dataSource={filteredData} columns={columns} rowKey="id" loading={isLoading} scroll={{ x: 'max-content' }} />
      </Card>

      {/* Create Event Modal */}
      <Modal title="Create Event" open={open} onCancel={() => setOpen(false)}
        onOk={() => form.validateFields().then(({ positionIds, positionTypes: picked, ...v }) => createMutation.mutate({
          ...v,
          collegeId: Number(v.collegeId),
          // The event is named for its start date's year (e.g. "IIT Madras 2026").
          recruitmentYear: v.startDate.year(),
          startDate: v.startDate.format('YYYY-MM-DD'),
          positions: toEventPositions({ positionIds, positionTypes: picked }),
        // A failed check is already shown on its field.
        })).catch(() => {})} okText="Save">
        <DevOnly>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: SPACE.sm }}>
            <Button icon={<ExperimentOutlined />} size="small" onClick={fillEventTestData}>Fill Test Data</Button>
          </div>
        </DevOnly>
        <Form form={form} layout="vertical">
          <Form.Item name="collegeId" label="College" rules={[{ required: true }]}>
            <Select options={colleges?.map(c => ({ value: c.id, label: c.name })) ?? []} />
          </Form.Item>
          <Form.Item name="startDate" label="Start Date" initialValue={dayjs()} rules={[{ required: true, message: 'Start date is required' }]}><DatePicker format={DATE_FORMAT} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="mode" label="Mode" initialValue="ON_CAMPUS" rules={[{ required: true }]}>
            <Select options={EVENT_MODE_OPTIONS} />
          </Form.Item>
          <Form.Item name="status" label="Status" initialValue="UPCOMING">
            <Select options={['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'].map(s => ({ value: s }))} />
          </Form.Item>
          <Form.Item name="positionIds" label="Positions">
            <Select
              mode="multiple"
              placeholder="Select positions for this event"
              options={positions?.map(p => ({ value: p.id, label: p.title })) ?? []}
            />
          </Form.Item>
          <PositionTypeFields positions={positions} positionTypes={positionTypes} />
        </Form>
      </Modal>
    </>
  )
}
