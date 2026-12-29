import React from 'react';

interface ErrorBoundaryProps {
  label?: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const msg =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
        ? error
        : '予期しない表示エラーが発生しました。';
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: unknown): void {
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error('[ErrorBoundary]', this.props.label ?? 'App', error);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: 16,
            margin: 12,
            borderRadius: 8,
            border: '1px solid #fecaca',
            backgroundColor: '#fef2f2',
            color: '#991b1b',
            fontSize: 12.5,
            lineHeight: 1.5,
          }}
        >
          <div style={{ fontWeight: 800, marginBottom: 6 }}>
            {this.props.label
              ? `${this.props.label}の表示中にエラーが発生しました`
              : '画面の表示中にエラーが発生しました'}
          </div>
          <div
            style={{
              marginBottom: 10,
              fontFamily: 'Consolas, monospace',
              fontSize: 11.5,
              wordBreak: 'break-all',
            }}
          >
            {this.state.message}
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            パネルを再表示
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
