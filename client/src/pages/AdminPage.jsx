import React from 'react';
import { MASTER_ADMIN_EMAIL } from '../constants/config';

export default function AdminPage({
  activeModelInfo,
  adminConfirmPass,
  adminNewPass,
  adminPassLoading,
  adminTab,
  apiBulkJson,
  apiBulkTarget,
  apiImportTab,
  apiSeedLoading,
  auditLogs,
  diseases,
  fetchAdminUsers,
  fetchAuditLogs,
  handleApiSeedMapZones,
  handleApiSeedPesticides,
  handleAvatarClick,
  handleBulkImportApi,
  handleChangeAdminPassword,
  handleDeleteUser,
  handleUpdateUserRole,
  handleUpdateUserStatus,
  lang,
  navigate,
  setAdminConfirmPass,
  setAdminNewPass,
  setAdminTab,
  setApiBulkJson,
  setApiBulkTarget,
  setApiImportTab,
  setAuthForm,
  setAuthModalOpen,
  setAuthTab,
  setInspectingUser,
  setShowAdminPass,
  showAdminPass,
  t,
  user,
  usersList,
}) {
        const isMaster = (user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL;
        if (!isMaster) {
          return (
            <div className="dark-card" style={{ padding: '60px 24px', textAlign: 'center', maxWidth: 620, margin: '40px auto' }}>
              <div style={{ fontSize: 56, marginBottom: 16 }}>🔒</div>
              <h2 style={{ fontSize: 26, fontWeight: 800, color: 'var(--neon)', marginBottom: 12 }}>
                {lang === 'en' ? 'Restricted Administration Area' : 'Khu Vực Quản Trị Giới Hạn'}
              </h2>
              <p style={{ color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: 24, fontSize: 14 }}>
                {lang === 'en' ? (
                  <>
                    Current account (<strong>{user.email}</strong>) is a standard member.<br />
                    Only the designated Master Administrator (<strong>{MASTER_ADMIN_EMAIL}</strong>) has access to the Admin Dashboard.
                  </>
                ) : (
                  <>
                    Tài khoản hiện tại (<strong>{user.email}</strong>) là người dùng tiêu chuẩn.<br />
                    Chỉ Quản trị viên duy nhất (<strong>{MASTER_ADMIN_EMAIL}</strong>) mới có quyền truy cập vào Bảng điều khiển quản trị.
                  </>
                )}
              </p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                <button className="btn-neon" onClick={() => navigate('overview')}>
                  {lang === 'en' ? 'Back to Overview' : 'Về Trang Tổng Quan'}
                </button>
                <button className="btn-dark" onClick={() => { setAuthTab('login'); setAuthForm({ name: '', email: MASTER_ADMIN_EMAIL, pass: '123456' }); setAuthModalOpen(true); }}>
                  {lang === 'en' ? 'Sign in as Admin' : 'Đăng nhập tài khoản Admin'}
                </button>
              </div>
            </div>
          );
        }

        return (
          <div className="dark-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
              <div>
                <div className="tag-eyebrow">SYSTEM DASHBOARD</div>
                <h2 style={{ fontSize: 28, fontWeight: 800 }}>{lang === 'en' ? 'Administration Dashboard' : 'Bảng điều khiển quản trị'}</h2>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  className={adminTab === 'overview' ? 'btn-neon' : 'btn-dark'}
                  onClick={() => setAdminTab('overview')}
                >
                  📊 {lang === 'en' ? 'Overview' : 'Tổng quan'}
                </button>
                <button
                  className={adminTab === 'admin_account' ? 'btn-neon' : 'btn-dark'}
                  onClick={() => { setAdminTab('admin_account'); fetchAuditLogs(); }}
                  style={adminTab === 'admin_account' ? {} : { borderColor: 'rgba(31, 214, 117, 0.5)', color: 'var(--neon)' }}
                >
                  👑 {lang === 'en' ? 'Admin Account' : 'Tài khoản Admin'}
                </button>
                <button
                  className={adminTab === 'users' ? 'btn-neon' : 'btn-dark'}
                  onClick={() => setAdminTab('users')}
                >
                  👥 {lang === 'en' ? 'Users' : 'Người dùng'}
                </button>
                <button
                  className={adminTab === 'data_hub' ? 'btn-neon' : 'btn-dark'}
                  onClick={() => setAdminTab('data_hub')}
                  style={adminTab === 'data_hub' ? {} : { borderColor: 'rgba(52, 211, 153, 0.45)', color: '#34d399' }}
                >
                  ⚡ {lang === 'en' ? 'Data Hub & REST API' : 'Đồng Bộ Dữ Liệu & REST API'}
                </button>
              </div>
            </div>

            {/* ── TAB 1: TỔNG QUAN HỆ THỐNG ── */}
            {adminTab === 'overview' && (
              <div>
                {/* Banner Quản trị viên trực */}
                <div style={{
                  background: 'linear-gradient(135deg, rgba(31, 214, 117, 0.12), rgba(16, 185, 129, 0.04))',
                  border: '1.5px solid rgba(31, 214, 117, 0.4)',
                  borderRadius: 16,
                  padding: '18px 20px',
                  marginBottom: 20,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 16
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{
                      width: 50,
                      height: 50,
                      borderRadius: 14,
                      background: 'rgba(31, 214, 117, 0.2)',
                      border: '1.5px solid var(--neon)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 22,
                      color: 'var(--neon)',
                      fontWeight: 900
                    }}>
                      👑
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--neon)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {lang === 'en' ? 'ACTIVE SYSTEM ADMINISTRATOR' : 'QUẢN TRỊ VIÊN ĐANG ĐIỀU HÀNH'}
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 900, color: 'var(--text-main)', marginTop: 2 }}>
                        KyleZera <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)' }}>({MASTER_ADMIN_EMAIL})</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        {lang === 'en'
                          ? '🟢 Superadmin Level 1 · Full authority over AgriTech security and operations'
                          : '🟢 Cấp độ Superadmin 1 · Toàn quyền bảo mật và điều phối hệ sinh thái AgriTech'}
                      </div>
                    </div>
                  </div>
                  <button
                    className="btn-neon"
                    style={{ padding: '8px 16px', fontSize: 13, fontWeight: 800 }}
                    onClick={() => { setAdminTab('admin_account'); fetchAuditLogs(); }}
                  >
                    {lang === 'en' ? 'Open Admin Account Settings →' : 'Mở quản lý Tài khoản Admin →'}
                  </button>
                </div>

                <div className="grid-3" style={{ gap: 14, marginBottom: 20 }}>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'PLANTDOC DISEASES' : 'CHỨNG BỆNH PLANTDOC'}</div>
                    <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{Object.keys(diseases).length}</div>
                    <div style={{ fontSize: 11, color: 'var(--neon)', marginTop: 4 }}>{lang === 'en' ? 'Ready in catalog' : 'Đã nạp sẵn sàng'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'USER ACCOUNTS' : 'TÀI KHOẢN NGƯỜI DÙNG'}</div>
                    <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{usersList.filter(u => !u.is_master_admin).length}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'Excluding Master Admin' : 'Chưa tính Master Admin'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'AI VISION ENGINE' : 'MÔ HÌNH NHẬN DIỆN AI'}</div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginTop: 6, color: 'var(--neon)' }}>{activeModelInfo.active_model}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'YOLO11 Core Engine' : 'Động cơ YOLO11 Core'}</div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 2: QUẢN LÝ TÀI KHOẢN ADMIN (KYLEZERA) ── */}
            {adminTab === 'admin_account' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {/* 1. Header Card Tài khoản Admin */}
                <div style={{
                  background: 'linear-gradient(135deg, rgba(31, 214, 117, 0.1), rgba(6, 78, 59, 0.15))',
                  border: '1.5px solid rgba(31, 214, 117, 0.45)',
                  borderRadius: 18,
                  padding: 24,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 18
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                    <div
                      style={{
                        width: 68,
                        height: 68,
                        borderRadius: 18,
                        background: 'radial-gradient(circle, rgba(31, 214, 117, 0.3) 0%, rgba(6, 78, 59, 0.8) 100%)',
                        border: '2px solid var(--neon)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 32,
                        fontWeight: 900,
                        color: 'var(--neon)',
                        boxShadow: '0 0 20px rgba(31, 214, 117, 0.3)',
                        overflow: 'hidden',
                        cursor: 'pointer',
                        position: 'relative'
                      }}
                      onClick={handleAvatarClick}
                      title={lang === 'en' ? "Click to change avatar image" : "Nhấn để thay đổi ảnh đại diện từ máy"}
                    >
                      {user.avatar ? (
                        <img src={user.avatar} alt="Admin Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : 'K'}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <h3 style={{ fontSize: 24, fontWeight: 900, margin: 0, color: 'var(--text-main)' }}>KyleZera</h3>
                        <span style={{
                          fontSize: 12,
                          background: 'rgba(31, 214, 117, 0.2)',
                          color: 'var(--neon)',
                          border: '1px solid var(--neon)',
                          padding: '3px 10px',
                          borderRadius: 999,
                          fontWeight: 800
                        }}>
                          👑 MASTER ADMIN
                        </span>
                        <span style={{
                          fontSize: 12,
                          background: 'rgba(16, 185, 129, 0.15)',
                          color: '#6ee7b7',
                          border: '1px solid rgba(16, 185, 129, 0.4)',
                          padding: '3px 10px',
                          borderRadius: 999
                        }}>
                          {lang === 'en' ? '🟢 Active (Full Root Authority)' : '🟢 Hoạt động (Toàn quyền tối cao)'}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                        <span>📧 Email: <strong style={{ color: 'var(--text-main)' }}>{MASTER_ADMIN_EMAIL}</strong></span>
                        <span>🔑 {lang === 'en' ? 'Admin ID:' : 'ID Quản trị:'} <code>adm-master-thanhdt</code></span>
                        <span>📅 {lang === 'en' ? 'Established:' : 'Ngày khởi tạo:'} <strong>2026-01-01</strong></span>
                      </div>
                    </div>
                  </div>

                  <div style={{
                    background: 'rgba(0, 0, 0, 0.35)',
                    border: '1px solid var(--border-dark)',
                    borderRadius: 12,
                    padding: '10px 16px',
                    textAlign: 'right'
                  }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{lang === 'en' ? 'HIGH-TIER PROTECTION' : 'CƠ CHẾ BẢO VỆ TỐI CAO'}</div>
                    <div style={{ fontSize: 13, color: 'var(--neon)', fontWeight: 800, marginTop: 2 }}>
                      {lang === 'en' ? '🛡️ Immune to Lock & Delete' : '🛡️ Miễn trừ khóa & Xóa'}
                    </div>
                  </div>
                </div>

                {/* 2. Thống kê đặc quyền & Hệ thống */}
                <div className="grid-4" style={{ gap: 14 }}>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'ROLE IN SYSTEM' : 'VAI TRÒ TRONG HỆ THỐNG'}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: 'var(--neon)' }}>{lang === 'en' ? 'Tier-1 Superadmin' : 'Superadmin Cấp 1'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'Solely assigned to thanhdt.243@gmail.com' : 'Duy nhất thanhdt.243@gmail.com'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'AI MODEL ORCHESTRATION' : 'ĐIỀU HÀNH MÔ HÌNH AI'}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: '#6ee7b7' }}>YOLO11 & Gemini AI</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'Analyzes 26 crop disease classes' : 'Phân tích 26 chứng bệnh cây'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'SMTP GMAIL GATEWAY' : 'HÒM THƯ SMTP GMAIL'}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: '#93c5fd' }}>{lang === 'en' ? 'Verified App Pass' : 'Đã xác thực App Pass'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'Automated welcome & advisory dispatch' : 'Tự động gửi email kích hoạt'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'DATABASE ENGINE' : 'CƠ SỞ DỮ LIỆU'}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: '#fbbf24' }}>{lang === 'en' ? '10 Clean Data Tables' : '10 Bảng dữ liệu sạch'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Profiles, Crops, Audits, etc.</div>
                  </div>
                </div>

                {/* 3. Đổi mật khẩu & Bảo mật tài khoản Admin */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-dark)',
                  borderRadius: 16,
                  padding: 20
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'gap 10' }}>
                    <div>
                      <h4 style={{ fontSize: 16, fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span>🔐</span>
                        <span>{lang === 'en' ? 'Change Administrator Password (KyleZera)' : 'Đổi Mật Khẩu Quản Trị Viên (KyleZera)'}</span>
                      </h4>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                        {lang === 'en'
                          ? 'Update secure sign-in credentials for Master Admin. Current default password is 123456.'
                          : 'Cập nhật mật khẩu đăng nhập an toàn cho tài khoản Quản trị viên tối cao. Mật khẩu mặc định hiện tại là 123456.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-dark"
                      style={{ fontSize: 12, padding: '6px 12px' }}
                      onClick={() => setShowAdminPass(!showAdminPass)}
                    >
                      {showAdminPass
                        ? (lang === 'en' ? '🙈 Hide Info' : '🙈 Ẩn thông tin')
                        : (lang === 'en' ? '👁️ View Password Info' : '👁️ Xem thông tin mật khẩu')}
                    </button>
                  </div>

                  {showAdminPass && (
                    <div style={{
                      background: 'rgba(31, 214, 117, 0.08)',
                      border: '1px solid rgba(31, 214, 117, 0.3)',
                      borderRadius: 10,
                      padding: '10px 14px',
                      fontSize: 12,
                      color: 'var(--text-light)',
                      marginBottom: 16
                    }}>
                      {lang === 'en' ? (
                        <>💡 <strong>Credentials:</strong> Sign in with email <strong>{MASTER_ADMIN_EMAIL}</strong> and your custom password, or use the <strong>Quick Admin Login</strong> shortcut.</>
                      ) : (
                        <>💡 <strong>Thông tin xác thực:</strong> Bạn có thể đăng nhập bằng email <strong>{MASTER_ADMIN_EMAIL}</strong> và mật khẩu do bạn đặt bên dưới, hoặc dùng nút tiện ích <strong>Đăng nhập nhanh KyleZera</strong> ở màn hình chờ.</>
                      )}
                    </div>
                  )}

                  <form onSubmit={handleChangeAdminPassword} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div style={{ flex: '1 1 200px' }}>
                      <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 5 }}>
                        {lang === 'en' ? 'New password (min 4 characters)' : 'Mật khẩu mới (tối thiểu 4 ký tự)'}
                      </label>
                      <input
                        className="input-field"
                        type="password"
                        placeholder={lang === 'en' ? "Enter new password..." : "Nhập mật khẩu mới..."}
                        value={adminNewPass}
                        onChange={(e) => setAdminNewPass(e.target.value)}
                        required
                      />
                    </div>
                    <div style={{ flex: '1 1 200px' }}>
                      <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 5 }}>
                        {lang === 'en' ? 'Confirm new password' : 'Xác nhận mật khẩu mới'}
                      </label>
                      <input
                        className="input-field"
                        type="password"
                        placeholder={lang === 'en' ? "Re-enter new password..." : "Nhập lại mật khẩu mới..."}
                        value={adminConfirmPass}
                        onChange={(e) => setAdminConfirmPass(e.target.value)}
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      className="btn-neon"
                      disabled={adminPassLoading}
                      style={{ padding: '10px 20px', fontSize: 13, fontWeight: 800, height: 42 }}
                    >
                      {adminPassLoading
                        ? (lang === 'en' ? 'SAVING...' : 'ĐANG LƯU...')
                        : (lang === 'en' ? '💾 UPDATE ADMIN PASSWORD' : '💾 CẬP NHẬT MẬT KHẨU ADMIN')}
                    </button>
                  </form>
                </div>

                {/* 4. Ma trận quyền hạn chi tiết của Admin */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-dark)',
                  borderRadius: 16,
                  padding: 20
                }}>
                  <h4 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 14px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>⚖️</span>
                    <span>{lang === 'en' ? 'Role-Based Access Control Matrix (RBAC)' : 'Ma Trận Đặc Quyền Quản Trị Hệ Thống (RBAC)'}</span>
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
                    <div style={{ background: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 10, border: '1px solid var(--border-dark)' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                        {lang === 'en' ? '👥 User & Expert Management' : '👥 Quản lý Người dùng & Chuyên gia'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        {lang === 'en' ? 'Full authority to approve, grant Expert privileges, lock violating accounts, or remove users.' : 'Toàn quyền phê duyệt, chuyển đổi quyền Expert, khóa tài khoản vi phạm hoặc xóa người dùng.'}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 10, border: '1px solid var(--border-dark)' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                        {lang === 'en' ? '🧠 AI Model Orchestration' : '🧠 Điều hành Mô hình Trí tuệ Nhân tạo'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        {lang === 'en' ? 'Scan and reload weights (best.pt / yolo11n.pt) and inspect YOLO11 Vision Engine status.' : 'Quét và nạp lại trọng số best.pt / yolo11n.pt và kiểm tra trạng thái YOLO11 Vision Engine.'}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 10, border: '1px solid var(--border-dark)' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                        {lang === 'en' ? '📧 Mailbox & SMTP Alerts' : '📧 Cấu hình Hòm thư & Cảnh báo SMTP'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        {lang === 'en' ? 'Automatically dispatch activation emails, treatment protocols, and outbreak alerts to farmers.' : 'Tự động dispatch email kích hoạt, phác đồ điều trị và cảnh báo dịch bệnh đến mọi bà con nông dân.'}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 10, border: '1px solid var(--border-dark)' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                        {lang === 'en' ? '🛡️ High Security & Audit Logs' : '🛡️ Bảo vệ Cấp cao & Nhật ký Kiểm toán'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        {lang === 'en' ? 'Immune sole master account; tamper-resistant tracking of all system operations for compliance.' : 'Tài khoản duy nhất bất khả xâm phạm; ghi vết chi tiết mọi hành động để đối soát hệ thống.'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5. Nhật ký thao tác quản trị gần đây (Audit Logs) */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-dark)',
                  borderRadius: 16,
                  padding: 20
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <h4 style={{ fontSize: 16, fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span>📜</span>
                      <span>{lang === 'en' ? 'Operational Audit Logs' : 'Nhật Ký Kiểm Toán Thao Tác (Audit Logs)'}</span>
                    </h4>
                    <button className="btn-dark" style={{ fontSize: 11, padding: '5px 10px' }} onClick={fetchAuditLogs}>
                      {lang === 'en' ? '🔄 Refresh Logs' : '🔄 Làm mới log'}
                    </button>
                  </div>
                  {auditLogs.length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0' }}>
                      {lang === 'en' ? 'No audit logs recorded yet.' : 'Chưa ghi nhận thao tác kiểm toán nào.'}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
                      {auditLogs.slice(0, 10).map((log, idx) => (
                        <div key={log.id || idx} style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 12px',
                          borderRadius: 8,
                          background: 'rgba(0,0,0,0.3)',
                          border: '1px solid var(--border-dark)',
                          fontSize: 12
                        }}>
                          <div>
                            <strong style={{ color: 'var(--neon)' }}>{log.admin_name || 'Admin'}</strong>: {log.action}
                            {log.details && (
                              <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>
                                ({typeof log.details === 'object' ? JSON.stringify(log.details) : log.details})
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0, marginLeft: 12 }}>
                            {log.created_at ? new Date(log.created_at).toLocaleTimeString() : (lang === 'en' ? 'Just now' : 'Vừa xong')}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── TAB 3: DANH SÁCH TÀI KHOẢN NGƯỜI DÙNG & PHÂN QUYỀN (CHỈ DÀNH CHO USER) ── */}
            {adminTab === 'users' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-main)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {lang === 'en' ? `👥 User & Expert Accounts (${usersList.filter(u => !u.is_master_admin).length})` : `👥 Danh sách Tài khoản Người dùng & Chuyên gia (${usersList.filter(u => !u.is_master_admin).length})`}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      {lang === 'en' ? 'Manage roles (User / Expert), lock or remove accounts registered in the system.' : 'Quản lý, phân quyền (User / Expert), khóa hoặc xóa các tài khoản người dùng đăng ký vào hệ thống.'}
                    </div>
                  </div>
                  <button
                    className="btn-dark"
                    style={{ fontSize: 12, padding: '6px 12px' }}
                    onClick={fetchAdminUsers}
                  >
                    {lang === 'en' ? '🔄 Refresh list' : '🔄 Làm mới danh sách'}
                  </button>
                </div>

                {usersList.filter(u => !u.is_master_admin).length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.02)', borderRadius: 14, border: '1px dashed var(--border-dark)' }}>
                    <div style={{ fontSize: 36, marginBottom: 8 }}>👥</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)' }}>
                      {lang === 'en' ? 'No registered user accounts yet' : 'Chưa có tài khoản người dùng nào đăng ký mới'}
                    </div>
                    <div style={{ fontSize: 12, marginTop: 6, maxWidth: 460, margin: '6px auto 0', lineHeight: 1.5 }}>
                      {lang === 'en' ? 'When users register, their accounts will appear here for role assignment and monitoring.' : 'Hệ thống đã dọn sạch các tài khoản mẫu cũ. Khi bà con nông dân hoặc khách hàng tạo tài khoản mới từ trang Đăng Ký, danh sách tài khoản User sẽ xuất hiện tại đây để bạn phân quyền và quản lý.'}
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {usersList.filter(u => !u.is_master_admin).map(u => (
                      <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)' }}>
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span>{u.name}</span>
                            <span style={{
                              fontSize: 11,
                              background: u.role === 'Expert' ? 'rgba(59, 130, 246, 0.15)' : 'rgba(255,255,255,0.08)',
                              color: u.role === 'Expert' ? '#93c5fd' : 'var(--text-muted)',
                              border: `1px solid ${u.role === 'Expert' ? 'rgba(59, 130, 246, 0.4)' : 'var(--border-dark)'}`,
                              padding: '2px 8px',
                              borderRadius: 999,
                              fontWeight: 600
                            }}>
                              {u.role === 'Expert' ? (lang === 'en' ? '🌿 Expert' : '🌿 Chuyên gia nông nghiệp') : (lang === 'en' ? '👤 User' : '👤 Người dùng')}
                            </span>
                            {u.status === 'Đã khóa' && (
                              <span style={{ fontSize: 10, background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '2px 6px', borderRadius: 4 }}>
                                {lang === 'en' ? '🔒 Locked' : '🔒 Đã khóa'}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{u.email}</div>
                        </div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <button
                            className="btn-dark"
                            style={{ padding: '6px 12px', fontSize: 11, borderColor: 'rgba(31, 214, 117, 0.45)', color: 'var(--neon)', display: 'flex', alignItems: 'center', gap: 4 }}
                            onClick={() => {
                              setInspectingUser(u);
                              navigate('user');
                            }}
                            title={lang === 'en' ? 'Open and view this user workspace' : 'Mở xem Workspace cá nhân của người dùng này'}
                          >
                            {t.viewWorkspaceBtn || (lang === 'en' ? '👁️ View Workspace' : '👁️ Xem Workspace')}
                          </button>
                          <select
                            className="input-field"
                            style={{ width: 100, padding: 6, fontSize: 12 }}
                            value={u.role === 'Admin' ? 'User' : u.role}
                            onChange={(e) => handleUpdateUserRole(u, e.target.value)}
                          >
                            <option value="User">User</option>
                            <option value="Expert">Expert</option>
                          </select>
                          <button
                            className="btn-dark"
                            style={{ padding: '6px 12px', fontSize: 11 }}
                            onClick={() => handleUpdateUserStatus(u)}
                          >
                            {u.status === 'Đã khóa' ? (lang === 'en' ? 'Unlock' : 'Mở khóa') : (lang === 'en' ? 'Lock' : 'Khóa')}
                          </button>
                          <button
                            className="btn-dark"
                            style={{ padding: '6px 12px', fontSize: 11, color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.4)' }}
                            onClick={() => handleDeleteUser(u)}
                            title={lang === 'en' ? 'Delete this user' : 'Xóa tài khoản này'}
                          >
                            {lang === 'en' ? '🗑️ Delete' : '🗑️ Xóa'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 4: ĐỒNG BỘ DỮ LIỆU & REST API DATA HUB ── */}
            {adminTab === 'data_hub' && (
              <div>
                <div style={{
                  background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(6, 78, 59, 0.06))',
                  border: '1.5px solid rgba(52, 211, 153, 0.35)',
                  borderRadius: 16,
                  padding: '20px 24px',
                  marginBottom: 20
                }}>
                  <div className="tag-eyebrow" style={{ color: 'var(--neon)', marginBottom: 4 }}>
                    RESTFUL API DATA HUB & SYNC
                  </div>
                  <h3 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-main)', marginBottom: 6 }}>
                    {lang === 'en' ? 'Pesticides & Digital Pest Map Management' : 'Quản trị Dữ liệu Thuốc BVTV & Bản Đồ Số'}
                  </h3>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 680, lineHeight: 1.5 }}>
                    {lang === 'en'
                      ? 'Seed official national agricultural formulations directly from the backend or send external JSON payloads to REST API endpoints.'
                      : 'Nạp dữ liệu chuẩn trực tiếp từ Cục Bảo vệ Thực vật hoặc gửi payload JSON từ các nguồn bên ngoài vào hệ thống qua RESTful API.'}
                  </p>
                </div>

                {/* Subtabs inside Data Hub */}
                <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 12, marginBottom: 20 }}>
                  <button
                    className={apiImportTab === 'seed' ? 'btn-neon' : 'btn-dark'}
                    style={{ padding: '7px 16px', fontSize: 12 }}
                    onClick={() => setApiImportTab('seed')}
                  >
                    ⚡ {lang === 'en' ? '1-Click API Seed' : 'Nạp Nhanh (1-Click API)'}
                  </button>
                  <button
                    className={apiImportTab === 'bulk' ? 'btn-neon' : 'btn-dark'}
                    style={{ padding: '7px 16px', fontSize: 12 }}
                    onClick={() => setApiImportTab('bulk')}
                  >
                    📤 {lang === 'en' ? 'Bulk JSON Import' : 'Import JSON Hàng Loạt'}
                  </button>
                  <button
                    className={apiImportTab === 'docs' ? 'btn-neon' : 'btn-dark'}
                    style={{ padding: '7px 16px', fontSize: 12 }}
                    onClick={() => setApiImportTab('docs')}
                  >
                    💻 {lang === 'en' ? 'API Documentation' : 'Hướng Dẫn Gọi API'}
                  </button>
                </div>

                {/* Subtab 1: Seed */}
                {apiImportTab === 'seed' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
                    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 20 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-main)' }}>
                          🧪 {lang === 'en' ? 'Pesticides Catalog (39+ Formulations)' : 'Danh Mục Thuốc BVTV (39+ Chế Phẩm)'}
                        </div>
                        <span className="pill-badge" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>POST /api/pesticides/seed</span>
                      </div>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.5 }}>
                        Nạp đầy đủ 39 chế phẩm thương mại chính thức được phép lưu hành tại Việt Nam (Syngenta, Bayer, Corteva, Lộc Trời, Tân Thành, Vipesco,...), bao gồm 5 nhóm: Trừ nấm, Trừ sâu & rầy, Trừ cỏ, Trừ ốc bươu vàng, Trừ vi khuẩn kèm thời gian cách ly PHI và liều lượng pha.
                      </p>
                      <button className="btn-neon" onClick={handleApiSeedPesticides} disabled={apiSeedLoading} style={{ width: '100%', padding: '10px 14px' }}>
                        {apiSeedLoading ? 'Đang nạp qua API...' : '⚡ Nạp 39 Thuốc BVTV Chính Thức (Seed API)'}
                      </button>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 20 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-main)' }}>
                          🗺️ {lang === 'en' ? 'Digital Pest Map (21 Stations)' : 'Bản Đồ Dịch Hại Nông Nghiệp (21 Điểm)'}
                        </div>
                        <span className="pill-badge" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>POST /api/map/zones/seed</span>
                      </div>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.5 }}>
                        Nạp tọa độ GPS thực tế (vĩ độ, kinh độ), dịch hại và diện tích nhiễm bệnh tại 21 tỉnh trọng điểm (ĐBSCL: 7 tỉnh, Tây Nguyên: 4 tỉnh, Đông Nam Bộ: 2 tỉnh, Duyên hải Nam Trung Bộ: 2 tỉnh, Bắc Trung Bộ: 2 tỉnh, ĐB Bắc Bộ: 2 tỉnh, Trung du & Miền núi phía Bắc: 2 tỉnh).
                      </p>
                      <button className="btn-neon" onClick={handleApiSeedMapZones} disabled={apiSeedLoading} style={{ width: '100%', padding: '10px 14px' }}>
                        {apiSeedLoading ? 'Đang nạp qua API...' : '⚡ Nạp 21 Vùng Dịch Hại Bản Đồ Số (Seed API)'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Subtab 2: Bulk */}
                {apiImportTab === 'bulk' && (
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          className={apiBulkTarget === 'pesticide' ? 'btn-neon' : 'btn-dark'}
                          style={{ padding: '6px 14px', fontSize: 12 }}
                          onClick={() => setApiBulkTarget('pesticide')}
                        >
                          🧪 {lang === 'en' ? 'Pesticides Target' : 'Import Thuốc BVTV'}
                        </button>
                        <button
                          className={apiBulkTarget === 'map' ? 'btn-neon' : 'btn-dark'}
                          style={{ padding: '6px 14px', fontSize: 12 }}
                          onClick={() => setApiBulkTarget('map')}
                        >
                          🗺️ {lang === 'en' ? 'Map Zones Target' : 'Import Bản Đồ Vùng Dịch'}
                        </button>
                      </div>

                      <button
                        className="btn-dark"
                        style={{ fontSize: 11, padding: '6px 12px', borderColor: 'rgba(255,255,255,0.2)' }}
                        onClick={() => {
                          if (apiBulkTarget === 'pesticide') {
                            setApiBulkJson(JSON.stringify([
                              {
                                name: "Tilt Super 300EC",
                                active_ingredient: "Propiconazole 150g/l + Difenoconazole 150g/l",
                                target_crops: "Lúa, Ngô, Đậu phộng",
                                target_diseases: "Lem lép hạt, vàng lá, đốm vằn",
                                category: "THUỐC TRỪ NẤM",
                                isolation_days: "14 ngày",
                                description: "Thuốc trừ nấm phổ rộng lưu dẫn mạnh mẽ bảo vệ hạt lúa sáng đẹp."
                              },
                              {
                                name: "Antracol 70WP",
                                active_ingredient: "Propineb 700g/kg + Kẽm (Zn) tinh khiết",
                                target_crops: "Lúa, Cà chua, Ớt, Xoài",
                                target_diseases: "Thán thư, đốm lá, sương mai",
                                category: "THUỐC TRỪ NẤM",
                                isolation_days: "7 ngày",
                                description: "Cung cấp áo giáp kẽm giúp cứng cây, đứng lá, chống chịu nấm bệnh xâm nhiễm."
                              }
                            ], null, 2));
                          } else {
                            setApiBulkJson(JSON.stringify([
                              {
                                province: "Đồng Tháp",
                                region: "Đồng bằng sông Cửu Long",
                                crop: "Lúa",
                                disease: "Đạo ôn lá (Pyricularia oryzae)",
                                severity: "Cao",
                                area_hectares: 1250,
                                lat: 10.4578,
                                lng: 105.6324,
                                alert_message: "Áp lực bào tử đạo ôn tăng mạnh sau mưa kéo dài",
                                recommended_pesticide: "Beam 75WP + Filia 525SE"
                              }
                            ], null, 2));
                          }
                        }}
                      >
                        📋 Dán Dữ Liệu Mẫu ({apiBulkTarget === 'pesticide' ? 'Thuốc' : 'Bản đồ'})
                      </button>
                    </div>

                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                      Endpoint tiếp nhận: <code>{apiBulkTarget === 'pesticide' ? 'POST /api/pesticides/bulk-import' : 'POST /api/map/zones/bulk-import'}</code>
                    </div>

                    <textarea
                      className="input-field"
                      style={{ width: '100%', minHeight: 180, fontFamily: 'monospace', fontSize: 12, padding: 12, background: 'rgba(0,0,0,0.4)', borderRadius: 10, marginBottom: 14 }}
                      placeholder="Dán mảng JSON dữ liệu vào đây..."
                      value={apiBulkJson}
                      onChange={e => setApiBulkJson(e.target.value)}
                    />

                    <button
                      className="btn-neon"
                      style={{ width: '100%', padding: '10px 14px' }}
                      onClick={handleBulkImportApi}
                      disabled={apiSeedLoading || !apiBulkJson.trim()}
                    >
                      {apiSeedLoading ? 'Đang gửi payload tới Backend...' : `🚀 Gửi Payload Import ${apiBulkTarget === 'pesticide' ? 'Thuốc BVTV' : 'Bản Đồ Số'} qua API`}
                    </button>
                  </div>
                )}

                {/* Subtab 3: Docs */}
                {apiImportTab === 'docs' && (
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 20 }}>
                    <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 10 }}>
                      💻 Hướng Dẫn Gọi REST API từ Terminal (cURL)
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
                      Các endpoint này mở cho phép trạm bảo vệ thực vật, hệ thống IoT nông nghiệp hoặc nhà nghiên cứu đồng bộ dữ liệu tự động.
                    </div>

                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                      1. Bulk Import Thuốc BVTV (POST /api/pesticides/bulk-import):
                    </div>
                    <pre className="api-code-block" style={{ marginBottom: 16 }}>{`curl -X POST http://127.0.0.1:8000/api/pesticides/bulk-import \\
  -H "Content-Type: application/json" \\
  -d '[
    {
      "name": "Beam 75WP",
      "active_ingredient": "Tricyclazole 750g/kg",
      "target_crops": "Lúa",
      "target_diseases": "Đạo ôn lá, đạo ôn cổ bông",
      "category": "THUỐC TRỪ NẤM",
      "isolation_days": "14 ngày",
      "description": "Thuốc đặc trị đạo ôn hàng đầu thế giới."
    }
  ]'`}</pre>

                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                      2. Bulk Import Bản Đồ Vùng Dịch (POST /api/map/zones/bulk-import):
                    </div>
                    <pre className="api-code-block">{`curl -X POST http://127.0.0.1:8000/api/map/zones/bulk-import \\
  -H "Content-Type: application/json" \\
  -d '[
    {
      "province": "An Giang",
      "region": "Đồng bằng sông Cửu Long",
      "crop": "Lúa",
      "disease": "Rầy nâu (Nilaparvata lugens)",
      "severity": "Cảnh báo",
      "area_hectares": 850,
      "lat": 10.3833,
      "lng": 105.4167,
      "alert_message": "Rầy nâu di trú tuổi 2-3 mật độ cao",
      "recommended_pesticide": "Actara 25WG + Chess 50WG"
    }
  ]'`}</pre>
                  </div>
                )}
              </div>
            )}
          </div>
        );
}
