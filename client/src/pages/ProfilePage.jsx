import React, { useState } from 'react';
import { MASTER_ADMIN_EMAIL, getLocalizedBio } from '../constants/config';

export default function ProfilePage({
  handleAvatarClick,
  handleAvatarDragLeave,
  handleAvatarDragOver,
  handleAvatarDrop,
  handleChangeUserPassword,
  handleLogout,
  handleOpenEditProfile,
  isAvatarDragging,
  lang,
  navigate,
  setAuthModalOpen,
  setAuthTab,
  t,
  user,
}) {
  const [pwOpen, setPwOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwShow, setPwShow] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwFeedback, setPwFeedback] = useState(null);

  const onSubmitPassword = async (e) => {
    e.preventDefault();
    if (!handleChangeUserPassword) return;
    setPwLoading(true);
    setPwFeedback(null);
    const res = await handleChangeUserPassword(pwForm);
    setPwLoading(false);
    setPwFeedback(res);
    if (res && res.ok) {
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    }
  };
  if (!user.loggedIn) {
    return (
      <div className="dark-card" style={{ padding: '60px 24px', textAlign: 'center', maxWidth: 520, margin: '40px auto' }}>
        <div style={{ fontSize: 52, marginBottom: 16 }}>🪪</div>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-main)', marginBottom: 10 }}>
          {t.notLoggedInTitle || (lang === 'en' ? 'You Are Not Signed In' : 'Bạn Chưa Đăng Nhập')}
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
          {t.notLoggedInDesc || (lang === 'en' ? 'Please sign in or create an account to view and manage your profile.' : 'Vui lòng đăng nhập hoặc tạo tài khoản để xem và quản lý hồ sơ cá nhân của bạn.')}
        </p>
        <button
          className="btn-neon"
          onClick={() => { setAuthTab('login'); setAuthModalOpen(true); }}
        >
          {t.loginNowBtn || (lang === 'en' ? 'Sign In / Register Now →' : 'Đăng Nhập / Đăng Ký Ngay →')}
        </button>
      </div>
    );
  }

  const isMaster = (user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL;
  const currentDisplayName = user.displayName || user.name || (isMaster ? 'KyleZera' : 'Người dùng');
  const initial = currentDisplayName.charAt(0).toUpperCase();

  return (
    <div style={{ maxWidth: 960, margin: '0 auto' }}>
      {/* Thanh điều hướng nhanh */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
        <button
          className="btn-dark"
          style={{ fontSize: 12, padding: '7px 14px', display: 'flex', alignItems: 'center', gap: 6 }}
          onClick={() => navigate('overview')}
        >
          {t.backOverview || "← Quay lại Tổng quan"}
        </button>
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          {t.profileSub || "Hệ sinh thái AgriTech · Hồ Sơ Thành Viên"}
        </div>
      </div>

      {/* Banner Cover & Định danh người dùng */}
      <div className="profile-cover-banner">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
            <div
              className={`profile-avatar-big ${isAvatarDragging ? 'dragging' : ''}`}
              onClick={handleAvatarClick}
              onDragOver={handleAvatarDragOver}
              onDragEnter={handleAvatarDragOver}
              onDragLeave={handleAvatarDragLeave}
              onDrop={handleAvatarDrop}
              title={lang === 'en' ? "Click or drag & drop photo here to change avatar" : "Nhấn hoặc kéo thả ảnh vào đây để đổi ảnh đại diện"}
            >
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt="Avatar"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
                />
              ) : (
                initial
              )}
              <div className="profile-avatar-overlay">
                <span style={{ fontSize: 20 }}>{isAvatarDragging ? '📥' : '📷'}</span>
                <span style={{ fontSize: 10, textAlign: 'center', lineHeight: 1.2, padding: '0 4px', fontWeight: 800 }}>
                  {isAvatarDragging
                    ? (lang === 'en' ? 'Drop photo here' : 'Thả ảnh vào đây')
                    : (lang === 'en' ? 'Change / Drop' : 'Đổi / Kéo thả')}
                </span>
              </div>
              <div className="profile-avatar-badge-btn" title={lang === 'en' ? "Upload new photo" : "Tải ảnh từ máy"}>
                📷
              </div>
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                <h2 style={{ fontSize: 28, fontWeight: 900, margin: 0, color: '#fff', letterSpacing: '-0.3px' }}>
                  {currentDisplayName}
                </h2>
                {user.pronouns && (
                  <span className="profile-pronouns-badge">
                    {user.pronouns}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                <span className="profile-role-pill">
                  {isMaster ? (t.roleMasterAdmin || '👑 Master Admin') : ((user.role || '').toLowerCase() === 'expert' ? (t.roleExpert || '🌿 Chuyên gia') : (t.roleUser || '👤 Người dùng'))}
                </span>
                <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  ✉️ {user.email} <span style={{ color: 'var(--neon)', fontWeight: 800 }}>{t.verifiedEmail || "✓ Đã xác thực"}</span>
                </span>
              </div>

              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)' }}>
                {t.activeStatus || "🟢 Đang hoạt động"} · {t.memberSince || "Thành viên từ"}: 2026
              </div>
            </div>
          </div>

          {/* NÚT EDIT PROFILE */}
          <div>
            <button
              className="btn-neon"
              style={{
                padding: '10px 22px',
                fontSize: 13,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 0 16px rgba(31, 214, 117, 0.35)'
              }}
              onClick={handleOpenEditProfile}
            >
              <span>✏️</span>
              <span>{t.editProfileBtn || "Edit Profile"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* PHẦN BIO (Tiểu sử & Giới thiệu cá nhân) */}
      <div className="dark-card" style={{ padding: '24px 28px', marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div className="tag-eyebrow" style={{ color: 'var(--neon)', display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
            <span>📝</span>
            <span>{t.bioHeading || "TIỂU SỬ & GIỚI THIỆU (BIO)"}</span>
          </div>
          <button
            className="btn-dark"
            style={{ fontSize: 11, padding: '5px 12px' }}
            onClick={handleOpenEditProfile}
          >
            {t.editBioBtn || "✏️ Chỉnh sửa Bio"}
          </button>
        </div>

        <div style={{
          fontSize: 14,
          lineHeight: 1.75,
          color: user.bio ? 'var(--text-main)' : 'var(--text-muted)',
          fontStyle: user.bio ? 'normal' : 'italic',
          background: 'rgba(255, 255, 255, 0.025)',
          padding: '18px 22px',
          borderRadius: 14,
          border: '1px solid var(--border-dark)'
        }}>
          {getLocalizedBio(user.bio, lang)}
        </div>
      </div>

      {/* Các thẻ thông tin tổng quan & Thiết lập */}
      <div className="grid-3" style={{ gap: 16, marginBottom: 24 }}>
        <div className="dark-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
            {t.displayNameCard || "TÊN HIỂN THỊ (DISPLAY NAME)"}
          </div>
          <div style={{ fontSize: 18, fontWeight: 800, marginTop: 6, color: '#fff' }}>
            {currentDisplayName}
          </div>
          <div style={{ fontSize: 12, color: 'var(--neon)', marginTop: 4 }}>
            {t.displayNameDesc || "Tên được hiển thị trên hệ thống"}
          </div>
        </div>

        <div className="dark-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
            {t.pronounsCard || "DANH XƯNG (PRONOUNS)"}
          </div>
          <div style={{ fontSize: 18, fontWeight: 800, marginTop: 6, color: '#fff' }}>
            {user.pronouns || (t.pronounsNotSet || 'Chưa thiết lập')}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {user.pronouns ? (t.pronounsSet || 'Đã cài đặt danh xưng xưng hô') : (t.pronounsHint || 'Nhấn Edit Profile để thêm')}
          </div>
        </div>

        <div className="dark-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
            {t.roleCard || "VAI TRÒ TRUY CẬP HỆ THỐNG"}
          </div>
          <div style={{ fontSize: 18, fontWeight: 800, marginTop: 6, color: 'var(--neon)' }}>
            {isMaster ? 'Master Admin' : ((user.role || '').toLowerCase() === 'expert' ? 'Expert' : 'Farmer')}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {isMaster ? (t.roleMasterAdminDesc || 'Toàn quyền điều hành AgriTech') : (t.roleStandardDesc || 'Quyền thành viên tiêu chuẩn')}
          </div>
        </div>
      </div>

      {/* Bảo mật & Đổi mật khẩu */}
      <div className="dark-card" style={{ padding: '20px 24px', marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div className="tag-eyebrow" style={{ color: 'var(--neon)', margin: 0 }}>
              🔐 {lang === 'en' ? 'ACCOUNT SECURITY' : 'BẢO MẬT TÀI KHOẢN'}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {lang === 'en' ? 'Update your account password regularly to keep your workspace secure.' : 'Đổi mật khẩu định kỳ để bảo vệ tài khoản và lịch sử chẩn đoán của bạn.'}
            </div>
          </div>
          <button
            type="button"
            className="btn-dark"
            style={{ fontSize: 12, padding: '8px 14px' }}
            onClick={() => { setPwOpen(prev => !prev); setPwFeedback(null); }}
          >
            {pwOpen
              ? (lang === 'en' ? '✕ Close' : '✕ Đóng')
              : (lang === 'en' ? '🔑 Change Password' : '🔑 Đổi mật khẩu')}
          </button>
        </div>

        {pwOpen && (
          <form onSubmit={onSubmitPassword} style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, alignItems: 'end' }}>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 5 }}>
                {lang === 'en' ? 'Current Password' : 'Mật khẩu hiện tại'}
              </label>
              <input
                type={pwShow ? 'text' : 'password'}
                className="input-field"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                placeholder="••••••"
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 5 }}>
                {lang === 'en' ? 'New Password (≥ 6 chars)' : 'Mật khẩu mới (≥ 6 ký tự)'}
              </label>
              <input
                type={pwShow ? 'text' : 'password'}
                className="input-field"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                placeholder="••••••"
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 5 }}>
                {lang === 'en' ? 'Confirm New Password' : 'Xác nhận mật khẩu mới'}
              </label>
              <input
                type={pwShow ? 'text' : 'password'}
                className="input-field"
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                placeholder="••••••"
                required
              />
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', gridColumn: '1 / -1', flexWrap: 'wrap' }}>
              <button
                type="submit"
                className="btn-neon"
                disabled={pwLoading}
                style={{ padding: '9px 18px', fontSize: 12.5, fontWeight: 800 }}
              >
                {pwLoading
                  ? (lang === 'en' ? 'Saving...' : 'Đang lưu...')
                  : (lang === 'en' ? '✅ Update Password' : '✅ Cập nhật mật khẩu')}
              </button>
              <button
                type="button"
                className="btn-dark"
                style={{ padding: '8px 12px', fontSize: 12 }}
                onClick={() => setPwShow(prev => !prev)}
              >
                {pwShow ? (lang === 'en' ? '🙈 Hide' : '🙈 Ẩn') : (lang === 'en' ? '👁️ Show' : '👁️ Hiện')}
              </button>
              {pwFeedback && (
                <span style={{ fontSize: 12.5, fontWeight: 700, color: pwFeedback.ok ? 'var(--neon)' : '#f87171' }}>
                  {pwFeedback.message}
                </span>
              )}
            </div>
          </form>
        )}
      </div>

      {/* Lối tắt phân hệ nhanh */}
      <div className="dark-card" style={{ padding: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#fff' }}>{t.shortcutsHeading || "Truy cập nhanh các phân hệ làm việc"}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {isMaster ? (t.shortcutsAdminDesc || 'Quản lý toàn diện người dùng, cấu hình mô hình YOLO11n và hệ thống') : (t.shortcutsUserDesc || 'Chẩn đoán bệnh lá lúa AI, phác đồ điều trị và cố vấn nông nghiệp')}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {isMaster ? (
            <>
              <button className="btn-neon" onClick={() => navigate('admin')}>⚙️ {t.tabs.admin}</button>
              <button className="btn-dark" onClick={() => navigate('user')}>👥 {t.tabs.user}</button>
            </>
          ) : (
            <>
              <button className="btn-neon" onClick={() => navigate('scanner')}>🔬 {t.tabs.scanner}</button>
              <button className="btn-dark" onClick={() => navigate('chatbot')}>💬 {t.tabs.chatbot}</button>
            </>
          )}
          <button
            className="btn-dark"
            style={{ borderColor: 'rgba(239, 68, 68, 0.4)', color: '#f87171' }}
            onClick={() => handleLogout()}
          >
            🚪 {t.authLogout || "ĐĂNG XUẤT"}
          </button>
        </div>
      </div>
    </div>
  );
}
