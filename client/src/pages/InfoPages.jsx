import React, { useState } from 'react';

export function AboutPage({ lang, navigate }) {
  const isEn = lang === 'en';
  return (
    <div style={{ maxWidth: 1080, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div
        className="dark-card"
        style={{
          padding: '32px 30px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 24,
        }}
      >
        <div style={{ flex: 1, minWidth: 280 }}>
          <div className="tag-eyebrow" style={{ color: 'var(--neon)' }}>
            {isEn ? 'ABOUT AGRITECH' : 'GIỚI THIỆU VỀ AGRITECH'}
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 900, margin: '6px 0 12px', color: '#fff' }}>
            {isEn
              ? 'Smart Agricultural Operating System for Modern Crop Farming'
              : 'Nền tảng Nông nghiệp Thông minh cho canh tác cây trồng hiện đại'}
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.7, maxWidth: 680, margin: 0 }}>
            {isEn
              ? 'AgriTech is an integrated web platform developed by TLA Group that bridges deep learning plant pathology with practical field operations — helping farmers detect crop leaf diseases (Rice, Corn, Tomato, Apple & Grape) early, follow official 4-Rights protocols with 60 BVTV pesticides, monitor regional outbreaks, and order verified agricultural supplies in one place.'
              : 'AgriTech là nền tảng web nông nghiệp thông minh do TLA Group phát triển, kết nối trí tuệ nhân tạo nhận diện bệnh lá cây trồng (Lúa, Ngô, Cà chua, Táo & Nho) với quy trình vận hành đồng ruộng thực tế — giúp bà con phát hiện sớm dịch bệnh, tra cứu phác đồ & 60 loại thuốc chuẩn Cục BVTV, theo dõi bản đồ dịch tễ và đặt mua vật tư nông nghiệp ngay trên một hệ thống thống nhất.'}
          </p>
        </div>

        <div
          style={{
            background: '#ffffff',
            borderRadius: 18,
            padding: '18px 24px',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <img
            src="/logo-full.webp"
            alt="AgriTech — Nông nghiệp công nghệ cao"
            style={{ width: 260, maxWidth: '100%', height: 'auto', display: 'block' }}
          />
        </div>
      </div>

      <div className="grid-3" style={{ gap: 16 }}>
        <div className="dark-card" style={{ padding: 22 }}>
          <div style={{ fontSize: 28, marginBottom: 10 }}>🎯</div>
          <h3 style={{ fontSize: 17, fontWeight: 800, color: '#fff', margin: '0 0 8px' }}>
            {isEn ? 'Early & Accurate Detection' : 'Phát hiện sớm & Chính xác'}
          </h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
            {isEn
              ? 'Specialized 31-class multi-crop leaf AI diagnosis (Rice, Corn, Tomato, Apple & Grape) combined with OpenCV leaf validation and clinical severity staging.'
              : 'Chẩn đoán chuyên sâu 31 trạng thái bệnh lá cây trồng (9 lớp Lúa, 4 lớp Ngô, 10 lớp Cà chua, 4 lớp Táo & 4 lớp Nho) kết hợp bộ lọc ảnh lá OpenCV và phân cấp mức độ tổn thương mô lá.'}
          </p>
        </div>

        <div className="dark-card" style={{ padding: 22 }}>
          <div style={{ fontSize: 28, marginBottom: 10 }}>🌿</div>
          <h3 style={{ fontSize: 17, fontWeight: 800, color: '#fff', margin: '0 0 8px' }}>
            {isEn ? 'Standard Protocols' : 'Phác đồ chuẩn Cục BVTV'}
          </h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
            {isEn
              ? '60 official crop protection formulations with safe pre-harvest intervals (PHI) and tank-mix dosing calculator.'
              : 'Danh mục 60 chế phẩm thuốc BVTV chuẩn Cục Bảo vệ Thực vật kèm thời gian cách ly và máy tính liều pha.'}
          </p>
        </div>

        <div className="dark-card" style={{ padding: 22 }}>
          <div style={{ fontSize: 28, marginBottom: 10 }}>🔗</div>
          <h3 style={{ fontSize: 17, fontWeight: 800, color: '#fff', margin: '0 0 8px' }}>
            {isEn ? 'End-to-End Platform' : 'Hệ sinh thái khép kín'}
          </h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
            {isEn
              ? 'From AI Vision scanning and AI Agronomist chat to GIS pest surveillance and direct agricultural supply ordering.'
              : 'Kết nối liền mạch từ Chẩn đoán AI, Cố vấn Chatbot, Bản đồ dịch tễ đến Cửa hàng vật tư và quản trị đơn hàng.'}
          </p>
        </div>
      </div>

      <div className="dark-card" style={{ padding: '24px 28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, color: '#fff' }}>
            {isEn ? 'Ready to test the platform?' : 'Sẵn sàng trải nghiệm hệ thống?'}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            {isEn ? 'Start scanning crop leaf images or consult our AI Agronomist.' : 'Bắt đầu quét ảnh lá cây trồng hoặc trò chuyện ngay với Cố vấn AI.'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn-neon" onClick={() => navigate('scanner')}>🔬 {isEn ? 'Launch AI Scanner' : 'Chẩn Đoán AI'}</button>
          <button className="btn-dark" onClick={() => navigate('store')}>🛒 {isEn ? 'Agri Store' : 'Cửa Hàng Vật Tư'}</button>
        </div>
      </div>
    </div>
  );
}

export function TechnologyPage({ lang }) {
  const isEn = lang === 'en';
  const stack = [
    {
      icon: '⚛️',
      title: 'Frontend Web Platform',
      tech: 'React 19 · Vite · Modern CSS',
      desc: isEn
        ? 'Fast SPA architecture with modular pages, responsive dark UI, bilingual VI/EN support, and real-time state sync.'
        : 'Kiến trúc SPA tốc độ cao chia module rõ ràng, giao diện Dark Mode hiện đại, song ngữ Việt–Anh và giỏ hàng thời gian thực.',
    },
    {
      icon: '⚡',
      title: 'Backend RESTful API',
      tech: 'Python · FastAPI · Bcrypt · JWT',
      desc: isEn
        ? 'Clean layered API routers for Auth/RBAC, AI Diagnosis, Chatbot, Agronomy Catalog, and Agricultural Store/Orders.'
        : 'Phân tách chuẩn các router RESTful cho Xác thực (Bcrypt + JWT), Chẩn đoán AI, Chatbot, Nông học và Quản lý Cửa hàng/Đơn hàng.',
    },
    {
      icon: '🗄️',
      title: 'Cloud Database',
      tech: 'Supabase PostgreSQL',
      desc: isEn
        ? 'Relational PostgreSQL storage for user profiles, diagnostic history, crop pesticides, outbreak stations, and shop orders.'
        : 'Lưu trữ quan hệ PostgreSQL tập trung cho hồ sơ người dùng, lịch sử chẩn đoán, kho thuốc, bản đồ dịch tễ và đơn hàng.',
    },
    {
      icon: '🎯',
      title: 'Computer Vision & AI Engine',
      tech: 'YOLOv11n · OpenCV CLAHE · HSV Gatekeeper',
      desc: isEn
        ? '31-class multi-crop leaf disease detector (Rice, Corn, Tomato, Apple & Grape) paired with CLAHE contrast enhancement, HSV non-leaf rejection filter, and lesion staging.'
        : 'Mô hình YOLOv11n Multi-Crop (31 lớp bệnh lá cây trồng: Lúa, Ngô, Cà chua, Táo & Nho) kết hợp tăng cường tương phản CLAHE, bộ lọc ảnh lá HSV chặn ảnh ngoài miền và đo tỷ lệ tổn thương.',
    },
    {
      icon: '💬',
      title: 'Conversational AI Advisor',
      tech: 'Google Gemini API · Offline Agronomy KB',
      desc: isEn
        ? 'Multi-turn agricultural advisor that understands active diagnosis context with offline knowledge base fallback.'
        : 'Cố vấn AI đa lượt hiểu ngữ cảnh ca bệnh vừa quét, hỗ trợ tạo lại/dừng trả lời và tự động dự phòng tri thức ngoại tuyến.',
    },
    {
      icon: '🗺️',
      title: 'GIS Surveillance & Weather',
      tech: 'Leaflet Map · Open-Meteo 5-Day Forecast',
      desc: isEn
        ? 'Interactive national outbreak map across 7 eco-regions integrated with live 5-day temperature & safe spray-window forecasts.'
        : 'Bản đồ dịch tễ tương tác trên 7 vùng sinh thái tích hợp dự báo thời tiết 5 ngày và khung giờ phun thuốc an toàn từ Open-Meteo.',
    },
  ];

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="dark-card" style={{ padding: '32px 30px' }}>
        <div className="tag-eyebrow" style={{ color: 'var(--neon)' }}>
          {isEn ? 'SYSTEM ARCHITECTURE & TECH STACK' : 'KIẾN TRÚC & CÔNG NGHỆ HỆ THỐNG'}
        </div>
        <h1 style={{ fontSize: 32, fontWeight: 900, margin: '6px 0 12px', color: '#fff' }}>
          {isEn ? 'Core Technologies Powering AgriTech' : 'Công nghệ cốt lõi của nền tảng AgriTech'}
        </h1>
        <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.65, maxWidth: 760, margin: 0 }}>
          {isEn
            ? 'Built on a modular Client–Server + AI Microservice architecture to ensure fast inference, clean maintainability, and scalable data workflows.'
            : 'Thiết kế theo kiến trúc Client–Server kết hợp lớp dịch vụ AI tách biệt, đảm bảo tốc độ xử lý nhanh, dễ mở rộng và vận hành ổn định.'}
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 16 }}>
        {stack.map((item, idx) => (
          <div key={idx} className="dark-card" style={{ padding: 22 }}>
            <div style={{ fontSize: 28, marginBottom: 10 }}>{item.icon}</div>
            <h3 style={{ fontSize: 17, fontWeight: 800, color: '#fff', margin: '0 0 4px' }}>{item.title}</h3>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--neon)', marginBottom: 10 }}>{item.tech}</div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ContactPage({ lang, user, showToast }) {
  const isEn = lang === 'en';
  const [form, setForm] = useState({
    name: user?.displayName || user?.name || '',
    email: user?.email || '',
    subject: '',
    message: '',
  });
  const [sent, setSent] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSent(true);
    setForm((prev) => ({ ...prev, subject: '', message: '' }));
    if (showToast) {
      showToast(isEn ? '✅ Message sent to TLA Group!' : '✅ Đã gửi phản hồi tới đội ngũ AgriTech!');
    }
  };

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
      <div className="dark-card" style={{ padding: '28px 26px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <div className="tag-eyebrow" style={{ color: 'var(--neon)' }}>
            {isEn ? 'CONTACT US' : 'LIÊN HỆ HỖ TRỢ'}
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 900, margin: '6px 0 10px', color: '#fff' }}>
            {isEn ? 'Connect with TLA Group' : 'Kết nối với đội ngũ AgriTech'}
          </h1>
          <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
            {isEn
              ? 'Have questions about rice pathology, technical integration, or agricultural supplies? Reach out to our team.'
              : 'Cần hỗ trợ kỹ thuật nông học, hợp tác triển khai nền tảng hoặc tư vấn đơn hàng vật tư? Hãy liên hệ ngay với chúng tôi.'}
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 4 }}>
          <div style={{ padding: 14, borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)' }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 700 }}>EMAIL</div>
            <div style={{ fontSize: 14.5, fontWeight: 700, color: '#fff', marginTop: 2 }}>thanhdt.243@gmail.com</div>
          </div>
          <div style={{ padding: 14, borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)' }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 700 }}>{isEn ? 'HOTLINE' : 'ĐƯỜNG DÂY NÓNG'}</div>
            <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--neon)', marginTop: 2 }}>1900 6868 (07:30 – 21:00)</div>
          </div>
          <div style={{ padding: 14, borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)' }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 700 }}>{isEn ? 'DEVELOPMENT TEAM' : 'ĐƠN VỊ PHÁT TRIỂN'}</div>
            <div style={{ fontSize: 14.5, fontWeight: 700, color: '#fff', marginTop: 2 }}>TLA Group — Smart Agriculture OS</div>
          </div>
        </div>
      </div>

      <div className="dark-card" style={{ padding: '28px 26px' }}>
        <h3 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: '0 0 14px' }}>
          {isEn ? 'Send a Message' : 'Gửi tin nhắn trực tiếp'}
        </h3>

        {sent && (
          <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(31,214,117,0.14)', border: '1px solid rgba(31,214,117,0.4)', color: '#ecfdf5', fontSize: 13, marginBottom: 14 }}>
            ✅ {isEn ? 'Thank you! We received your message and will respond shortly.' : 'Cảm ơn bạn! Chúng tôi đã nhận được tin nhắn và sẽ phản hồi sớm nhất.'}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
              {isEn ? 'Your Name *' : 'Họ và tên *'}
            </label>
            <input className="input-field" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nguyễn Văn An" />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
              Email *
            </label>
            <input className="input-field" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@gmail.com" />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
              {isEn ? 'Subject *' : 'Chủ đề *'}
            </label>
            <input className="input-field" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder={isEn ? 'Technical support / Order inquiry...' : 'Hỗ trợ kỹ thuật / Tư vấn đơn hàng...'} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
              {isEn ? 'Message *' : 'Nội dung *'}
            </label>
            <textarea className="input-field" rows={4} required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder={isEn ? 'Write your message here...' : 'Nhập nội dung cần trao đổi...'} />
          </div>
          <button type="submit" className="btn-neon" style={{ padding: '11px 0', fontSize: 14, fontWeight: 800, borderRadius: 12, marginTop: 4 }}>
            ✉️ {isEn ? 'Send Message' : 'Gửi Tin Nhắn'}
          </button>
        </form>
      </div>
    </div>
  );
}
