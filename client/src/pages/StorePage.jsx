import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../constants/config';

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
  const [category, setCategory] = useState('Tất cả');
  const [quickFilter, setQuickFilter] = useState('all');
  const [diseaseFilter, setDiseaseFilter] = useState('');

  // Cart state persisted per user in localStorage
  const cartKey = `agritech_cart_${(user?.email || 'guest').toLowerCase()}`;
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem(cartKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);

  // COD Order Modal (tạm thời bỏ qua cổng thanh toán trực tuyến)
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderForm, setOrderForm] = useState({
    customer_name: user?.displayName || user?.name || '',
    customer_phone: '',
    shipping_address: '',
    note: '',
  });
  const [lastOrder, setLastOrder] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(cartKey, JSON.stringify(cart));
    } catch { }
  }, [cart, cartKey]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category && category !== 'Tất cả') params.set('category', category);
      if (search.trim()) params.set('q', search.trim());
      if (quickFilter !== 'all') params.set('filter', quickFilter);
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
  }, [category, search, quickFilter, diseaseFilter]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const categories = [
    'Tất cả',
    'Thuốc đặc trị lúa',
    'Phân bón lúa',
    'Giống lúa',
    'Nông cụ & Phun xịt',
  ];

  const addToCart = (product) => {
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
        return prev.map((i) =>
          i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    showToast(
      lang === 'en'
        ? `🛒 Added "${product.name}" to cart`
        : `🛒 Đã thêm "${product.name}" vào giỏ hàng`
    );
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
    setOrderSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/shop/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user?.id || '',
          user_email: user?.email || '',
          customer_name: orderForm.customer_name,
          customer_phone: orderForm.customer_phone,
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

  const detectedDisease = scanResult?.disease_vi || scanResult?.disease || '';

  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', position: 'relative' }}>
      {/* Hero Banner */}
      <div
        className="dark-card"
        style={{
          padding: '26px 28px',
          marginBottom: 18,
          background: 'linear-gradient(125deg, #0d261b 0%, #163a2a 60%, #102a1f 100%)',
          border: '1px solid rgba(31, 214, 117, 0.25)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div style={{ maxWidth: 660 }}>
          <div className="tag-eyebrow" style={{ color: 'var(--neon)', marginBottom: 4 }}>
            🌾 {lang === 'en' ? 'AGRITECH RICE SUPPLY STOREFRONT' : 'CỬA HÀNG VẬT TƯ NÔNG NGHIỆP CHUYÊN LÚA'}
          </div>
          <h2 style={{ fontSize: 28, fontWeight: 900, margin: '0 0 6px', color: '#fff' }}>
            {lang === 'en'
              ? 'Rice Pesticides, Fertilizers & Certified Seeds'
              : 'Vật tư & Thuốc BVTV chuẩn phác đồ cho cây lúa'}
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0, lineHeight: 1.55 }}>
            {lang === 'en'
              ? 'Order rice-specific treatments, fertilizers, seeds and sprayers individually based on your field needs. Free shipping on orders from 500,000đ (COD).'
              : 'Đặt mua lẻ từng loại thuốc đặc trị chuẩn VAAS, phân bón, giống lúa xác nhận và bình phun theo đúng nhu cầu ruộng lúa của bạn. Miễn phí vận chuyển cho đơn từ 500.000đ (COD).'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ textAlign: 'right', padding: '10px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-dark)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{lang === 'en' ? 'IN STOCK' : 'ĐANG MỞ BÁN'}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: 'var(--neon)' }}>{products.length} {lang === 'en' ? 'items' : 'sản phẩm'}</div>
          </div>

          <button
            className="btn-neon"
            style={{ padding: '12px 20px', fontSize: 13.5, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8, borderRadius: 12 }}
            onClick={() => setCartOpen(true)}
          >
            <span>🛒</span>
            <span>{lang === 'en' ? 'Cart' : 'Giỏ hàng'}</span>
            {cartCount > 0 && (
              <span style={{ background: '#0b1c14', color: 'var(--neon)', padding: '2px 8px', borderRadius: 999, fontSize: 12, fontWeight: 900 }}>
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Banner gợi ý theo kết quả chẩn đoán AI gần nhất */}
      {detectedDisease && (
        <div
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            borderRadius: 14,
            background: 'rgba(31, 214, 117, 0.1)',
            border: '1px solid rgba(31, 214, 117, 0.35)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13, color: '#ecfdf5' }}>
            🩺 <strong>{lang === 'en' ? 'AI Diagnosis Match:' : 'Gợi ý theo kết quả AI vừa quét:'}</strong>{' '}
            <span style={{ color: 'var(--neon)', fontWeight: 800 }}>{detectedDisease}</span>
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
                className="btn-dark"
                style={{ fontSize: 12, padding: '6px 10px' }}
                onClick={() => setDiseaseFilter('')}
              >
                ✕ {lang === 'en' ? 'Clear' : 'Bỏ lọc'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Thông báo đơn hàng vừa đặt thành công */}
      {lastOrder && (
        <div
          style={{
            marginBottom: 16,
            padding: '14px 18px',
            borderRadius: 14,
            background: 'rgba(16, 185, 129, 0.14)',
            border: '1px solid rgba(16, 185, 129, 0.45)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13, color: '#ecfdf5' }}>
            ✅ <strong>{lang === 'en' ? 'Order Confirmed!' : 'Đặt hàng thành công!'}</strong>{' '}
            {lang === 'en' ? 'Order code:' : 'Mã đơn:'} <strong style={{ color: 'var(--neon)' }}>{lastOrder.order_code}</strong> ·{' '}
            {lang === 'en' ? 'Total:' : 'Tổng tiền:'} <strong>{formatVND(lastOrder.total_amount)}</strong> (COD)
          </div>
          <button className="btn-dark" style={{ fontSize: 11.5, padding: '5px 10px' }} onClick={() => setLastOrder(null)}>
            ✕
          </button>
        </div>
      )}

      {/* Thanh tìm kiếm & Bộ lọc */}
      <div className="dark-card" style={{ padding: 16, marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <input
            className="input-field"
            style={{ flex: 1, minWidth: 220, padding: '10px 14px' }}
            placeholder={lang === 'en' ? '🔍 Search rice pesticides, seeds, fertilizers, diseases...' : '🔍 Tìm thuốc đặc trị, phân bón, giống lúa, tên bệnh...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'all', label: lang === 'en' ? 'All' : 'Tất cả' },
              { id: 'featured', label: lang === 'en' ? '⭐ Featured' : '⭐ Nổi bật' },
              { id: 'bestseller', label: lang === 'en' ? '🔥 Bestseller' : '🔥 Bán chạy' },
              { id: 'low_stock', label: lang === 'en' ? '⚡ Low stock' : '⚡ Sắp hết' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={quickFilter === f.id ? 'btn-neon' : 'btn-dark'}
                style={{ fontSize: 12, padding: '7px 12px', fontWeight: 700 }}
                onClick={() => setQuickFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={category === cat ? 'btn-neon' : 'btn-dark'}
              style={{ fontSize: 12, padding: '6px 12px', borderRadius: 999, fontWeight: 700 }}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Danh sách sản phẩm */}
      {loading ? (
        <div className="dark-card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
          ⏳ {lang === 'en' ? 'Loading store catalog...' : 'Đang tải danh mục vật tư...'}
        </div>
      ) : products.length === 0 ? (
        <div className="dark-card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📦</div>
          <div>{lang === 'en' ? 'No matching products found.' : 'Không tìm thấy sản phẩm phù hợp.'}</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(275px, 1fr))', gap: 16 }}>
          {products.map((prod) => (
            <div
              key={prod.id}
              className="dark-card"
              style={{
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 12,
                border: '1px solid var(--border-dark)',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 999, background: 'rgba(31, 214, 117, 0.14)', color: 'var(--neon)' }}>
                    {prod.category}
                  </span>
                  {prod.badge && (
                    <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 6, background: 'rgba(245, 158, 11, 0.18)', color: '#fbbf24' }}>
                      {prod.badge}
                    </span>
                  )}
                </div>

                <div
                  style={{
                    height: 92,
                    borderRadius: 12,
                    background: 'linear-gradient(135deg, rgba(31,214,117,0.12), rgba(16,42,30,0.8))',
                    border: '1px solid rgba(31,214,117,0.18)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 42,
                    marginBottom: 12,
                  }}
                >
                  {prod.image_emoji || '🧪'}
                </div>

                <h3 style={{ fontSize: 15, fontWeight: 800, color: '#fff', margin: '0 0 10px', lineHeight: 1.35 }}>
                  {prod.name}
                </h3>

                {Array.isArray(prod.target_diseases) && prod.target_diseases.length > 0 && (
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 10 }}>
                    {prod.target_diseases.slice(0, 3).map((d, idx) => (
                      <span key={idx} style={{ fontSize: 10.5, padding: '2px 7px', borderRadius: 6, background: 'rgba(255,255,255,0.06)', color: 'var(--text-light)' }}>
                        🎯 {d}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                  <div>
                    <span style={{ fontSize: 18, fontWeight: 900, color: 'var(--neon)' }}>{formatVND(prod.price)}</span>
                    {prod.original_price > prod.price && (
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)', textDecoration: 'line-through', marginLeft: 8 }}>
                        {formatVND(prod.original_price)}
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    ⭐ {prod.rating || 4.9} · {lang === 'en' ? `${prod.sold_count || 0} sold` : `Đã bán ${prod.sold_count || 0}`}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, fontSize: 11.5, color: (prod.stock || 0) <= 15 ? '#fbbf24' : 'var(--text-muted)' }}>
                  <span>📦 {prod.unit}</span>
                  <span>{(prod.stock || 0) > 0 ? (lang === 'en' ? `Stock: ${prod.stock}` : `Còn ${prod.stock} sản phẩm`) : (lang === 'en' ? 'Out of stock' : 'Hết hàng')}</span>
                </div>

                <button
                  type="button"
                  className="btn-neon"
                  disabled={(prod.stock || 0) <= 0}
                  style={{ width: '100%', padding: '9px 0', fontSize: 13, fontWeight: 800, borderRadius: 10 }}
                  onClick={() => addToCart(prod)}
                >
                  🛒 {lang === 'en' ? 'Add to Cart' : 'Thêm vào giỏ hàng'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Drawer Giỏ hàng */}
      {cartOpen && (
        <div
          className="modal-backdrop"
          style={{ justifyContent: 'flex-end', padding: 0 }}
          onClick={() => setCartOpen(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 420,
              height: '100vh',
              background: '#0d1a14',
              borderLeft: '1px solid var(--border-dark)',
              padding: 22,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ overflowY: 'auto', flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#fff' }}>
                  🛒 {lang === 'en' ? 'Your Cart' : 'Giỏ hàng của bạn'} ({cartCount})
                </h3>
                <button className="btn-dark" style={{ padding: '4px 10px' }} onClick={() => setCartOpen(false)}>✕</button>
              </div>

              {cart.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '50px 16px', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: 36, marginBottom: 8 }}>🛒</div>
                  <div>{lang === 'en' ? 'Your cart is empty.' : 'Giỏ hàng đang trống.'}</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {cart.map((item) => (
                    <div key={item.id} style={{ padding: 12, borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ fontWeight: 700, fontSize: 13, color: '#fff' }}>
                          {item.image_emoji || '🧪'} {item.name}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          style={{ background: 'transparent', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: 13 }}
                        >
                          🗑️
                        </button>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <button type="button" className="btn-dark" style={{ padding: '3px 10px' }} onClick={() => updateCartQty(item.id, -1)}>−</button>
                          <span style={{ fontWeight: 800, color: '#fff', minWidth: 20, textAlign: 'center' }}>{item.quantity}</span>
                          <button type="button" className="btn-dark" style={{ padding: '3px 10px' }} onClick={() => updateCartQty(item.id, 1)}>+</button>
                        </div>
                        <div style={{ fontWeight: 800, color: 'var(--neon)' }}>
                          {formatVND(Number(item.price || 0) * item.quantity)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div style={{ borderTop: '1px solid var(--border-dark)', paddingTop: 14, marginTop: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}>
                  <span>{lang === 'en' ? 'Subtotal' : 'Tạm tính'}</span>
                  <span>{formatVND(subtotal)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>
                  <span>{lang === 'en' ? 'Shipping (Free ≥ 500k)' : 'Phí vận chuyển (Freeship ≥ 500k)'}</span>
                  <span style={{ color: shippingFee === 0 ? 'var(--neon)' : 'inherit' }}>
                    {shippingFee === 0 ? (lang === 'en' ? 'FREE' : 'Miễn phí') : formatVND(shippingFee)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, fontWeight: 900, color: '#fff', marginBottom: 14 }}>
                  <span>{lang === 'en' ? 'Total' : 'Tổng cộng'}</span>
                  <span style={{ color: 'var(--neon)' }}>{formatVND(grandTotal)}</span>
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
        </div>
      )}

      {/* Modal Xác nhận đặt hàng (COD - chưa tích hợp cổng thanh toán) */}
      {checkoutOpen && (
        <div className="modal-backdrop" onClick={() => !orderSubmitting && setCheckoutOpen(false)}>
          <div className="modal-box" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <button className="close-x" onClick={() => setCheckoutOpen(false)} disabled={orderSubmitting}>✕</button>
            <div className="tag-eyebrow" style={{ color: 'var(--neon)' }}>
              📦 {lang === 'en' ? 'ORDER CONFIRMATION (COD)' : 'XÁC NHẬN ĐẶT HÀNG (COD)'}
            </div>
            <h3 style={{ fontSize: 22, fontWeight: 800, margin: '4px 0 12px', color: '#fff' }}>
              {lang === 'en' ? 'Shipping Information' : 'Thông tin nhận hàng'}
            </h3>

            <form onSubmit={handlePlaceOrder} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                  {lang === 'en' ? 'Recipient Name *' : 'Họ tên người nhận *'}
                </label>
                <input
                  className="input-field"
                  required
                  value={orderForm.customer_name}
                  onChange={(e) => setOrderForm({ ...orderForm, customer_name: e.target.value })}
                  placeholder="Nguyễn Văn An"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                  {lang === 'en' ? 'Phone Number *' : 'Số điện thoại *'}
                </label>
                <input
                  className="input-field"
                  required
                  value={orderForm.customer_phone}
                  onChange={(e) => setOrderForm({ ...orderForm, customer_phone: e.target.value })}
                  placeholder="0912345678"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                  {lang === 'en' ? 'Delivery Address *' : 'Địa chỉ giao hàng *'}
                </label>
                <input
                  className="input-field"
                  required
                  value={orderForm.shipping_address}
                  onChange={(e) => setOrderForm({ ...orderForm, shipping_address: e.target.value })}
                  placeholder={lang === 'en' ? 'Village, Commune, District, Province...' : 'Ấp/Xã, Huyện, Tỉnh/Thành phố...'}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                  {lang === 'en' ? 'Note (Optional)' : 'Ghi chú giao hàng (Tùy chọn)'}
                </label>
                <input
                  className="input-field"
                  value={orderForm.note}
                  onChange={(e) => setOrderForm({ ...orderForm, note: e.target.value })}
                  placeholder={lang === 'en' ? 'Delivery time, packing note...' : 'Giao giờ hành chính, gọi trước khi giao...'}
                />
              </div>

              <div style={{ padding: 12, borderRadius: 10, background: 'rgba(31,214,117,0.08)', border: '1px solid rgba(31,214,117,0.25)', fontSize: 12.5, color: '#ecfdf5' }}>
                <div><strong>🚚 {lang === 'en' ? 'Payment Method:' : 'Phương thức:'}</strong> {lang === 'en' ? 'Cash on Delivery (COD)' : 'Thanh toán khi nhận hàng (COD)'}</div>
                <div style={{ marginTop: 4 }}><strong>💰 {lang === 'en' ? 'Total Amount:' : 'Tổng thanh toán:'}</strong> <span style={{ color: 'var(--neon)', fontWeight: 900 }}>{formatVND(grandTotal)}</span></div>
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
        </div>
      )}
    </div>
  );
}
