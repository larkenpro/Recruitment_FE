import { Alert, Button } from 'antd'

export default function RetryAlert({ message, onRetry, loading }) {
  return (
    <Alert
      type="warning"
      showIcon
      style={{ marginBottom: 16 }}
      message={message}
      action={<Button size="small" loading={loading} onClick={onRetry}>Retry</Button>}
    />
  )
}
