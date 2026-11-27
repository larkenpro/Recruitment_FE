import { Component } from 'react'
import { Button, Result, Typography } from 'antd'

// A class because React only catches render errors in class components. `resetKey` (the route) clears
// the error when it changes, so leaving a crashed page recovers without a reload. `onReset` runs on every
// recovery: a crash is often caused by cached data, which would crash the next page the same way.
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('The page crashed:', error, info.componentStack)
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.reset()
  }

  reset = () => {
    this.props.onReset?.()
    this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <Result
        status="error"
        title="Something went wrong"
        subTitle="This page hit an unexpected error. Nothing was lost — try again, or reload the page."
        extra={[
          <Button key="again" onClick={this.reset}>Try again</Button>,
          <Button key="reload" type="primary" onClick={() => window.location.reload()}>Reload page</Button>,
        ]}
      >
        <Typography.Text type="secondary" code>{error.message}</Typography.Text>
      </Result>
    )
  }
}
