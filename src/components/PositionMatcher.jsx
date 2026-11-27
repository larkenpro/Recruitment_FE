import { Alert, Button, Select, Table, Tag, Typography } from 'antd'
import { closestPositions, titleKey } from '../api/imports'

const { Text } = Typography

const CREATE = '__create__'
const SUGGEST_FROM = 0.5

// Titles in the sheet that no position has, each mapped to an existing position or kept to be created.
export default function PositionMatcher({ titles, rowCounts, positions, created, canCreate, onMap, onCreate }) {
  if (titles.length === 0) return null
  const unresolved = titles.filter((t) => !created.has(titleKey(t))).length

  const columns = [
    {
      title: 'In your sheet',
      render: (_, title) => (
        <>
          <Text strong>{title}</Text> <Tag>{rowCounts[titleKey(title)]} {rowCounts[titleKey(title)] === 1 ? 'row' : 'rows'}</Tag>
        </>
      ),
    },
    {
      title: 'Closest existing position',
      render: (_, title) => {
        const [best] = closestPositions(title, positions)
        return best?.score >= SUGGEST_FROM
          ? <Button type="link" size="small" onClick={() => onMap(title, best.position.title)}>Use “{best.position.title}”</Button>
          : <Text type="secondary">None close</Text>
      },
    },
    {
      title: 'Resolve as',
      width: 340,
      render: (_, title) => (
        <Select
          style={{ width: '100%' }}
          showSearch
          optionFilterProp="label"
          placeholder="Choose an existing position or create new"
          value={created.has(titleKey(title)) ? CREATE : undefined}
          onChange={(value) => (value === CREATE ? onCreate(title) : onMap(title, value))}
          options={[
            { value: CREATE, label: canCreate ? 'Create as a new position' : 'Create as new (not available for an existing event)', disabled: !canCreate },
            ...closestPositions(title, positions).map(({ position }) => ({
              value: position.title,
              label: position.department ? `${position.title} (${position.department})` : position.title,
            })),
          ]}
        />
      ),
    },
  ]

  return (
    <Alert
      style={{ marginBottom: 16 }}
      type={unresolved ? 'warning' : 'info'}
      showIcon
      message={unresolved
        ? `${unresolved} position title${unresolved === 1 ? '' : 's'} in the sheet match no existing position`
        : 'Every unmatched title is resolved'}
      description={(
        <>
          <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
            Map a spelling to an existing position to fix it in every row, or keep it and it is created with a placeholder department. Import unlocks once each is resolved.
          </Text>
          <Table size="small" pagination={false} rowKey={titleKey} columns={columns} dataSource={titles} />
        </>
      )}
    />
  )
}
