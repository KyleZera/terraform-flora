import React, { useState, useEffect } from 'react';
import { API_BASE_URL, MASTER_ADMIN_EMAIL } from '../constants/config';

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
  const [userOrders, setUserOrders] = useState([]);
  const [cancellingId, setCancellingId] = useState(null);
  const [orderNotice, setOrderNotice] = useState(null);
  const targetOrderEmail = inspectingUser?.email || user?.email || '';
  const targetOrderId = inspectingUser?.id || user?.id || '';

  const escapeHtml = (str = '') =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const handleCancelOrder = async (ord) => {
    if (!ord?.id || ord.status !== 'pending') return;
    const confirmed = window.confirm(
      lang === 'en'
        ? `Cancel order ${ord.order_code}? Stock will be restored automatically.`
        : `Bạn chắc chắn muốn hủy đơn hàng ${ord.order_code}? Tồn kho sẽ được hoàn lại tự động.`
    );
    if (!confirmed) return;

    setCancellingId(ord.id);
    setOrderNotice(null);
    try {
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/shop/orders/${ord.id}/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOrderNotice({ type: 'error', text: data.detail || (lang === 'en' ? 'Failed to cancel order.' : 'Không thể hủy đơn hàng.') });
        return;
      }
      setUserOrders((prev) => prev.map((o) => (o.id === ord.id ? { ...o, status: 'cancelled' } : o)));
      setOrderNotice({
        type: 'success',
        text: lang === 'en'
          ? `Order ${ord.order_code} has been cancelled and stock restored.`
          : `Đã hủy đơn ${ord.order_code} và hoàn lại tồn kho thành công.`,
      });
    } catch {
      setOrderNotice({ type: 'error', text: lang === 'en' ? 'Cannot connect to server.' : 'Không thể kết nối máy chủ.' });
    } finally {
      setCancellingId(null);
    }
  };

  const handlePrintInvoice = (ord) => {
    const statusLabel = ord.status === 'pending' ? 'Chờ xác nhận'
      : ord.status === 'processing' ? 'Đang chuẩn bị'
      : ord.status === 'shipping' ? 'Đang giao hàng'
      : ord.status === 'completed' ? 'Hoàn thành'
      : 'Đã hủy';
    const items = Array.isArray(ord.items) ? ord.items : [];
    const printWin = window.open('', '_blank', 'width=820,height=920');
    if (!printWin) return;

    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hóa đơn ${escapeHtml(ord.order_code)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; padding: 32px 38px; max-width: 780px; margin: 0 auto; line-height: 1.5; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #16a34a; padding-bottom: 12px; margin-bottom: 18px; }
    .brand { font-size: 13px; font-weight: 800; color: #15803d; letter-spacing: 0.5px; }
    h1 { margin: 4px 0 0; font-size: 22px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; font-size: 13px; background: #f8fafc; padding: 14px; border-radius: 10px; border: 1px solid #e2e8f0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 9px 8px; text-align: left; }
    th { background: #f1f5f9; font-size: 12px; text-transform: uppercase; color: #475569; }
    .num { text-align: right; }
    .totals { max-width: 300px; margin-left: auto; font-size: 13.5px; }
    .totals div { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .grand { font-size: 16px; font-weight: 900; color: #15803d; border-top: 1px solid #cbd5e1; padding-top: 8px; }
    .foot { margin-top: 28px; padding-top: 10px; border-top: 1px dashed #cbd5e1; font-size: 11.5px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <div class="brand">AGRITECH OS — CỬA HÀNG VẬT TƯ NÔNG NGHIỆP</div>
      <h1>HÓA ĐƠN ĐẶT HÀNG</h1>
    </div>
    <div style="text-align:right;font-size:12.5px;color:#475569;">
      <div>Mã đơn: <strong>${escapeHtml(ord.order_code)}</strong></div>
      <div>Ngày đặt: ${ord.created_at ? new Date(ord.created_at).toLocaleString('vi-VN') : ''}</div>
      <div>Trạng thái: <strong>${escapeHtml(statusLabel)}</strong></div>
    </div>
  </div>
  <div class="grid">
    <div>
      <div><strong>Khách hàng:</strong> ${escapeHtml(ord.customer_name || '')}</div>
      <div><strong>Số điện thoại:</strong> ${escapeHtml(ord.customer_phone || '')}</div>
      <div><strong>Email:</strong> ${escapeHtml(ord.user_email || '')}</div>
    </div>
    <div>
      <div><strong>Địa chỉ giao hàng:</strong> ${escapeHtml(ord.shipping_address || '')}</div>
      <div><strong>Phương thức:</strong> ${escapeHtml(ord.payment_method || 'COD')}</div>
      ${ord.note ? `<div><strong>Ghi chú:</strong> ${escapeHtml(ord.note)}</div>` : ''}
    </div>
  </div>
  <table>
    <thead>
      <tr><th>STT</th><th>Sản phẩm</th><th class="num">Đơn giá</th><th class="num">SL</th><th class="num">Thành tiền</th></tr>
    </thead>
    <tbody>
      ${items.map((it, idx) => `<tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(it.name || '')}</td>
        <td class="num">${Number(it.price || 0).toLocaleString('vi-VN')}đ</td>
        <td class="num">${it.quantity || 1}</td>
        <td class="num"><strong>${Number(it.line_total || (Number(it.price || 0) * (it.quantity || 1))).toLocaleString('vi-VN')}đ</strong></td>
      </tr>`).join('')}
    </tbody>
  </table>
  <div class="totals">
    <div><span>Tạm tính:</span><span>${Number(ord.subtotal || ord.total_amount || 0).toLocaleString('vi-VN')}đ</span></div>
    <div><span>Phí vận chuyển:</span><span>${Number(ord.shipping_fee || 0) === 0 ? 'Miễn phí' : `${Number(ord.shipping_fee).toLocaleString('vi-VN')}đ`}</span></div>
    <div class="grand"><span>Tổng thanh toán:</span><span>${Number(ord.total_amount || 0).toLocaleString('vi-VN')}đ</span></div>
  </div>
  <div class="foot">Cảm ơn quý bà con đã tin tưởng sử dụng vật tư chuẩn Cục BVTV từ AgriTech OS!</div>
</body>
</html>`;
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => printWin.print(), 250);
  };

  useEffect(() => {
    if (!user?.loggedIn || (!targetOrderEmail && !targetOrderId)) return undefined;
    const loadUserOrders = () => {
      const params = new URLSearchParams();
      if (targetOrderId) params.set('user_id', targetOrderId);
      if (targetOrderEmail) params.set('user_email', targetOrderEmail);
      const token = localStorage.getItem('agritech_access_token') || '';
      fetch(`${API_BASE_URL}/api/shop/orders?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.orders)) setUserOrders(data.orders);
        })
        .catch(() => { });
    };
    loadUserOrders();
    window.addEventListener('agritech:shop-ws', loadUserOrders);
    return () => window.removeEventListener('agritech:shop-ws', loadUserOrders);
  }, [user?.loggedIn, targetOrderId, targetOrderEmail]);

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
                  👤 {u.name} ({u.email}) — {(u.role || '').toLowerCase() === 'expert' ? 'Expert' : 'User'}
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
                {activeTargetUser.email} · {lang === 'en' ? 'Role' : 'Vai trò'}: {(activeTargetUser.role || '').toLowerCase() === 'expert' ? (t.roleExpert || (lang === 'en' ? '🌿 Agricultural Expert' : '🌿 Chuyên gia Nông nghiệp')) : (t.roleUser || (lang === 'en' ? '👤 Farmer / User' : '👤 Người dùng (Nông dân)'))} · {lang === 'en' ? 'Status' : 'Trạng thái'}: {activeTargetUser.status === 'Đã khóa' ? (lang === 'en' ? 'Locked' : 'Đã khóa') : (lang === 'en' ? 'Active' : 'Hoạt động')}
              </div>
              <div style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{
                  fontSize: 11,
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: (activeTargetUser.role || '').toLowerCase() === 'expert' ? 'rgba(59, 130, 246, 0.25)' : 'rgba(31, 214, 117, 0.15)',
                  color: (activeTargetUser.role || '').toLowerCase() === 'expert' ? '#93c5fd' : 'var(--neon)',
                  border: `1px solid ${(activeTargetUser.role || '').toLowerCase() === 'expert' ? 'rgba(59, 130, 246, 0.45)' : 'rgba(31, 214, 117, 0.4)'}`,
                  fontWeight: 800
                }}>
                  {(activeTargetUser.role || '').toLowerCase() === 'expert'
                    ? (lang === 'en' ? '⚡ EXPERT PRO TIER (UNLIMITED SCANS)' : '⚡ GÓI CHUYÊN GIA EXPERT PRO (QUÉT VÔ HẠN)')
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
                onClick={() => handleUpdateUserRole(activeTargetUser, (activeTargetUser.role || '').toLowerCase() === 'expert' ? 'User' : 'Expert')}
              >
                {(activeTargetUser.role || '').toLowerCase() === 'expert' ? (t.downgradeUser || (lang === 'en' ? 'Demote to User' : 'Hạ xuống User')) : (t.upgradeExpert || (lang === 'en' ? '⚡ Promote to Expert' : '⚡ Nâng cấp thành Expert'))}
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

      {/* Thống kê hoạt động thật của Người dùng */}
      {(() => {
        const allDiags = Array.isArray(diagnosisHistory) ? diagnosisHistory : [];
        const targetDiags = isMaster && activeTargetUser?.id
          ? allDiags.filter(d => String(d.user_id || '') === String(activeTargetUser.id))
          : allDiags;
        const scanTotal = targetDiags.length || (scanResult && !isMaster ? 1 : 0);
        const userChatTurns = Array.isArray(chatMessages)
          ? chatMessages.filter(m => m.role === 'user').length
          : 0;
        const activeRegimensCount = targetDiags.filter(d => {
          const name = String(d.disease || d.disease_vi || d.disease_en || '').toLowerCase();
          return name && !name.includes('healthy') && !name.includes('khỏe');
        }).length;

        return (
          <>
            <div className="grid-3" style={{ gap: 14, marginBottom: 20 }}>
              <div className="cream-card">
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-dark-muted)' }}>{isMaster ? (t.scanCount || (lang === 'en' ? "USER DIAGNOSTIC SCANS" : "LƯỢT QUÉT CHẨN ĐOÁN CỦA USER")) : (t.scanCountSelf || (lang === 'en' ? "DIAGNOSTIC SCANS" : "LƯỢT QUÉT CHẨN ĐOÁN"))}</div>
                <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>
                  {scanTotal}
                </div>
              </div>
              <div className="cream-card">
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-dark-muted)' }}>{t.consultCount || (lang === 'en' ? "AI CONSULTATIONS" : "PHIÊN CỐ VẤN AI")}</div>
                <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>
                  {userChatTurns}
                </div>
              </div>
              <div className="cream-card">
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-dark-muted)' }}>{t.postsCount || (lang === 'en' ? "ACTIVE REGIMENS" : "PHÁC ĐỒ ÁP DỤNG")}</div>
                <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>
                  {activeRegimensCount}
                </div>
              </div>
            </div>

            {/* Lịch sử chẩn đoán bệnh cây thật của người dùng */}
            <div className="cream-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div className="tag-eyebrow" style={{ margin: 0 }}>
                  {t.treatmentHistoryTitle || (lang === 'en' ? "AI RICE DIAGNOSIS LOG FOR" : "NHẬT KÝ CHẨN ĐOÁN BỆNH LÚA CỦA")} {targetDisplayName.toUpperCase()}
                </div>
                {!isMaster && (
                  <button
                    className="btn-neon"
                    style={{ fontSize: 11.5, padding: '6px 12px', fontWeight: 800 }}
                    onClick={() => navigate('scanner')}
                  >
                    🔬 {lang === 'en' ? 'New AI Scan' : 'Quét lá cây mới'}
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
                {targetDiags.length === 0 ? (
                  <div style={{ padding: '22px 16px', textAlign: 'center', borderRadius: 12, background: '#fcfcf9', border: '1px dashed var(--border-light)', color: 'var(--text-dark-muted)', fontSize: 13 }}>
                    <div style={{ fontSize: 24, marginBottom: 6 }}>🌾</div>
                    <div style={{ fontWeight: 700, color: 'var(--text-dark)', marginBottom: 4 }}>
                      {lang === 'en' ? 'No diagnosis records yet' : 'Chưa có lịch sử chẩn đoán nào'}
                    </div>
                    <div>
                      {lang === 'en'
                        ? 'Upload a rice leaf photo in AI Scanner to record your first diagnostic log.'
                        : 'Hãy tải ảnh lá cây trồng tại phân hệ Chẩn đoán AI để lưu ca bệnh đầu tiên vào nhật ký.'}
                    </div>
                  </div>
                ) : (
                  targetDiags.slice(0, 8).map((item, idx) => {
                    const diseaseLabel = lang === 'en'
                      ? (item.disease_en || item.disease || 'Rice Disease')
                      : (item.disease_vi || item.disease || 'Bệnh lá cây trồng');
                    const confVal = typeof item.confidence === 'number'
                      ? (item.confidence <= 1 ? (item.confidence * 100).toFixed(1) : item.confidence.toFixed(1))
                      : item.confidence;
                    const sev = item.severity || (lang === 'en' ? 'Observed' : 'Đang theo dõi');
                    const isHealthy = /healthy|khỏe/i.test(String(diseaseLabel));
                    const timeStr = item.created_at ? new Date(item.created_at).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN') : '';
                    return (
                      <div key={item.id || idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 12, borderRadius: 10, background: '#fcfcf9', border: '1px solid var(--border-light)' }}>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: 13 }}>
                            {isHealthy ? '🌿' : '🩺'} {diseaseLabel}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-dark-muted)', marginTop: 2 }}>
                            {lang === 'en' ? 'Model: YOLO11n' : 'Mô hình: YOLO11n'}
                            {confVal ? ` · ${lang === 'en' ? 'Confidence' : 'Độ tin cậy'}: ${confVal}%` : ''}
                            {item.lesion_percentage > 0 ? ` · ${lang === 'en' ? 'Lesion' : 'Tổn thương'}: ${item.lesion_percentage}%` : ''}
                            {timeStr ? ` · ${timeStr}` : ''}
                          </div>
                        </div>
                        <span className={`pill-badge ${isHealthy ? '' : 'warn'}`} style={{ fontSize: 11 }}>
                          {sev}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Đơn hàng vật tư gần đây của người dùng */}
            <div className="cream-card" style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div className="tag-eyebrow" style={{ margin: 0 }}>
                  🛒 {lang === 'en' ? `RECENT ORDERS (${userOrders.length})` : `ĐƠN HÀNG VẬT TƯ GẦN ĐÂY (${userOrders.length})`}
                </div>
                <button
                  className="btn-neon"
                  style={{ fontSize: 11.5, padding: '6px 12px', fontWeight: 800 }}
                  onClick={() => navigate('store')}
                >
                  🛒 {lang === 'en' ? 'Open Store' : 'Mở Cửa Hàng'}
                </button>
              </div>
              {orderNotice && (
                <div
                  style={{
                    marginTop: 10,
                    padding: '9px 12px',
                    borderRadius: 10,
                    fontSize: 12.5,
                    fontWeight: 600,
                    background: orderNotice.type === 'error' ? '#fef2f2' : '#ecfdf5',
                    color: orderNotice.type === 'error' ? '#b91c1c' : '#047857',
                    border: `1px solid ${orderNotice.type === 'error' ? '#fecaca' : '#a7f3d0'}`,
                  }}
                >
                  {orderNotice.text}
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
                {userOrders.length === 0 ? (
                  <div style={{ padding: '18px 14px', textAlign: 'center', borderRadius: 10, background: '#fcfcf9', border: '1px dashed var(--border-light)', color: 'var(--text-dark-muted)', fontSize: 12.5 }}>
                    {lang === 'en' ? 'No orders placed yet. Visit Agri Store to order rice supplies.' : 'Chưa có đơn hàng nào. Vào Cửa Hàng Vật Tư để đặt mua vật tư cho lúa.'}
                  </div>
                ) : (
                  userOrders.slice(0, 8).map((ord) => (
                    <div key={ord.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 12, borderRadius: 10, background: '#fcfcf9', border: '1px solid var(--border-light)' }}>
                      <div style={{ minWidth: 200 }}>
                        <div style={{ fontWeight: 800, fontSize: 13 }}>
                          📦 {ord.order_code} · {(ord.items || []).length} {lang === 'en' ? 'item(s)' : 'sản phẩm'}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-dark-muted)', marginTop: 2 }}>
                          <strong style={{ color: '#047857' }}>{Number(ord.total_amount || 0).toLocaleString('vi-VN')}đ</strong> · {ord.payment_method || 'COD'}
                          {ord.customer_phone ? ` · ${ord.customer_phone}` : ''}
                        </div>
                        {ord.shipping_address && (
                          <div style={{ fontSize: 11, color: 'var(--text-dark-muted)', marginTop: 2 }}>
                            📍 {ord.shipping_address}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span
                          className="pill-badge"
                          style={{
                            fontSize: 11,
                            background: ord.status === 'cancelled' ? '#fef2f2' : ord.status === 'completed' ? '#ecfdf5' : undefined,
                            color: ord.status === 'cancelled' ? '#dc2626' : ord.status === 'completed' ? '#047857' : undefined,
                            borderColor: ord.status === 'cancelled' ? '#fecaca' : undefined,
                          }}
                        >
                          {ord.status === 'pending' ? (lang === 'en' ? 'Pending' : 'Chờ xác nhận')
                            : ord.status === 'processing' ? (lang === 'en' ? 'Processing' : 'Đang chuẩn bị')
                            : ord.status === 'shipping' ? (lang === 'en' ? 'Shipping' : 'Đang giao')
                            : ord.status === 'completed' ? (lang === 'en' ? 'Completed' : 'Hoàn thành')
                            : (lang === 'en' ? 'Cancelled' : 'Đã hủy')}
                        </span>
                        <button
                          type="button"
                          onClick={() => handlePrintInvoice(ord)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 8,
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            color: '#0f172a',
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          🖨️ {lang === 'en' ? 'Invoice' : 'In hóa đơn'}
                        </button>
                        {ord.status === 'pending' && (
                          <button
                            type="button"
                            disabled={cancellingId === ord.id}
                            onClick={() => handleCancelOrder(ord)}
                            style={{
                              padding: '5px 10px',
                              borderRadius: 8,
                              border: '1px solid #fecaca',
                              background: '#fef2f2',
                              color: '#dc2626',
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            {cancellingId === ord.id
                              ? (lang === 'en' ? 'Cancelling...' : 'Đang hủy...')
                              : (lang === 'en' ? '✕ Cancel' : '✕ Hủy đơn')}
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        );
      })()}
    </div>
  );
}
