import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { API_BASE_URL } from '../constants/config';
import { handleProductImageError } from '../constants/productImages';

const loadSavedCart = (key) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

const formatVND = (amount) => {
  const num = Number(amount || 0);
  return num.toLocaleString('vi-VN') + 'đ';
};

export default function StorePage({
  lang,
  user,
  scanResult,
  showToast,
  onOrderCreated,
}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('Tất cả');
  const [quickFilter, setQuickFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('default');
  const [diseaseFilter, setDiseaseFilter] = useState('');
  const [detailProduct, setDetailProduct] = useState(null);
  const [detailQty, setDetailQty] = useState(1);
  const detailModalRef = useRef(null);

  const cartKey = `agritech_cart_${(user?.email || 'guest').toLowerCase()}`;
  const [cartState, setCartState] = useState(() => ({ key: cartKey, items: loadSavedCart(cartKey) }));
  const cart = cartState.key === cartKey ? cartState.items : loadSavedCart(cartKey);
  const setCart = useCallback((updater) => {
    setCartState((prev) => {
      const currentItems = prev.key === cartKey ? prev.items : loadSavedCart(cartKey);
      const nextItems = typeof updater === 'function' ? updater(currentItems) : updater;
      return { key: cartKey, items: nextItems };
    });
  }, [cartKey]);
  const [cartOpen, setCartOpen] = useState(false);

  const shippingKey = `agritech_shipping_${(user?.email || 'guest').toLowerCase()}`;
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [orderForm, setOrderForm] = useState(() => {
    try {
      const saved = localStorage.getItem(shippingKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          customer_name: parsed.customer_name || user?.displayName || user?.name || '',
          customer_phone: parsed.customer_phone || '',
          shipping_address: parsed.shipping_address || '',
          note: parsed.note || '',
        };
      }
    } catch { }
    return {
      customer_name: user?.displayName || user?.name || '',
      customer_phone: '',
      shipping_address: '',
      note: '',
    };
  });
  const [lastOrder, setLastOrder] = useState(null);

  // Debounce tìm kiếm 260ms để tránh gọi API liên tục sau từng phím gõ
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 260);
    return () => clearTimeout(t);
  }, [search]);

  // Đồng bộ giỏ hàng an toàn khi đổi tài khoản (chỉ ghi khi đúng cartKey hiện tại)
  useEffect(() => {
    if (cartState.key !== cartKey) return;
    try {
      localStorage.setItem(cartKey, JSON.stringify(cartState.items));
    } catch { }
  }, [cartState, cartKey]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category && category !== 'Tất cả') params.set('category', category);
      if (debouncedSearch.trim()) params.set('q', debouncedSearch.trim());
      if (quickFilter !== 'all') params.set('filter', quickFilter);
      if (sortOrder !== 'default') params.set('sort', sortOrder);
      if (diseaseFilter.trim()) params.set('disease', diseaseFilter.trim());
      const res = await fetch(`${API_BASE_URL}/api/shop/products?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setProducts(Array.isArray(data.products) ? data.products : []);
      }
    } catch (err) {
      console.warn('Could not load store products:', err);
    } finally {
      setLoading(false);
    }
  }, [category, debouncedSearch, quickFilter, sortOrder, diseaseFilter]);

  useEffect(() => {
    const t = setTimeout(() => { fetchProducts(); }, 0);
    return () => clearTimeout(t);
  }, [fetchProducts]);

  // Tự động cập nhật giá & tồn kho theo thời gian thực qua WebSocket (/ws/shop)
  useEffect(() => {
    const onShopWs = () => { fetchProducts(); };
    window.addEventListener('agritech:shop-ws', onShopWs);
    return () => window.removeEventListener('agritech:shop-ws', onShopWs);
  }, [fetchProducts]);

  const categories = [
    'Tất cả',
    'Thuốc đặc trị lúa',
    'Thuốc đặc trị ngô',
    'Thuốc đặc trị cà chua',
    'Thuốc đặc trị táo',
    'Thuốc đặc trị nho',
    'Phân bón lúa',
    'Giống lúa',
    'Nông cụ & Phun xịt',
  ];

  const addToCart = (product, qtyToAdd = 1) => {
    const addCount = Math.max(1, Number(qtyToAdd) || 1);
    if ((product.stock || 0) <= 0) {
      showToast(lang === 'en' ? 'Product is out of stock!' : 'Sản phẩm đã hết hàng!');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          showToast(lang === 'en' ? 'Reached maximum stock limit!' : 'Đã đạt giới hạn tồn kho!');
          return prev;
        }
        const nextQty = Math.min(product.stock, existing.quantity + addCount);
        return prev.map((i) =>
          i.id === product.id ? { ...i, quantity: nextQty } : i
        );
      }
      return [...prev, { ...product, quantity: Math.min(product.stock, addCount) }];
    });
    showToast(
      lang === 'en'
        ? `🛒 Added ${addCount > 1 ? `${addCount}× ` : ''}"${product.name}" to cart`
        : `🛒 Đã thêm ${addCount > 1 ? `${addCount}× ` : ''}"${product.name}" vào giỏ hàng`
    );
  };

  const openProductDetail = (product) => {
    setDetailProduct(product);
    setDetailQty(1);
    if (detailModalRef.current) {
      detailModalRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const updateCartQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          if (item.stock && nextQty > item.stock) return item;
          return { ...item, quantity: nextQty };
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + Number(item.price || 0) * item.quantity, 0);
  const shippingFee = subtotal === 0 || subtotal >= 500000 ? 0 : 30000;
  const grandTotal = subtotal + shippingFee;

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;

    const cleanPhone = (orderForm.customer_phone || '').replace(/[\s.-]/g, '');
    if (!/^0\d{9}$/.test(cleanPhone)) {
      const msg = lang === 'en'
        ? 'Invalid phone number. Please enter 10 digits starting with 0 (e.g. 0912345678).'
        : 'Số điện thoại không hợp lệ. Vui lòng nhập đúng 10 chữ số bắt đầu bằng 0 (VD: 0912345678).';
      setPhoneError(msg);
      showToast(msg);
      return;
    }
    setPhoneError('');
    setOrderSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/shop/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user?.id || '',
          user_email: user?.email || '',
          customer_name: orderForm.customer_name,
          customer_phone: cleanPhone,
          shipping_address: orderForm.shipping_address,
          note: orderForm.note,
          payment_method: 'COD',
          items: cart.map((item) => ({
            product_id: item.id,
            quantity: item.quantity,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.detail || (lang === 'en' ? 'Order failed!' : 'Đặt hàng thất bại!'));
        return;
      }
      // Lưu lại thông tin giao hàng cho lần đặt sau
      try {
        localStorage.setItem(shippingKey, JSON.stringify({
          customer_name: orderForm.customer_name,
          customer_phone: cleanPhone,
          shipping_address: orderForm.shipping_address,
          note: orderForm.note,
        }));
      } catch { }
      setLastOrder(data.order);
      setCart([]);
      setCheckoutOpen(false);
      setCartOpen(false);
      fetchProducts();
      if (onOrderCreated) onOrderCreated(data.order);
      showToast(
        lang === 'en'
          ? `✅ Order ${data.order?.order_code} placed successfully!`
          : `✅ Đặt hàng thành công! Mã đơn: ${data.order?.order_code}`
      );
    } catch {
      showToast(lang === 'en' ? 'Cannot connect to store server.' : 'Không thể kết nối máy chủ cửa hàng.');
    } finally {
      setOrderSubmitting(false);
    }
  };

  // Đóng giỏ hàng / modal thanh toán / modal chi tiết khi bấm phím Esc
  useEffect(() => {
    if (!cartOpen && !checkoutOpen && !detailProduct) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (checkoutOpen && !orderSubmitting) setCheckoutOpen(false);
        else if (detailProduct) setDetailProduct(null);
        else if (cartOpen) setCartOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cartOpen, checkoutOpen, detailProduct, orderSubmitting]);

  const detectedDisease = scanResult?.disease_vi || scanResult?.disease || '';

  return (
    <div className="cream-shell" style={{ maxWidth: 1180, margin: '0 auto', position: 'relative' }}>
      {/* Hero Banner Sáng */}
      <div
        className="cream-card"
        style={{
          padding: '26px 28px',
          marginBottom: 18,
          background: 'linear-gradient(125deg, #ffffff 0%, #f0fdf4 65%, #ecfdf5 100%)',
          border: '1px solid #d1fae5',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div style={{ maxWidth: 660 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#047857', letterSpacing: '0.06em', marginBottom: 4 }}>
            🌱 {lang === 'en' ? 'AGRITECH AGRICULTURAL SUPPLY STOREFRONT' : 'CỬA HÀNG VẬT TƯ NÔNG NGHIỆP AGRITECH'}
          </div>
          <h2 style={{ fontSize: 28, fontWeight: 900, margin: '0 0 6px', color: '#0f172a' }}>
            {lang === 'en'
              ? 'Crop Protection Pesticides, Fertilizers & Certified Seeds'
              : 'Vật tư & Thuốc BVTV'}
          </h2>
          <p style={{ fontSize: 13, color: '#475569', margin: 0, lineHeight: 1.55 }}>
            {lang === 'en'
              ? 'Order crop-specific treatments, fertilizers, certified seeds and sprayers based on your field needs. Free shipping on orders from 500,000đ (COD).'
              : 'Đặt mua lẻ từng loại thuốc đặc trị chuẩn Cục BVTV cùng phân bón, hạt giống và bình phun theo đúng nhu cầu vườn / ruộng. Miễn phí vận chuyển cho đơn từ 500.000đ (COD).'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ textAlign: 'right', padding: '10px 14px', borderRadius: 12, background: '#ffffff', border: '1px solid #d1fae5' }}>
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>{lang === 'en' ? 'IN STOCK' : 'ĐANG MỞ BÁN'}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: '#059669' }}>{products.length} {lang === 'en' ? 'items' : 'sản phẩm'}</div>
          </div>

          <button
            className="btn-neon"
            style={{ padding: '12px 20px', fontSize: 13.5, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8, borderRadius: 12 }}
            onClick={() => setCartOpen(true)}
          >
            <span>🛒</span>
            <span>{lang === 'en' ? 'Cart' : 'Giỏ hàng'}</span>
            {cartCount > 0 && (
              <span style={{ background: '#064e3b', color: '#fff', padding: '2px 8px', borderRadius: 999, fontSize: 12, fontWeight: 900 }}>
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Banner gợi ý theo kết quả chẩn đoán AI */}
      {detectedDisease && (
        <div
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            borderRadius: 14,
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13, color: '#065f46' }}>
            🩺 <strong>{lang === 'en' ? 'AI Diagnosis Match:' : 'Gợi ý theo kết quả AI vừa quét:'}</strong>{' '}
            <span style={{ color: '#047857', fontWeight: 800 }}>{detectedDisease}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn-neon"
              style={{ fontSize: 12, padding: '6px 12px', fontWeight: 800 }}
              onClick={() => {
                setDiseaseFilter(detectedDisease);
                setCategory('Tất cả');
              }}
            >
              🎯 {lang === 'en' ? 'Filter matching items' : 'Lọc vật tư đặc trị bệnh này'}
            </button>
            {diseaseFilter && (
              <button
                style={{ fontSize: 12, padding: '6px 10px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', color: '#334155', cursor: 'pointer', fontWeight: 700 }}
                onClick={() => setDiseaseFilter('')}
              >
                ✕ {lang === 'en' ? 'Clear' : 'Bỏ lọc'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Thông báo đơn hàng vừa đặt */}
      {lastOrder && (
        <div
          style={{
            marginBottom: 16,
            padding: '14px 18px',
            borderRadius: 14,
            background: '#ecfdf5',
            border: '1px solid #6ee7b7',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13, color: '#065f46' }}>
            ✅ <strong>{lang === 'en' ? 'Order Confirmed!' : 'Đặt hàng thành công!'}</strong>{' '}
            {lang === 'en' ? 'Order code:' : 'Mã đơn:'} <strong style={{ color: '#047857' }}>{lastOrder.order_code}</strong> ·{' '}
            {lang === 'en' ? 'Total:' : 'Tổng tiền:'} <strong>{formatVND(lastOrder.total_amount)}</strong> (COD)
          </div>
          <button style={{ fontSize: 12, padding: '4px 10px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', color: '#334155', cursor: 'pointer' }} onClick={() => setLastOrder(null)}>
            ✕
          </button>
        </div>
      )}

      {/* Thanh tìm kiếm & Bộ lọc Sáng */}
      <div className="cream-card" style={{ padding: 16, marginBottom: 18, background: '#ffffff' }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <input
            className="input-field"
            style={{ flex: 1, minWidth: 220, padding: '10px 14px', background: '#f8fafc', color: '#0f172a', border: '1px solid #e2e8f0' }}
            placeholder={lang === 'en' ? '🔍 Search crop pesticides (rice, corn, tomato), seeds, fertilizers, diseases...' : '🔍 Tìm thuốc đặc trị (lúa, ngô, cà chua), phân bón, giống, tên bệnh...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {[
              { id: 'all', label: lang === 'en' ? 'All' : 'Tất cả' },
              { id: 'featured', label: lang === 'en' ? '⭐ Featured' : '⭐ Nổi bật' },
              { id: 'bestseller', label: lang === 'en' ? '🔥 Bestseller' : '🔥 Bán chạy' },
              { id: 'low_stock', label: lang === 'en' ? '⚡ Low stock' : '⚡ Sắp hết' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setQuickFilter(f.id)}
                style={{
                  fontSize: 12,
                  padding: '7px 12px',
                  borderRadius: 10,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: quickFilter === f.id ? '#10b981' : '#f1f5f9',
                  color: quickFilter === f.id ? '#ffffff' : '#334155',
                  border: quickFilter === f.id ? '1px solid #059669' : '1px solid #e2e8f0',
                }}
              >
                {f.label}
              </button>
            ))}
            <select
              aria-label={lang === 'en' ? 'Sort by price' : 'Sắp xếp giá'}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              style={{
                fontSize: 12,
                padding: '7px 10px',
                borderRadius: 10,
                fontWeight: 700,
                background: '#f8fafc',
                color: '#334155',
                border: '1px solid #cbd5e1',
                cursor: 'pointer',
              }}
            >
              <option value="default">{lang === 'en' ? '↕ Sort: Default' : '↕ Sắp xếp: Mặc định'}</option>
              <option value="price_asc">{lang === 'en' ? '↑ Price: Low to High' : '↑ Giá: Thấp → Cao'}</option>
              <option value="price_desc">{lang === 'en' ? '↓ Price: High to Low' : '↓ Giá: Cao → Thấp'}</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              style={{
                fontSize: 12,
                padding: '6px 14px',
                borderRadius: 999,
                fontWeight: 700,
                cursor: 'pointer',
                background: category === cat ? '#0f172a' : '#f8fafc',
                color: category === cat ? '#ffffff' : '#475569',
                border: category === cat ? '1px solid #0f172a' : '1px solid #e2e8f0',
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Danh sách sản phẩm Sáng */}
      {loading ? (
        <div className="cream-card" style={{ padding: 40, textAlign: 'center', color: '#64748b', background: '#fff' }}>
          ⏳ {lang === 'en' ? 'Loading store catalog...' : 'Đang tải danh mục vật tư...'}
        </div>
      ) : products.length === 0 ? (
        <div className="cream-card" style={{ padding: 40, textAlign: 'center', color: '#64748b', background: '#fff' }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📦</div>
          <div>{lang === 'en' ? 'No matching products found.' : 'Không tìm thấy sản phẩm phù hợp.'}</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))', gap: 16 }}>
          {products.map((prod) => (
            <div
              key={prod.id}
              className="cream-card"
              style={{
                padding: 18,
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 999, background: '#ecfdf5', color: '#047857', border: '1px solid #d1fae5' }}>
                    {prod.category}
                  </span>
                  {prod.badge && (
                    <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 6, background: '#fef3c7', color: '#b45309' }}>
                      {prod.badge}
                    </span>
                  )}
                </div>

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => openProductDetail(prod)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProductDetail(prod); } }}
                  title={lang === 'en' ? 'Click to view details' : 'Bấm để xem chi tiết sản phẩm'}
                  style={{
                    height: 156,
                    borderRadius: 12,
                    background: prod.image_url ? '#ffffff' : 'linear-gradient(135deg, #f0fdf4, #ecfdf5)',
                    border: '1px solid #d1fae5',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 40,
                    marginBottom: 12,
                    padding: prod.image_url ? 10 : 0,
                    overflow: 'hidden',
                    cursor: 'pointer',
                  }}
                >
                  {prod.image_url ? (
                    <img
                      src={prod.image_url}
                      alt={prod.name}
                      loading="lazy"
                      onError={(e) => handleProductImageError(e, prod.name)}
                      style={{
                        maxWidth: '100%',
                        maxHeight: '100%',
                        objectFit: 'contain',
                        display: 'block',
                      }}
                    />
                  ) : (
                    prod.image_emoji || '🧪'
                  )}
                </div>

                <h3
                  onClick={() => openProductDetail(prod)}
                  style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', margin: '0 0 8px', lineHeight: 1.35, cursor: 'pointer' }}
                >
                  {prod.name}
                </h3>

                {prod.description && (
                  <p
                    style={{
                      fontSize: 11.5,
                      color: '#64748b',
                      margin: '0 0 10px',
                      lineHeight: 1.45,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {prod.description}
                  </p>
                )}

                {Array.isArray(prod.target_diseases) && prod.target_diseases.length > 0 && (
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 10 }}>
                    {prod.target_diseases.slice(0, 3).map((d, idx) => (
                      <span key={idx} style={{ fontSize: 10.5, padding: '2px 7px', borderRadius: 6, background: '#f1f5f9', color: '#334155', fontWeight: 600 }}>
                        🎯 {d}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                  <div>
                    <span style={{ fontSize: 18, fontWeight: 900, color: '#059669' }}>{formatVND(prod.price)}</span>
                    {prod.original_price > prod.price && (
                      <span style={{ fontSize: 11.5, color: '#94a3b8', textDecoration: 'line-through', marginLeft: 8 }}>
                        {formatVND(prod.original_price)}
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: 11, color: '#64748b' }}>
                    ⭐ {prod.rating || 4.9} · {lang === 'en' ? `${prod.sold_count || 0} sold` : `Đã bán ${prod.sold_count || 0}`}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, fontSize: 11.5, color: (prod.stock || 0) <= 15 ? '#d97706' : '#64748b' }}>
                  <span>📦 {prod.unit}</span>
                  <span>{(prod.stock || 0) > 0 ? (lang === 'en' ? `Stock: ${prod.stock}` : `Còn ${prod.stock} sản phẩm`) : (lang === 'en' ? 'Out of stock' : 'Hết hàng')}</span>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    style={{
                      padding: '9px 11px',
                      fontSize: 12,
                      fontWeight: 700,
                      borderRadius: 10,
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                      color: '#334155',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                    onClick={() => openProductDetail(prod)}
                  >
                    ℹ️ {lang === 'en' ? 'Details' : 'Chi tiết'}
                  </button>
                  <button
                    type="button"
                    className="btn-neon"
                    disabled={(prod.stock || 0) <= 0}
                    style={{ flex: 1, padding: '9px 0', fontSize: 13, fontWeight: 800, borderRadius: 10 }}
                    onClick={() => addToCart(prod)}
                  >
                    🛒 {lang === 'en' ? 'Add to Cart' : 'Thêm vào giỏ'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Xem Chi Tiết Sản Phẩm (Portal lên document.body) */}
      {detailProduct && (() => {
        const sameCategory = products.filter(
          (p) => p.category === detailProduct.category && p.id !== detailProduct.id
        );
        const relatedProducts = (
          sameCategory.length > 0
            ? sameCategory
            : products.filter((p) => p.id !== detailProduct.id)
        ).slice(0, 4);
        const isolationDays = Number(detailProduct.isolation_period_days || 0);
        return createPortal(
          <div className="modal-backdrop" style={{ zIndex: 1250 }} onClick={() => setDetailProduct(null)}>
            <div
              ref={detailModalRef}
              style={{
                background: '#ffffff',
                color: '#0f172a',
                borderRadius: 20,
                padding: 26,
                maxWidth: 740,
                width: '94%',
                maxHeight: '90dvh',
                overflowY: 'auto',
                boxSizing: 'border-box',
                position: 'relative',
                boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                style={{ position: 'absolute', top: 16, right: 16, background: '#f1f5f9', border: 'none', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', fontWeight: 700, color: '#334155' }}
                onClick={() => setDetailProduct(null)}
              >
                ✕
              </button>

              {/* Header nhãn danh mục */}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', paddingRight: 36 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: '#ecfdf5', color: '#047857', border: '1px solid #d1fae5' }}>
                  {detailProduct.category}
                </span>
                {detailProduct.badge && (
                  <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 6, background: '#fef3c7', color: '#b45309' }}>
                    {detailProduct.badge}
                  </span>
                )}
                <span style={{ fontSize: 11.5, color: '#64748b' }}>
                  ⭐ {detailProduct.rating || 4.9} · {lang === 'en' ? `${detailProduct.sold_count || 0} sold` : `Đã bán ${detailProduct.sold_count || 0}`}
                </span>
              </div>

              {/* Khối trên: Ảnh + Giá bán / Nút mua + Mô tả ngắn & Công dụng + Xuất xứ / Nhà sản xuất */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 20, alignItems: 'start' }}>
                <div
                  style={{
                    height: 250,
                    borderRadius: 14,
                    background: detailProduct.image_url ? '#ffffff' : 'linear-gradient(135deg, #f0fdf4, #ecfdf5)',
                    border: '1px solid #d1fae5',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 60,
                    padding: detailProduct.image_url ? 16 : 0,
                    overflow: 'hidden',
                  }}
                >
                  {detailProduct.image_url ? (
                    <img
                      src={detailProduct.image_url}
                      alt={detailProduct.name}
                      onError={(e) => handleProductImageError(e, detailProduct.name)}
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
                    />
                  ) : (
                    detailProduct.image_emoji || '🧪'
                  )}
                </div>

                <div>
                  <h3 style={{ fontSize: 19, fontWeight: 900, color: '#0f172a', margin: '0 0 10px', lineHeight: 1.35 }}>
                    {detailProduct.name}
                  </h3>

                  {/* Giá bán & Tồn kho */}
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 24, fontWeight: 900, color: '#059669' }}>
                      {formatVND(detailProduct.price)}
                    </span>
                    {detailProduct.original_price > detailProduct.price && (
                      <>
                        <span style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'line-through' }}>
                          {formatVND(detailProduct.original_price)}
                        </span>
                        <span style={{ fontSize: 11, fontWeight: 800, padding: '2px 6px', borderRadius: 6, background: '#fee2e2', color: '#dc2626' }}>
                          -{Math.round((1 - detailProduct.price / detailProduct.original_price) * 100)}%
                        </span>
                      </>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 12, fontSize: 12, color: '#475569', marginBottom: 12, flexWrap: 'wrap' }}>
                    <span>📦 {detailProduct.unit}</span>
                    <span style={{ color: (detailProduct.stock || 0) <= 15 ? '#d97706' : '#059669', fontWeight: 700 }}>
                      {(detailProduct.stock || 0) > 0
                        ? (lang === 'en' ? `✓ Stock: ${detailProduct.stock}` : `✓ Còn ${detailProduct.stock} sản phẩm`)
                        : (lang === 'en' ? '✕ Out of stock' : '✕ Hết hàng')}
                    </span>
                  </div>

                  {/* Số lượng + Nút mua hàng */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: 10, overflow: 'hidden', background: '#fff' }}>
                      <button
                        type="button"
                        style={{ padding: '7px 11px', border: 'none', background: '#f8fafc', color: '#0f172a', cursor: 'pointer', fontWeight: 800 }}
                        onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                      >
                        −
                      </button>
                      <span style={{ minWidth: 28, textAlign: 'center', fontWeight: 800, fontSize: 13.5 }}>{detailQty}</span>
                      <button
                        type="button"
                        style={{ padding: '7px 11px', border: 'none', background: '#f8fafc', color: '#0f172a', cursor: 'pointer', fontWeight: 800 }}
                        onClick={() => setDetailQty((q) => Math.min(detailProduct.stock || 99, q + 1))}
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn-neon"
                      disabled={(detailProduct.stock || 0) <= 0}
                      style={{ flex: 1, padding: '9px 14px', fontSize: 13.5, fontWeight: 900, borderRadius: 10 }}
                      onClick={() => {
                        addToCart(detailProduct, detailQty);
                        setDetailProduct(null);
                      }}
                    >
                      🛒 {lang === 'en' ? `Add (${formatVND(detailProduct.price * detailQty)})` : `Thêm vào giỏ (${formatVND(detailProduct.price * detailQty)})`}
                    </button>
                  </div>

                  {/* 1. Mô tả ngắn & Công dụng — đặt ngay dưới giá bán / nút mua */}
                  <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 12, marginBottom: 12 }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', marginBottom: 5 }}>
                      {lang === 'en' ? 'Short Description & Benefits' : 'Mô tả ngắn & Công dụng'}
                    </div>
                    <p style={{ fontSize: 12.5, color: '#334155', margin: '0 0 8px', lineHeight: 1.55 }}>
                      {detailProduct.description || (lang === 'en' ? 'Certified agricultural supply following official protocols.' : 'Vật tư nông nghiệp chuẩn phác đồ Cục BVTV.')}
                    </p>
                    <div style={{ fontSize: 12, color: '#475569', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div>
                        🌱 <strong>{lang === 'en' ? 'Target crop:' : 'Cây trồng:'}</strong>{' '}
                        {detailProduct.target_crops || 'Cây trồng (Lúa · Ngô · Cà chua · Táo · Nho)'}
                      </div>
                      {Array.isArray(detailProduct.target_diseases) && detailProduct.target_diseases.length > 0 && (
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center', marginTop: 2 }}>
                          <span>🎯 <strong>{lang === 'en' ? 'Targets:' : 'Công dụng:'}</strong></span>
                          {detailProduct.target_diseases.map((d, idx) => (
                            <span key={idx} style={{ fontSize: 11, padding: '2px 7px', borderRadius: 6, background: '#f1f5f9', color: '#334155', fontWeight: 600 }}>
                              {d}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 2. Xuất xứ / Nhà sản xuất — 2 dòng thông số gọn */}
                  <div style={{ padding: '8px 12px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12, color: '#334155', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div>
                      <span style={{ color: '#64748b' }}>{lang === 'en' ? 'Manufacturer:' : 'Nhà sản xuất:'}</span>{' '}
                      <strong>{detailProduct.manufacturer || 'Danh mục Cục BVTV'}</strong>
                    </div>
                    <div>
                      <span style={{ color: '#64748b' }}>{lang === 'en' ? 'Origin:' : 'Xuất xứ:'}</span>{' '}
                      <strong>{detailProduct.origin || 'Việt Nam'}</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Hướng dẫn sử dụng — khung riêng nổi bật nhẹ */}
              <div
                style={{
                  marginTop: 18,
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 800, color: '#047857', marginBottom: 8 }}>
                  📋 {lang === 'en' ? 'USAGE INSTRUCTIONS & SAFETY' : 'HƯỚNG DẪN SỬ DỤNG'}
                </div>
                <div style={{ fontSize: 12.5, color: '#1e293b', lineHeight: 1.6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div>
                    <strong>• {lang === 'en' ? 'Dosage / Application:' : 'Liều lượng pha / bón:'}</strong>{' '}
                    {detailProduct.dosage || (lang === 'en' ? 'Follow label instructions.' : 'Pha đúng liều khuyến cáo trên bao bì sản phẩm.')}
                  </div>
                  <div>
                    <strong>• {lang === 'en' ? 'Pre-harvest interval (PHI):' : 'Lưu ý cách ly:'}</strong>{' '}
                    {isolationDays > 0
                      ? (lang === 'en'
                        ? `Stop spraying at least ${isolationDays} days before harvest. Spray early morning or late afternoon, avoid flowering hours.`
                        : `Ngưng sử dụng tối thiểu ${isolationDays} ngày trước khi thu hoạch. Phun vào sáng sớm hoặc chiều mát, tránh phun khi cây đang nở hoa / phơi màu.`)
                      : (lang === 'en'
                        ? 'No pre-harvest isolation required. Store in a dry, cool place away from children.'
                        : 'Không yêu cầu thời gian cách ly thu hoạch. Bảo quản nơi khô ráo, thoáng mát, tránh xa tầm tay trẻ em.')}
                  </div>
                </div>
              </div>

              {/* 4. Sản phẩm liên quan — lưới ngang 3–4 thẻ cùng danh mục */}
              {relatedProducts.length > 0 && (
                <div style={{ marginTop: 20, borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a', marginBottom: 10 }}>
                    🧩 {lang === 'en' ? 'Related Products' : 'Sản phẩm liên quan'}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
                    {relatedProducts.map((rel) => (
                      <div
                        key={rel.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => openProductDetail(rel)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProductDetail(rel); } }}
                        style={{
                          padding: 10,
                          borderRadius: 12,
                          border: '1px solid #e2e8f0',
                          background: '#ffffff',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 6,
                        }}
                      >
                        <div
                          style={{
                            height: 78,
                            borderRadius: 8,
                            background: rel.image_url ? '#fff' : '#f0fdf4',
                            border: '1px solid #f1f5f9',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 28,
                            padding: 4,
                            overflow: 'hidden',
                          }}
                        >
                          {rel.image_url ? (
                            <img
                              src={rel.image_url}
                              alt={rel.name}
                              loading="lazy"
                              onError={(e) => handleProductImageError(e, rel.name)}
                              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                            />
                          ) : (
                            rel.image_emoji || '🧪'
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: '#0f172a',
                            lineHeight: 1.3,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {rel.name}
                        </div>
                        <div style={{ fontSize: 12.5, fontWeight: 900, color: '#059669' }}>
                          {formatVND(rel.price)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        );
      })()}

      {/* Drawer Giỏ hàng Sáng (Render qua Portal trực tiếp lên document.body để không bao giờ bị kẹt khung) */}
      {cartOpen && createPortal(
        <div
          className="modal-backdrop"
          style={{ justifyContent: 'flex-end', alignItems: 'stretch', padding: 0, zIndex: 1200 }}
          onClick={() => setCartOpen(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 420,
              height: '100dvh',
              boxSizing: 'border-box',
              background: '#ffffff',
              color: '#0f172a',
              borderLeft: '1px solid #e2e8f0',
              padding: 22,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxShadow: '-12px 0 36px rgba(0, 0, 0, 0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ overflowY: 'auto', flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#0f172a' }}>
                  🛒 {lang === 'en' ? 'Your Cart' : 'Giỏ hàng của bạn'} ({cartCount})
                </h3>
                <button style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#334155', cursor: 'pointer', fontWeight: 700 }} onClick={() => setCartOpen(false)}>✕</button>
              </div>

              {cart.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '50px 16px', color: '#64748b' }}>
                  <div style={{ fontSize: 36, marginBottom: 8 }}>🛒</div>
                  <div>{lang === 'en' ? 'Your cart is empty.' : 'Giỏ hàng đang trống.'}</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {cart.map((item) => (
                    <div key={item.id} style={{ padding: 12, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.name}
                              onError={(e) => handleProductImageError(e, item.name)}
                              style={{
                                width: 42,
                                height: 42,
                                objectFit: 'contain',
                                borderRadius: 8,
                                background: '#fff',
                                border: '1px solid #e2e8f0',
                                padding: 2,
                                flexShrink: 0,
                              }}
                            />
                          ) : (
                            <span style={{ fontSize: 22, flexShrink: 0 }}>{item.image_emoji || '🧪'}</span>
                          )}
                          <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', lineHeight: 1.35 }}>
                            {item.name}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: 13 }}
                        >
                          🗑️
                        </button>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <button type="button" style={{ padding: '3px 10px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', cursor: 'pointer', fontWeight: 800 }} onClick={() => updateCartQty(item.id, -1)}>−</button>
                          <span style={{ fontWeight: 800, color: '#0f172a', minWidth: 20, textAlign: 'center' }}>{item.quantity}</span>
                          <button type="button" style={{ padding: '3px 10px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', cursor: 'pointer', fontWeight: 800 }} onClick={() => updateCartQty(item.id, 1)}>+</button>
                        </div>
                        <div style={{ fontWeight: 800, color: '#059669' }}>
                          {formatVND(Number(item.price || 0) * item.quantity)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 14, marginTop: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748b', marginBottom: 6 }}>
                  <span>{lang === 'en' ? 'Subtotal' : 'Tạm tính'}</span>
                  <span>{formatVND(subtotal)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748b', marginBottom: 8 }}>
                  <span>{lang === 'en' ? 'Shipping (Free ≥ 500k)' : 'Phí vận chuyển (Freeship ≥ 500k)'}</span>
                  <span style={{ color: shippingFee === 0 ? '#059669' : 'inherit', fontWeight: 700 }}>
                    {shippingFee === 0 ? (lang === 'en' ? 'FREE' : 'Miễn phí') : formatVND(shippingFee)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, fontWeight: 900, color: '#0f172a', marginBottom: 14 }}>
                  <span>{lang === 'en' ? 'Total' : 'Tổng cộng'}</span>
                  <span style={{ color: '#059669' }}>{formatVND(grandTotal)}</span>
                </div>
                <button
                  type="button"
                  className="btn-neon"
                  style={{ width: '100%', padding: '12px 0', fontSize: 14, fontWeight: 900, borderRadius: 12 }}
                  onClick={() => {
                    setOrderForm((prev) => ({
                      ...prev,
                      customer_name: prev.customer_name || user?.displayName || user?.name || '',
                    }));
                    setCheckoutOpen(true);
                  }}
                >
                  📦 {lang === 'en' ? 'PLACE ORDER (COD) →' : 'TIẾN HÀNH ĐẶT HÀNG (COD) →'}
                </button>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Modal Xác nhận đặt hàng COD Sáng (Render qua Portal lên document.body) */}
      {checkoutOpen && createPortal(
        <div className="modal-backdrop" style={{ zIndex: 1300 }} onClick={() => !orderSubmitting && setCheckoutOpen(false)}>
          <div
            style={{
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: 20,
              padding: 26,
              maxWidth: 520,
              width: '92%',
              maxHeight: '92dvh',
              overflowY: 'auto',
              boxSizing: 'border-box',
              position: 'relative',
              boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button style={{ position: 'absolute', top: 16, right: 16, background: '#f1f5f9', border: 'none', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', fontWeight: 700, color: '#334155' }} onClick={() => setCheckoutOpen(false)} disabled={orderSubmitting}>✕</button>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#047857' }}>
              📦 {lang === 'en' ? 'ORDER CONFIRMATION (COD)' : 'XÁC NHẬN ĐẶT HÀNG (COD)'}
            </div>
            <h3 style={{ fontSize: 22, fontWeight: 800, margin: '4px 0 14px', color: '#0f172a' }}>
              {lang === 'en' ? 'Shipping Information' : 'Thông tin nhận hàng'}
            </h3>

            <form onSubmit={handlePlaceOrder} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#475569', fontWeight: 700, marginBottom: 4 }}>
                  {lang === 'en' ? 'Recipient Name *' : 'Họ tên người nhận *'}
                </label>
                <input
                  className="input-field"
                  style={{ background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1' }}
                  required
                  value={orderForm.customer_name}
                  onChange={(e) => setOrderForm({ ...orderForm, customer_name: e.target.value })}
                  placeholder="Nguyễn Văn An"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#475569', fontWeight: 700, marginBottom: 4 }}>
                  {lang === 'en' ? 'Phone Number * (10 digits starting with 0)' : 'Số điện thoại * (10 số bắt đầu bằng 0)'}
                </label>
                <input
                  className="input-field"
                  type="tel"
                  maxLength={12}
                  style={{ background: '#f8fafc', color: '#0f172a', border: `1px solid ${phoneError ? '#ef4444' : '#cbd5e1'}` }}
                  required
                  value={orderForm.customer_phone}
                  onChange={(e) => {
                    setOrderForm({ ...orderForm, customer_phone: e.target.value });
                    if (phoneError) setPhoneError('');
                  }}
                  placeholder="0912345678"
                />
                {phoneError && (
                  <div style={{ fontSize: 11.5, color: '#dc2626', fontWeight: 600, marginTop: 4 }}>
                    ⚠️ {phoneError}
                  </div>
                )}
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#475569', fontWeight: 700, marginBottom: 4 }}>
                  {lang === 'en' ? 'Delivery Address *' : 'Địa chỉ giao hàng *'}
                </label>
                <input
                  className="input-field"
                  style={{ background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1' }}
                  required
                  value={orderForm.shipping_address}
                  onChange={(e) => setOrderForm({ ...orderForm, shipping_address: e.target.value })}
                  placeholder={lang === 'en' ? 'Village, Commune, District, Province...' : 'Ấp/Xã, Huyện, Tỉnh/Thành phố...'}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: '#475569', fontWeight: 700, marginBottom: 4 }}>
                  {lang === 'en' ? 'Note (Optional)' : 'Ghi chú giao hàng (Tùy chọn)'}
                </label>
                <input
                  className="input-field"
                  style={{ background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1' }}
                  value={orderForm.note}
                  onChange={(e) => setOrderForm({ ...orderForm, note: e.target.value })}
                  placeholder={lang === 'en' ? 'Delivery time, packing note...' : 'Giao giờ hành chính, gọi trước khi giao...'}
                />
              </div>

              <div style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0', fontSize: 12.5, color: '#065f46' }}>
                <div><strong>🚚 {lang === 'en' ? 'Payment Method:' : 'Phương thức:'}</strong> {lang === 'en' ? 'Cash on Delivery (COD)' : 'Thanh toán khi nhận hàng (COD)'}</div>
                <div style={{ marginTop: 4 }}><strong>💰 {lang === 'en' ? 'Total Amount:' : 'Tổng thanh toán:'}</strong> <span style={{ color: '#047857', fontWeight: 900 }}>{formatVND(grandTotal)}</span></div>
                {user?.email && (
                  <div style={{ marginTop: 4, fontSize: 11.5 }}>
                    📧 {lang === 'en' ? 'Order confirmation will be emailed to:' : 'Email xác nhận đơn sẽ gửi về:'} <strong>{user.email}</strong>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="btn-neon"
                disabled={orderSubmitting}
                style={{ padding: '12px 0', fontSize: 14, fontWeight: 900, borderRadius: 12, marginTop: 4 }}
              >
                {orderSubmitting
                  ? (lang === 'en' ? 'PLACING ORDER...' : 'ĐANG TẠO ĐƠN HÀNG...')
                  : (lang === 'en' ? '✅ CONFIRM ORDER' : '✅ XÁC NHẬN ĐẶT HÀNG')}
              </button>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
