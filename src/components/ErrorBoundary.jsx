import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Unhandled UI error caught by ErrorBoundary:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetStorage = () => {
    try {
      localStorage.removeItem('minimal_site_operations');
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '80vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          textAlign: 'center',
          color: '#f8fafc',
          backgroundColor: '#071008'
        }}>
          <div style={{
            maxWidth: '520px',
            padding: '32px',
            backgroundColor: '#101d12',
            borderRadius: '16px',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            boxShadow: '0 12px 36px rgba(0,0,0,0.5)'
          }}>
            <div style={{ fontSize: '3rem', marginBottom: '12px', color: '#fca5a5' }}>
              <span className="ui-icon ui-icon-close" aria-hidden="true" />
            </div>
            <h1 style={{ fontSize: '1.75rem', marginBottom: '12px', color: '#fca5a5' }}>
              Something went wrong
            </h1>
            <p style={{ color: '#94a3b8', lineHeight: '1.5', marginBottom: '20px', fontSize: '0.95rem' }}>
              {this.state.error?.message || 'An unexpected rendering error occurred in this view.'}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={this.handleReload}
                style={{
                  padding: '10px 18px',
                  backgroundColor: '#4ade80',
                  color: '#052e16',
                  fontWeight: '700',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={() => this.setState({ error: null })}
                style={{
                  padding: '10px 18px',
                  backgroundColor: 'rgba(74,222,128,0.12)',
                  color: '#86efac',
                  fontWeight: '700',
                  border: '1px solid rgba(74,222,128,0.3)',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                Tap to Retry
              </button>
              <button
                type="button"
                onClick={this.handleResetStorage}
                style={{
                  padding: '10px 18px',
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  color: '#cbd5e1',
                  fontWeight: '600',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                Reset POS Cache
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
