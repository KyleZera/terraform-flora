import React from 'react';

const isChunkLoadError = (err) => {
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    msg.includes('dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('loading chunk') ||
    msg.includes('chunkloaderror')
  );
};

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, isAutoReloading: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("AgriTech Application Crash caught by ErrorBoundary:", error, errorInfo);
    if (isChunkLoadError(error)) {
      const last = Number(sessionStorage.getItem('agritech_chunk_reloaded_at') || 0);
      if (Date.now() - last > 10000) {
        sessionStorage.setItem('agritech_chunk_reloaded_at', String(Date.now()));
        this.setState({ isAutoReloading: true });
        window.location.reload();
      }
    }
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    this.setState({ hasError: false, error: null, isAutoReloading: false });
    window.location.hash = '';
  };

  render() {
    if (this.state.isAutoReloading) {
      return (
        <div style={{
          minHeight: '100vh',
          background: '#07100b',
          color: '#6ee7b7',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 15,
          fontWeight: 700,
          fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
        }}>
          🔄 Đang cập nhật phiên bản giao diện mới...
        </div>
      );
    }
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          background: '#07100b',
          color: '#ecfdf5',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
        }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(16, 42, 30, 0.95), rgba(7, 16, 11, 0.98))',
            border: '1.5px solid rgba(239, 68, 68, 0.4)',
            borderRadius: 20,
            padding: '40px 32px',
            maxWidth: 560,
            width: '100%',
            textAlign: 'center',
            boxShadow: '0 20px 40px rgba(0,0,0,0.6)'
          }}>
            <div style={{ fontSize: 52, marginBottom: 16 }}>⚠️</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: '#f87171', marginBottom: 12 }}>
              Đã xảy ra sự cố hiển thị giao diện
            </h2>
            <p style={{ fontSize: 14, color: '#a7f3d0', lineHeight: 1.6, marginBottom: 20 }}>
              Hệ thống AgriTech vừa gặp sự cố render không mong muốn. Dữ liệu canh tác của bạn đã được lưu an toàn.
            </p>
            {this.state.error && (
              <pre style={{
                background: 'rgba(0,0,0,0.5)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 10,
                padding: 12,
                fontSize: 12,
                color: '#fca5a5',
                textAlign: 'left',
                overflowX: 'auto',
                marginBottom: 24,
                fontFamily: 'monospace'
              }}>
                {this.state.error.toString()}
              </pre>
            )}
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button
                onClick={this.handleReset}
                style={{
                  background: 'rgba(31, 214, 117, 0.15)',
                  border: '1px solid #1fd675',
                  color: '#1fd675',
                  padding: '10px 20px',
                  borderRadius: 10,
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                🔄 Thử lại
              </button>
              <button
                onClick={this.handleReload}
                style={{
                  background: 'linear-gradient(135deg, #1fd675 0%, #10b981 100%)',
                  border: 'none',
                  color: '#07100b',
                  padding: '10px 20px',
                  borderRadius: 10,
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                ⚡ Tải lại ứng dụng
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
