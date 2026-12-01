import React from 'react';
import { CURRENT_YEAR } from '../constants/config';

export default function AuthGatePage({
  authError, authForm, authLoading, authTab, changeLang, handleAuthSubmit, handleQuickAdminLogin, lang, setAuthError, setAuthForm, setAuthTab, toast,
}) {
  return (
      <div className="auth-fullscreen-page">
        {/* Nút chuyển đổi ngôn ngữ ở góc trên màn hình */}
        <div style={{ position: 'absolute', top: 20, right: 24, zIndex: 50 }}>
          <div className="lang-pill-group">
            <button className={`lang-btn ${lang === 'vi' ? 'active' : ''}`} onClick={() => changeLang('vi')}>VI</button>
            <button className={`lang-btn ${lang === 'en' ? 'active' : ''}`} onClick={() => changeLang('en')}>EN</button>
          </div>
        </div>

        <div className="auth-card-box">
          <div className="auth-brand-header">
            <div className="auth-brand-logo">🌿</div>
            <h1 className="auth-brand-title">AgriTech</h1>
            <div className="auth-brand-sub">
              {lang === 'en' ? 'SMART AGRI OPERATING SYSTEM' : 'HỆ THỐNG NÔNG NGHIỆP THÔNG MINH'}
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 10, lineHeight: 1.5 }}>
              {lang === 'en'
                ? 'Please sign in or create an account to access AI crop diagnostics and farm operations.'
                : 'Vui lòng đăng nhập hoặc đăng ký tài khoản để truy cập toàn bộ hệ thống chẩn đoán AI và vận hành nông trại.'}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <button
              type="button"
              className={authTab === 'login' ? 'btn-neon' : 'btn-dark'}
              style={{ flex: 1, padding: '10px 0', fontSize: 14, fontWeight: 700 }}
              onClick={() => { setAuthTab('login'); setAuthError(null); }}
            >
              {lang === 'en' ? 'Sign In' : 'Đăng Nhập'}
            </button>
            <button
              type="button"
              className={authTab === 'register' ? 'btn-neon' : 'btn-dark'}
              style={{ flex: 1, padding: '10px 0', fontSize: 14, fontWeight: 700 }}
              onClick={() => { setAuthTab('register'); setAuthError(null); }}
            >
              {lang === 'en' ? 'Register' : 'Đăng Ký'}
            </button>
          </div>

          {authError && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.45)',
              borderRadius: 10,
              padding: '10px 14px',
              fontSize: 13,
              color: '#fca5a5',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              lineHeight: 1.45,
              marginBottom: 14
            }}>
              <span style={{ fontSize: 16 }}>⚠️</span>
              <div style={{ flex: 1 }}>{authError}</div>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {authTab === 'register' && (
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
                  {lang === 'en' ? 'Full Name / Display Name' : 'Họ và tên / Tên hiển thị'}
                </label>
                <input
                  className="input-field"
                  placeholder={lang === 'en' ? "e.g. John Farmer" : "Ví dụ: Nguyễn Văn Nông Dân"}
                  value={authForm.name}
                  onChange={(e) => { setAuthForm({ ...authForm, name: e.target.value }); setAuthError(null); }}
                  required
                />
              </div>
            )}

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
                {lang === 'en' ? 'Email Address' : 'Địa chỉ Email'}
              </label>
              <input
                className="input-field"
                type="email"
                placeholder="name@gmail.com"
                value={authForm.email}
                onChange={(e) => { setAuthForm({ ...authForm, email: e.target.value }); setAuthError(null); }}
                required
              />
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
                {lang === 'en' ? 'Password' : 'Mật khẩu'}
              </label>
              <input
                className="input-field"
                type="password"
                placeholder={lang === 'en' ? "Enter password..." : "Nhập mật khẩu..."}
                value={authForm.pass}
                onChange={(e) => { setAuthForm({ ...authForm, pass: e.target.value }); setAuthError(null); }}
                required
              />
            </div>

            {authTab === 'register' && (
              <div style={{ background: 'rgba(31, 214, 117, 0.08)', border: '1px solid rgba(31, 214, 117, 0.25)', borderRadius: 10, padding: '10px 12px', fontSize: 12, color: 'var(--text-light)', lineHeight: 1.45 }}>
                {lang === 'en'
                  ? <>📧 <strong>Automated Notice:</strong> Upon registration, AgriTech will immediately dispatch a welcome email and agronomy guide to your inbox.</>
                  : <>📧 <strong>Thông báo tự động:</strong> Khi đăng ký, hệ thống AgriTech sẽ lập tức gửi email chào mừng kèm phác đồ canh tác về hòm thư của bạn.</>}
              </div>
            )}

            <button
              type="submit"
              className="btn-neon"
              disabled={authLoading}
              style={{
                padding: '12px 0',
                fontSize: 15,
                fontWeight: 800,
                marginTop: 4,
                width: '100%',
                borderRadius: 12,
                opacity: authLoading ? 0.7 : 1,
                cursor: authLoading ? 'wait' : 'pointer'
              }}
            >
              {authLoading
                ? (lang === 'en' ? 'PROCESSING...' : 'ĐANG XỬ LÝ...')
                : (authTab === 'login' ? (lang === 'en' ? 'SIGN IN TO SYSTEM →' : 'ĐĂNG NHẬP VÀO HỆ THỐNG →') : (lang === 'en' ? 'CREATE NEW ACCOUNT →' : 'TẠO TÀI KHOẢN MỚI →'))}
            </button>
          </form>

          {/* Shortcut đăng nhập nhanh cho Quản trị viên KyleZera */}
          <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px dashed var(--border-dark)', textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 10 }}>
              {lang === 'en' ? 'Administrator Shortcut:' : 'Dành riêng cho Quản trị viên:'}
            </div>
            <button
              type="button"
              className="btn-dark"
              style={{ width: '100%', fontSize: 12, padding: '8px 12px', borderRadius: 10, borderColor: 'rgba(31, 214, 117, 0.4)', color: 'var(--neon)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              onClick={handleQuickAdminLogin}
            >
              {lang === 'en' ? '👑 Quick Login as Admin (KyleZera)' : '👑 Đăng nhập nhanh Quản trị viên (KyleZera)'}
            </button>
          </div>
        </div>

        {/* Footer bản quyền */}
        <div style={{ marginTop: 24, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
          <div>
            {lang === 'en'
              ? <>© {CURRENT_YEAR} <strong>AgriTech</strong> — Smart Agriculture Operating System</>
              : <>© {CURRENT_YEAR} <strong>AgriTech</strong> — Hệ Thống Nông Nghiệp Thông Minh</>}
          </div>
          <div style={{ marginTop: 2, color: '#ecfdf5' }}>
            {lang === 'en'
              ? <>All rights reserved by <strong>TLA Group</strong></>
              : <>Bản quyền thuộc về <strong>TLA Group</strong></>}
          </div>
        </div>

        {toast && (
          <div className="toast-box" style={{ display: 'block' }}>
            {toast}
          </div>
        )}
      </div>
    );
}
