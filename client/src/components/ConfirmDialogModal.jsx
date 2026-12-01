import React from 'react';

export default function ConfirmDialogModal({ confirmDialog, closeConfirmDialog, lang }) {
  if (!confirmDialog.isOpen) return null;
  return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.78)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16
        }}
        onClick={closeConfirmDialog}
      >
        <div
          style={{
            background: 'linear-gradient(135deg, rgba(20, 28, 24, 0.98) 0%, rgba(13, 19, 16, 0.99) 100%)',
            border: `1px solid ${confirmDialog.type === 'danger' ? 'rgba(239, 68, 68, 0.45)' : 'rgba(245, 158, 11, 0.45)'}`,
            borderRadius: 20,
            padding: '28px 24px',
            maxWidth: 440,
            width: '100%',
            boxShadow: confirmDialog.type === 'danger'
              ? '0 25px 60px rgba(0, 0, 0, 0.8), 0 0 35px rgba(239, 68, 68, 0.22)'
              : '0 25px 60px rgba(0, 0, 0, 0.8), 0 0 35px rgba(245, 158, 11, 0.22)',
            position: 'relative'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top Close '✕' Button */}
          <button
            onClick={closeConfirmDialog}
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              background: 'rgba(255, 255, 255, 0.06)',
              border: 'none',
              borderRadius: '50%',
              width: 30,
              height: 30,
              color: 'var(--text-muted)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.background = 'rgba(255,255,255,0.12)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; }}
          >
            ✕
          </button>

          {/* Glowing Icon Badge */}
          <div style={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            background: confirmDialog.type === 'danger' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.15)',
            border: `1px solid ${confirmDialog.type === 'danger' ? 'rgba(239, 68, 68, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`,
            boxShadow: confirmDialog.type === 'danger' ? '0 0 20px rgba(239, 68, 68, 0.25)' : '0 0 20px rgba(245, 158, 11, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 26,
            margin: '0 auto 16px auto'
          }}>
            {confirmDialog.type === 'danger' ? '🗑️' : '⚠️'}
          </div>

          {/* Title */}
          <h3 style={{
            fontSize: 19,
            fontWeight: 800,
            color: '#ffffff',
            textAlign: 'center',
            marginBottom: 8,
            letterSpacing: '-0.3px'
          }}>
            {confirmDialog.title}
          </h3>

          {/* Message */}
          <p style={{
            fontSize: 13.5,
            color: 'var(--text-light)',
            textAlign: 'center',
            lineHeight: 1.5,
            marginBottom: confirmDialog.detail ? 12 : 22
          }}>
            {confirmDialog.message}
          </p>

          {/* Detail Box */}
          {confirmDialog.detail && (
            <div style={{
              background: 'rgba(0, 0, 0, 0.35)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: 12,
              padding: '10px 14px',
              fontSize: 12.5,
              color: '#fca5a5',
              textAlign: 'center',
              marginBottom: 22,
              wordBreak: 'break-word',
              fontWeight: 600
            }}>
              {confirmDialog.detail}
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <button
              type="button"
              onClick={closeConfirmDialog}
              style={{
                padding: '11px 16px',
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#e2e8f0',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)'; }}
            >
              {confirmDialog.cancelText || (lang === 'en' ? 'Cancel' : 'Hủy Bỏ')}
            </button>

            <button
              type="button"
              onClick={confirmDialog.onConfirm}
              style={{
                padding: '11px 16px',
                borderRadius: 12,
                background: confirmDialog.type === 'danger'
                  ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
                  : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                border: 'none',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: 13,
                cursor: 'pointer',
                boxShadow: confirmDialog.type === 'danger'
                  ? '0 4px 18px rgba(239, 68, 68, 0.45)'
                  : '0 4px 18px rgba(16, 185, 129, 0.45)',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
            >
              {confirmDialog.confirmText || (lang === 'en' ? 'Confirm' : 'Xác Nhận')}
            </button>
          </div>
        </div>
      </div>
  );
}
