import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../constants/config';

const formatVND = (amount) => Number(amount || 0).toLocaleString('vi-VN') + 'đ';

const STATUS_LABELS = {
  pending: { vi: 'Chờ xác nhận', en: 'Pending', color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.16)' },
  processing: { vi: 'Đang chuẩn bị', en: 'Processing', color: '#60a5fa', bg: 'rgba(59, 130, 246, 0.16)' },
  shipping: { vi: 'Đang giao hàng', en: 'Shipping', color: '#a78bfa', bg: 'rgba(139, 92, 246, 0.18)' },
  completed: { vi: 'Hoàn thành', en: 'Completed', color: '#34d399', bg: 'rgba(16, 185, 129, 0.18)' },
  cancelled: { vi: 'Đã hủy', en: 'Cancelled', color: '#f87171', bg: 'rgba(239, 68, 68, 0.16)' },
};

export default function AdminStorePanel({ lang, showToast }) {
  const [subTab, setSubTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [summary, setSummary] = useState({ total_gmv: 0, total_orders: 0, pending_count: 0, shipping_count: 0, completed_count: 0 });
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [products, setProducts] = useState([]);
  const [newProd, setNewProd] = useState({ name: '', category: 'Thuốc đặc trị lúa', price: '', unit: 'Gói 100g', stock: '50', description: '' });
  const [creating, setCreating] = useState(false);
  const [editingProdId, setEditingProdId] = useState(null);
  const [editForm, setEditForm] = useState({ price: '', stock: '', unit: '' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const fetchOrders = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status_filter', statusFilter);
      if (orderSearch.trim()) params.set('q', orderSearch.trim());
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/shop/orders?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        if (data.summary) setSummary(data.summary);
      }
    } catch { }
  }, [statusFilter, orderSearch]);

  const fetchProducts = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/shop/products`);
      if (res.ok) {
        const data = await res.json();
        setProducts(Array.isArray(data.products) ? data.products : []);
      }
    } catch { }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchOrders();
      fetchProducts();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchOrders, fetchProducts]);

  // Tự động làm mới đơn hàng & tồn kho tức thì khi có sự kiện WebSocket (/ws/shop)
  useEffect(() => {
    const onShopWs = () => {
      fetchOrders();
      fetchProducts();
    };
    window.addEventListener('agritech:shop-ws', onShopWs);
    return () => window.removeEventListener('agritech:shop-ws', onShopWs);
  }, [fetchOrders, fetchProducts]);

  const handleStatusChange = async (orderId, nextStatus) => {
    try {
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/shop/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        fetchOrders();
        fetchProducts();
        if (showToast) {
          showToast(lang === 'en' ? `Updated order status to ${nextStatus}` : `Đã cập nhật trạng thái đơn hàng`);
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        if (showToast) {
          showToast(errData.detail || (lang === 'en' ? 'Failed to update status' : 'Không thể cập nhật trạng thái đơn hàng'));
        }
      }
    } catch { }
  };

  const startEditProduct = (prod) => {
    setConfirmDeleteId(null);
    setEditingProdId(prod.id);
    setEditForm({
      price: String(prod.price ?? ''),
      stock: String(prod.stock ?? 0),
      unit: prod.unit || '',
    });
  };

  const handleSaveEditProduct = async (id) => {
    const parsedPrice = parseInt(editForm.price, 10);
    const parsedStock = parseInt(editForm.stock, 10);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || !Number.isFinite(parsedStock) || parsedStock < 0) {
      if (showToast) showToast(lang === 'en' ? 'Invalid price or stock value.' : 'Giá bán hoặc tồn kho không hợp lệ.');
      return;
    }
    setSavingEdit(true);
    try {
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/shop/products/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          price: parsedPrice,
          stock: parsedStock,
          unit: editForm.unit.trim() || undefined,
        }),
      });
      if (res.ok) {
        setEditingProdId(null);
        fetchProducts();
        if (showToast) showToast(lang === 'en' ? '✅ Product updated!' : '✅ Đã cập nhật giá & tồn kho!');
      } else {
        const errData = await res.json().catch(() => ({}));
        if (showToast) showToast(errData.detail || (lang === 'en' ? 'Update failed' : 'Cập nhật thất bại'));
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    if (!newProd.name.trim() || !newProd.price) return;
    setCreating(true);
    try {
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/shop/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: newProd.name.trim(),
          category: newProd.category,
          price: parseInt(newProd.price, 10),
          unit: newProd.unit.trim() || 'Gói / Chai',
          stock: parseInt(newProd.stock || '50', 10),
          description: newProd.description.trim(),
        }),
      });
      if (res.ok) {
        setNewProd({ name: '', category: 'Thuốc đặc trị lúa', price: '', unit: 'Gói 100g', stock: '50', description: '' });
        fetchProducts();
        if (showToast) showToast(lang === 'en' ? '✅ Product added!' : '✅ Đã thêm sản phẩm mới!');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteProduct = async (id) => {
    try {
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/shop/products/${id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        setConfirmDeleteId(null);
        fetchProducts();
        if (showToast) showToast(lang === 'en' ? 'Deleted product' : 'Đã xóa sản phẩm');
      } else {
        const errData = await res.json().catch(() => ({}));
        if (showToast) showToast(errData.detail || (lang === 'en' ? 'Delete failed' : 'Xóa sản phẩm thất bại'));
      }
    } catch { }
  };

  return (
    <div>
      {/* KPI Tổng quan Cửa hàng */}
      <div className="grid-3" style={{ gap: 14, marginBottom: 18 }}>
        <div style={{ padding: 16, borderRadius: 14, background: 'rgba(31,214,117,0.08)', border: '1px solid rgba(31,214,117,0.25)' }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>{lang === 'en' ? 'TOTAL GMV REVENUE' : 'TỔNG DOANH THU (GMV)'}</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: 'var(--neon)', marginTop: 4 }}>{formatVND(summary.total_gmv)}</div>
        </div>
        <div style={{ padding: 16, borderRadius: 14, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)' }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>{lang === 'en' ? 'TOTAL ORDERS' : 'TỔNG ĐƠN HÀNG'}</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#fff', marginTop: 4 }}>{summary.total_orders}</div>
        </div>
        <div style={{ padding: 16, borderRadius: 14, background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)' }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>{lang === 'en' ? 'PENDING ORDERS' : 'ĐƠN CHỜ XỬ LÝ'}</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#fbbf24', marginTop: 4 }}>{summary.pending_count}</div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className={subTab === 'orders' ? 'btn-neon' : 'btn-dark'} onClick={() => setSubTab('orders')}>
          📦 {lang === 'en' ? `Orders (${orders.length})` : `Quản lý đơn hàng (${orders.length})`}
        </button>
        <button className={subTab === 'products' ? 'btn-neon' : 'btn-dark'} onClick={() => setSubTab('products')}>
          🧪 {lang === 'en' ? `Products (${products.length})` : `Sản phẩm kho (${products.length})`}
        </button>
      </div>

      {subTab === 'orders' ? (
        <div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <input
              className="input-field"
              style={{ flex: 1, minWidth: 200 }}
              placeholder={lang === 'en' ? '🔍 Search order code, name, phone...' : '🔍 Tìm mã đơn, tên khách, SĐT...'}
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
            />
            <select
              className="input-field"
              style={{ width: 190 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">{lang === 'en' ? 'All statuses' : 'Tất cả trạng thái'}</option>
              <option value="pending">{lang === 'en' ? 'Pending' : 'Chờ xác nhận'}</option>
              <option value="processing">{lang === 'en' ? 'Processing' : 'Đang chuẩn bị'}</option>
              <option value="shipping">{lang === 'en' ? 'Shipping' : 'Đang giao hàng'}</option>
              <option value="completed">{lang === 'en' ? 'Completed' : 'Hoàn thành'}</option>
              <option value="cancelled">{lang === 'en' ? 'Cancelled' : 'Đã hủy'}</option>
            </select>
          </div>

          {orders.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-dark)', borderRadius: 12 }}>
              {lang === 'en' ? 'No orders yet.' : 'Chưa có đơn hàng nào.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {orders.map((ord) => {
                const st = STATUS_LABELS[ord.status] || STATUS_LABELS.pending;
                return (
                  <div key={ord.id} style={{ padding: 16, borderRadius: 14, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
                      <div>
                        <span style={{ fontWeight: 900, fontSize: 15, color: 'var(--neon)' }}>{ord.order_code}</span>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 10 }}>
                          👤 {ord.customer_name} · 📞 {ord.customer_phone}
                        </span>
                      </div>
                      <span style={{ fontSize: 11.5, fontWeight: 800, padding: '3px 10px', borderRadius: 999, background: st.bg, color: st.color }}>
                        {lang === 'en' ? st.en : st.vi}
                      </span>
                    </div>

                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                      📍 {ord.shipping_address} {ord.note ? `· 📝 ${ord.note}` : ''}
                    </div>

                    <div style={{ fontSize: 12.5, color: '#ecfdf5', marginBottom: 10 }}>
                      {(ord.items || []).map((it, i) => (
                        <div key={i}>• {it.name} × <strong>{it.quantity}</strong> ({formatVND(it.line_total)})</div>
                      ))}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderTop: '1px solid var(--border-dark)', paddingTop: 10 }}>
                      <div style={{ fontWeight: 900, fontSize: 15, color: '#fff' }}>
                        {lang === 'en' ? 'Total:' : 'Tổng:'} <span style={{ color: 'var(--neon)' }}>{formatVND(ord.total_amount)}</span> ({ord.payment_method || 'COD'})
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <select
                          className="input-field"
                          style={{ width: 160, padding: '6px 10px', fontSize: 12 }}
                          value={ord.status}
                          onChange={(e) => handleStatusChange(ord.id, e.target.value)}
                        >
                          <option value="pending">{lang === 'en' ? 'Pending' : 'Chờ xác nhận'}</option>
                          <option value="processing">{lang === 'en' ? 'Processing' : 'Đang chuẩn bị'}</option>
                          <option value="shipping">{lang === 'en' ? 'Shipping' : 'Đang giao hàng'}</option>
                          <option value="completed">{lang === 'en' ? 'Completed' : 'Hoàn thành'}</option>
                          <option value="cancelled">{lang === 'en' ? 'Cancelled' : 'Đã hủy'}</option>
                        </select>
                        {ord.status !== 'shipping' && ord.status !== 'completed' && ord.status !== 'cancelled' && (
                          <button
                            className="btn-neon"
                            style={{ fontSize: 12, padding: '6px 12px', fontWeight: 800 }}
                            onClick={() => handleStatusChange(ord.id, 'shipping')}
                          >
                            🚚 {lang === 'en' ? 'Push to Ship' : 'Đẩy sang giao'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div>
          <form onSubmit={handleCreateProduct} style={{ padding: 14, borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', marginBottom: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
            <input className="input-field" placeholder={lang === 'en' ? 'Product name *' : 'Tên sản phẩm *'} value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} required />
            <select className="input-field" value={newProd.category} onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}>
              <option value="Thuốc đặc trị lúa">Thuốc đặc trị lúa</option>
              <option value="Thuốc đặc trị ngô">Thuốc đặc trị ngô</option>
              <option value="Thuốc đặc trị cà chua">Thuốc đặc trị cà chua</option>
              <option value="Thuốc đặc trị táo">Thuốc đặc trị táo</option>
              <option value="Thuốc đặc trị nho">Thuốc đặc trị nho</option>
              <option value="Phân bón lúa">Phân bón lúa</option>
              <option value="Giống lúa">Giống lúa</option>
              <option value="Nông cụ & Phun xịt">Nông cụ & Phun xịt</option>
            </select>
            <input className="input-field" type="number" min="1000" placeholder={lang === 'en' ? 'Price (VND) *' : 'Giá bán (đ) *'} value={newProd.price} onChange={(e) => setNewProd({ ...newProd, price: e.target.value })} required />
            <input className="input-field" placeholder={lang === 'en' ? 'Unit (e.g. 100g)' : 'Quy cách (Gói/Chai)'} value={newProd.unit} onChange={(e) => setNewProd({ ...newProd, unit: e.target.value })} />
            <input className="input-field" type="number" min="0" placeholder={lang === 'en' ? 'Stock' : 'Tồn kho'} value={newProd.stock} onChange={(e) => setNewProd({ ...newProd, stock: e.target.value })} />
            <button type="submit" className="btn-neon" disabled={creating} style={{ fontWeight: 800 }}>
              {creating ? '...' : (lang === 'en' ? '+ Add Product' : '+ Thêm sản phẩm')}
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {products.map((p) => {
              const isEditing = editingProdId === p.id;
              const isConfirmingDelete = confirmDeleteId === p.id;
              return (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: '10px 14px', borderRadius: 10, background: 'rgba(255,255,255,0.025)', border: isEditing ? '1px solid rgba(31,214,117,0.45)' : '1px solid var(--border-dark)' }}>
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: '#fff' }}>{p.image_emoji || '🧪'} {p.name}</div>
                    {isEditing ? (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8, alignItems: 'center' }}>
                        <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {lang === 'en' ? 'Price:' : 'Giá (đ):'}{' '}
                          <input
                            className="input-field"
                            type="number"
                            min="1000"
                            style={{ width: 110, padding: '4px 8px', fontSize: 12 }}
                            value={editForm.price}
                            onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                          />
                        </label>
                        <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {lang === 'en' ? 'Stock:' : 'Kho:'}{' '}
                          <input
                            className="input-field"
                            type="number"
                            min="0"
                            style={{ width: 80, padding: '4px 8px', fontSize: 12 }}
                            value={editForm.stock}
                            onChange={(e) => setEditForm({ ...editForm, stock: e.target.value })}
                          />
                        </label>
                        <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {lang === 'en' ? 'Unit:' : 'Quy cách:'}{' '}
                          <input
                            className="input-field"
                            style={{ width: 105, padding: '4px 8px', fontSize: 12 }}
                            value={editForm.unit}
                            onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })}
                          />
                        </label>
                      </div>
                    ) : (
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {p.category} · <strong style={{ color: 'var(--neon)' }}>{formatVND(p.price)}</strong> · {p.unit} · {lang === 'en' ? `Stock: ${p.stock}` : `Kho: ${p.stock}`} · {lang === 'en' ? `Sold: ${p.sold_count}` : `Đã bán: ${p.sold_count}`}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          className="btn-neon"
                          disabled={savingEdit}
                          style={{ fontSize: 11.5, padding: '5px 10px', fontWeight: 800 }}
                          onClick={() => handleSaveEditProduct(p.id)}
                        >
                          {savingEdit ? '...' : (lang === 'en' ? '💾 Save' : '💾 Lưu')}
                        </button>
                        <button
                          type="button"
                          className="btn-dark"
                          disabled={savingEdit}
                          style={{ fontSize: 11.5, padding: '5px 10px' }}
                          onClick={() => setEditingProdId(null)}
                        >
                          {lang === 'en' ? 'Cancel' : 'Hủy'}
                        </button>
                      </>
                    ) : isConfirmingDelete ? (
                      <>
                        <button
                          type="button"
                          className="btn-dark"
                          style={{ fontSize: 11.5, padding: '5px 10px', background: 'rgba(239,68,68,0.2)', color: '#fca5a5', borderColor: 'rgba(239,68,68,0.6)', fontWeight: 800 }}
                          onClick={() => handleDeleteProduct(p.id)}
                        >
                          ✓ {lang === 'en' ? 'Confirm Delete' : 'Xác nhận xóa'}
                        </button>
                        <button
                          type="button"
                          className="btn-dark"
                          style={{ fontSize: 11.5, padding: '5px 10px' }}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          {lang === 'en' ? 'Cancel' : 'Hủy'}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn-dark"
                          style={{ fontSize: 11.5, padding: '5px 10px', color: '#60a5fa', borderColor: 'rgba(96,165,250,0.35)' }}
                          onClick={() => startEditProduct(p)}
                        >
                          ✏️ {lang === 'en' ? 'Edit' : 'Sửa'}
                        </button>
                        <button
                          type="button"
                          className="btn-dark"
                          style={{ fontSize: 11.5, padding: '5px 10px', color: '#f87171', borderColor: 'rgba(239,68,68,0.35)' }}
                          onClick={() => { setEditingProdId(null); setConfirmDeleteId(p.id); }}
                        >
                          🗑️ {lang === 'en' ? 'Delete' : 'Xóa'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
