import React from 'react';
import { MASTER_ADMIN_EMAIL } from '../constants/config';

export default function UserPortalPage({
  chatMessages,
  dailyScanCount,
  diagnosisHistory,
  handleAvatarClick,
  handleLogout,
  handleUpdateUserRole,
  handleUpdateUserStatus,
  inspectingUser,
  lang,
  navigate,
  scanResult,
  setAuthModalOpen,
  setAuthTab,
  setInspectingUser,
  t,
  user,
  usersList,
}) {
  if (!user.loggedIn) {
    return (
      <div className="dark-card" style={{ padding: '60px 24px', textAlign: 'center', maxWidth: 520, margin: '40px auto' }}>
        <div style={{ fontSize: 52, marginBottom: 16 }}>👤</div>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-main)', marginBottom: 10 }}>
          {t.notLoggedInTitle || (lang === 'en' ? 'You Are Not Signed In' : 'Bạn Chưa Đăng Nhập')}
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
          {t.notLoggedInDesc || (lang === 'en' ? 'Please sign in or create an account to access smart farming features and your workspace.' : 'Vui lòng đăng nhập hoặc tạo tài khoản để truy cập Workspace cá nhân và quản lý dữ liệu canh tác.')}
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
  const regularUsers = usersList.filter(u => !u.is_master_admin);
  const activeTargetUser = isMaster
    ? ((inspectingUser && regularUsers.find(x => x.id === inspectingUser.id || x.email === inspectingUser.email)) || regularUsers[0] || null)
    : user;

  if (isMaster && !activeTargetUser) {
    return (
      <div className="dark-card" style={{ padding: '60px 24px', textAlign: 'center', maxWidth: 620, margin: '40px auto' }}>
        <div style={{ fontSize: 52, marginBottom: 16 }}>👥</div>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)', marginBottom: 10 }}>
          {lang === 'en' ? 'No Registered User Accounts Yet' : 'Chưa Có Tài Khoản Người Dùng Nào'}
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
          {lang === 'en' ? (
            <>
              You are logged in as Master Administrator (<strong>KyleZera</strong>).<br />
              There are currently no regular user accounts registered to inspect workspaces. When farmers or users register, you can supervise their farming cycles, diagnostics, and consultation records here.
            </>
          ) : (
            <>
              Bạn đang đăng nhập với tư cách Quản trị viên tối cao (<strong>KyleZera</strong>).<br />
              Hiện tại hệ thống chưa có tài khoản User nào đăng ký mới để xem Workspace. Khi có người dùng tạo tài khoản, bạn có thể giám sát toàn bộ mùa vụ, chẩn đoán và trao đổi cố vấn của họ tại đây.
            </>
          )}
        </p>
        <button className="btn-neon" onClick={() => navigate('admin')}>
          {lang === 'en' ? 'Go to Admin Dashboard →' : 'Về Bảng Điều Khiển Quản Trị Admin →'}
        </button>
      </div>
    );
  }

  const targetDisplayName = activeTargetUser.name || activeTargetUser.full_name || (activeTargetUser.email ? activeTargetUser.email.split('@')[0] : 'Người dùng');
  const targetInitial = targetDisplayName.charAt(0).toUpperCase();

  return (
    <div className="cream-shell">
      {/* Thanh điều hướng dành riêng cho Quản trị viên khi giám sát Workspace của User */}
      {isMaster && (
        <div style={{
          background: 'linear-gradient(135deg, rgba(31, 214, 117, 0.12), rgba(16, 185, 129, 0.04))',
          border: '1.5px solid rgba(31, 214, 117, 0.45)',
          borderRadius: 16,
          padding: '14px 20px',
          marginBottom: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: 'rgba(31, 214, 117, 0.2)',
              border: '1.5px solid var(--neon)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 20
            }}>
              👑
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--neon)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {t.monitoringTitle || (lang === 'en' ? "ADMINISTRATOR — SUPERVISING USER WORKSPACE" : "QUẢN TRỊ VIÊN — ĐANG GIÁM SÁT WORKSPACE CỦA USER")}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-main)', marginTop: 2 }}>
                {t.monitoringSub || (lang === 'en' ? "Reviewing crop health and diagnostic records for account:" : "Xem thông tin canh tác và kết quả chẩn đoán của tài khoản:")} <strong style={{ color: 'var(--neon)' }}>{targetDisplayName}</strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.selectUserLabel || (lang === 'en' ? "Select User:" : "Chọn User:")}</label>
            <select
              className="input-field"
              style={{ minWidth: 240, padding: '8px 12px', fontSize: 13, fontWeight: 700 }}
              value={activeTargetUser.id}
              onChange={(e) => {
                const found = regularUsers.find(x => x.id === e.target.value);
                if (found) setInspectingUser(found);
              }}
            >
              {regularUsers.map(u => (
                <option key={u.id} value={u.id}>
                  👤 {u.name} ({u.email}) — {u.role === 'Expert' ? 'Expert' : 'User'}
                </option>
              ))}
            </select>

            <button
              className="btn-dark"
              style={{ fontSize: 12, padding: '8px 14px' }}
              onClick={() => navigate('admin')}
            >
              {t.adminBoardBtn || (lang === 'en' ? "⚙️ Admin Dashboard" : "⚙️ Bảng Quản Trị")}
            </button>
          </div>
        </div>
      )}

      {/* Header Thẻ Workspace của Người dùng */}
      <div style={{ background: 'linear-gradient(125deg, #102a1e 0%, #193d2c 100%)', borderRadius: 20, padding: 24, color: '#fff', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                background: 'rgba(31, 214, 117, 0.2)',
                border: '1.5px solid var(--neon)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 24,
                fontWeight: 800,
                color: 'var(--neon)',
                overflow: 'hidden',
                cursor: !isMaster ? 'pointer' : 'default'
              }}
              onClick={!isMaster ? handleAvatarClick : undefined}
              title={!isMaster ? (lang === 'en' ? "Click to change avatar" : "Nhấn để đổi ảnh đại diện") : undefined}
            >
              {activeTargetUser.avatar ? (
                <img src={activeTargetUser.avatar} alt="User Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : targetInitial}
            </div>
            <div>
              <div className="tag-eyebrow" style={{ marginBottom: 2, color: 'var(--neon)' }}>
                {isMaster ? `${t.workspaceOf || (lang === 'en' ? 'USER WORKSPACE:' : 'WORKSPACE NGƯỜI DÙNG:')} ${targetDisplayName.toUpperCase()}` : (t.personalWorkspace || (lang === 'en' ? 'PERSONAL WORKSPACE' : 'WORKSPACE CÁ NHÂN'))}
              </div>
              <div style={{ fontSize: 26, fontWeight: 800 }}>{targetDisplayName}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {activeTargetUser.email} · {lang === 'en' ? 'Role' : 'Vai trò'}: {activeTargetUser.role === 'Expert' ? (t.roleExpert || (lang === 'en' ? '🌿 Agricultural Expert' : '🌿 Chuyên gia Nông nghiệp')) : (t.roleUser || (lang === 'en' ? '👤 Farmer / User' : '👤 Người dùng (Nông dân)'))} · {lang === 'en' ? 'Status' : 'Trạng thái'}: {activeTargetUser.status === 'Đã khóa' ? (lang === 'en' ? 'Locked' : 'Đã khóa') : (lang === 'en' ? 'Active' : 'Hoạt động')}
              </div>
              <div style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{
                  fontSize: 11,
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: activeTargetUser.role === 'Expert' ? 'rgba(59, 130, 246, 0.25)' : 'rgba(31, 214, 117, 0.15)',
                  color: activeTargetUser.role === 'Expert' ? '#93c5fd' : 'var(--neon)',
                  border: `1px solid ${activeTargetUser.role === 'Expert' ? 'rgba(59, 130, 246, 0.45)' : 'rgba(31, 214, 117, 0.4)'}`,
                  fontWeight: 800
                }}>
                  {activeTargetUser.role === 'Expert'
                    ? (lang === 'en' ? '⚡ EXPERT PRO TIER (UNLIMITED SCANS & BATCH MULTI-SCAN)' : '⚡ GÓI CHUYÊN GIA EXPERT PRO (QUÉT VÔ HẠN & QUÉT HÀNG LOẠT)')
                    : (lang === 'en' ? `📊 FARMER TIER (${dailyScanCount}/10 SCANS TODAY)` : `📊 GÓI NÔNG DÂN TIÊU CHUẨN (${dailyScanCount}/10 LƯỢT QUÉT HÔM NAY)`)}
                </span>
              </div>
            </div>
          </div>

          {isMaster ? (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button
                className="btn-dark"
                style={{ padding: '8px 14px', fontSize: 12 }}
                onClick={() => handleUpdateUserRole(activeTargetUser, activeTargetUser.role === 'Expert' ? 'User' : 'Expert')}
              >
                {activeTargetUser.role === 'Expert' ? (t.downgradeUser || (lang === 'en' ? 'Demote to User' : 'Hạ xuống User')) : (t.upgradeExpert || (lang === 'en' ? '⚡ Promote to Expert' : '⚡ Nâng cấp thành Expert'))}
              </button>
              <button
                className="btn-dark"
                style={{ padding: '8px 14px', fontSize: 12, color: activeTargetUser.status === 'Đã khóa' ? 'var(--neon)' : '#f87171' }}
                onClick={() => handleUpdateUserStatus(activeTargetUser)}
              >
                {activeTargetUser.status === 'Đã khóa' ? (t.unlockAccount || (lang === 'en' ? '🔓 Unlock Account' : '🔓 Mở khóa tài khoản')) : (t.lockAccount || (lang === 'en' ? '🔒 Lock Account' : '🔒 Khóa tài khoản này'))}
              </button>
            </div>
          ) : (
            <button
              className="btn-dark"
              style={{ borderColor: 'rgba(239, 68, 68, 0.4)', color: '#f87171', background: 'rgba(239, 68, 68, 0.08)', padding: '8px 16px', fontSize: 12 }}
              onClick={() => handleLogout()}
              title={lang === 'en' ? 'Log out of system' : "Đăng xuất khỏi hệ thống"}
            >
              🚪 {t.authLogout || (lang === 'en' ? "LOGOUT" : "Đăng Xuất")}
            </button>
          )}
        </div>
      </div>

      {/* Thống kê hoạt động của Người dùng */}
      <div className="grid-3" style={{ gap: 14, marginBottom: 20 }}>
        <div className="cream-card">
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-dark-muted)' }}>{isMaster ? (t.scanCount || (lang === 'en' ? "USER DIAGNOSTIC SCANS" : "LƯỢT QUÉT CHẨN ĐOÁN CỦA USER")) : (t.scanCountSelf || (lang === 'en' ? "DIAGNOSTIC SCANS" : "LƯỢT QUÉT CHẨN ĐOÁN"))}</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>
            {activeTargetUser.total_diagnoses !== undefined ? activeTargetUser.total_diagnoses : (scanResult ? 1 : 2)}
          </div>
          <div style={{ fontSize: 11, color: 'var(--neon-dark, #059669)', marginTop: 2 }}>{lang === 'en' ? 'AI PlantDoc Analysis' : 'Phân tích AI PlantDoc'}</div>
        </div>
        <div className="cream-card">
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-dark-muted)' }}>{t.consultCount || (lang === 'en' ? "AI CONSULTATIONS" : "PHIÊN CỐ VẤN AI")}</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>
            {chatMessages.length > 1 ? Math.floor(chatMessages.length / 2) : 1}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-dark-muted)', marginTop: 2 }}>{lang === 'en' ? 'Smart advice sessions' : 'Lượt hỏi đáp cố vấn'}</div>
        </div>
        <div className="cream-card">
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-dark-muted)' }}>{t.postsCount || (lang === 'en' ? "ACTIVE REGIMENS" : "PHÁC ĐỒ ÁP DỤNG")}</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>
            {(diagnosisHistory && diagnosisHistory.length) || (scanResult ? 1 : 0) || 1}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-dark-muted)', marginTop: 2 }}>{lang === 'en' ? 'Prescribed treatment plans' : 'Quy trình phòng trừ đang theo dõi'}</div>
        </div>
      </div>

      {/* Lịch sử chẩn đoán bệnh cây của người dùng */}
      <div className="cream-card">
        <div className="tag-eyebrow">{t.treatmentHistoryTitle || (lang === 'en' ? "AI PLANTDOC DIAGNOSIS LOG FOR" : "NHẬT KÝ CHẨN ĐOÁN AI PLANTDOC CỦA")} {targetDisplayName.toUpperCase()}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 10, background: '#fcfcf9', border: '1px solid var(--border-light)' }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 13 }}>
                {lang === 'en' ? '🩺 Diagnosis: Rice Blast (Pyricularia oryzae)' : '🩺 Chẩn đoán bệnh: Đạo ôn lá (Pyricularia oryzae)'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-dark-muted)' }}>
                {lang === 'en' ? 'Sample: Rice leaf · AI YOLO11 Confidence: 94.2% · Regimen: Tricyclazole' : 'Mẫu chụp: Lá lúa · Độ tin cậy AI YOLO11: 94.2% · Phác đồ: Tricyclazole'}
              </div>
            </div>
            <span className="pill-badge" style={{ fontSize: 11 }}>
              {lang === 'en' ? 'Treatment stabilized' : 'Đã điều trị ổn định'}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 10, background: '#fcfcf9', border: '1px solid var(--border-light)' }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 13 }}>
                {lang === 'en' ? '🩺 Diagnosis: Tomato Septoria Leaf Spot' : '🩺 Chẩn đoán bệnh: Đốm mắt cua cà chua (Septoria)'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-dark-muted)' }}>
                {lang === 'en' ? 'Sample: Tomato leaf · AI YOLO11 Confidence: 88.7% · Regimen: Difenoconazole' : 'Mẫu chụp: Lá cà chua · Độ tin cậy AI YOLO11: 88.7% · Phác đồ: Difenoconazole'}
              </div>
            </div>
            <span className="pill-badge warn" style={{ fontSize: 11 }}>
              {lang === 'en' ? 'Under observation' : 'Đang theo dõi'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
