import React from 'react';
import { MASTER_ADMIN_EMAIL } from '../constants/config';

export default function OverviewPage({
  apiOnline,
  diseases,
  lang,
  navigate,
  t,
  user,
}) {
  return (
    <div className="page-content-fade">
      {/* Hero Banner */}
      <div
        className="dark-card animate-stagger-1"
        style={{
          marginBottom: 24,
          padding: '36px 32px',
          background: "linear-gradient(135deg, rgba(6,20,13,0.84) 0%, rgba(10,28,19,0.68) 55%, rgba(6,18,12,0.84) 100%), url('/hero-bg.jpg') center/cover no-repeat",
        }}
      >
        <div className="grid-2" style={{ alignItems: 'center', gap: 24 }}>
          <div>
            <div className="tag-eyebrow">🌿 {t.heroBadge}</div>
            <h1 style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.15, marginBottom: 14 }}>
              {t.heroTitle}
            </h1>
            <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 24, maxWidth: 520 }}>
              {t.heroSub}
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn-neon" onClick={() => navigate('scanner')}>{t.btnVision}</button>
              <button className="btn-dark" onClick={() => navigate('chatbot')}>{t.btnAdvisor}</button>
              <button className="btn-dark" onClick={() => navigate('analytics')}>📊 {lang === 'en' ? 'METRICS REPORT' : 'BÁO CÁO SỐ LIỆU'}</button>
              <button className="btn-dark" onClick={() => navigate('user')}>{t.btnUser}</button>
              {(user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL && (
                <button className="btn-dark" onClick={() => navigate('admin')}>{t.btnAdmin}</button>
              )}
            </div>
          </div>

          <div className="animate-stagger-2" style={{ background: 'rgba(8, 24, 16, 0.62)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 20, padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <div className="tag-eyebrow" style={{ marginBottom: 2 }}>
                  {lang === 'en' ? 'SYSTEM CONNECTIVITY' : 'TÌNH TRẠNG KẾT NỐI'}
                </div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>
                  {lang === 'en' ? 'AI Analytical Engine' : 'Hệ thống phân tích AI'}
                </div>
              </div>
              <span className={`pill-badge ${apiOnline ? '' : 'warn'}`}>
                {apiOnline ? "● API Online (8000)" : (lang === 'en' ? "○ Offline Mode" : "○ Ngoại Tuyến")}
              </span>
            </div>
            <div className="grid-2" style={{ gap: 12 }}>
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 14 }}>
                <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)' }}>
                  {new Set(Object.values(diseases).map(d => d.crop_name || '').filter(Boolean)).size || 1}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {lang === 'en' ? 'Specialized Crop (Rice)' : 'Cây trồng chuyên biệt (Lúa)'}
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 14 }}>
                <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)' }}>{Object.keys(diseases).length}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {lang === 'en' ? 'Rice Leaf Classes Recognized (YOLO11n)' : 'Lớp bệnh lá lúa nhận diện (YOLO11n)'}
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 14 }}>
                <div style={{ fontSize: 24, fontWeight: 800, color: '#38bdf8' }}>95.4%</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {lang === 'en' ? 'Mean AI Confidence' : 'Độ tin cậy kiểm định TB'}
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 14 }}>
                <div style={{ fontSize: 24, fontWeight: 800, color: '#a78bfa' }}>21 / 7</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {lang === 'en' ? 'Monitoring Stations / Eco-zones' : 'Trạm dịch tễ / Vùng sinh thái'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>



      {/* AI Workflow steps */}
      <div className="dark-card animate-stagger-3">
        <div className="tag-eyebrow">
          {lang === 'en' ? 'AI WORKFLOW ORCHESTRATION' : 'QUY TRÌNH ĐIỀU PHỐI AI'}
        </div>
        <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 14 }}>
          {lang === 'en' ? 'Closed-Loop Smart Agriculture Workflow' : 'Quy trình canh tác thông minh khép kín'}
        </h2>
        <div className="grid-3" style={{ gap: 14 }}>
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16 }}>
            <div className="tag-eyebrow">{lang === 'en' ? 'STEP 1' : 'BƯỚC 1'}</div>
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
              {lang === 'en' ? 'Acquisition & Scan' : 'Thu nhận & Quét lá'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {lang === 'en' ? 'Capture leaf photos directly or upload field imagery to the system.' : 'Chụp ảnh trực tiếp hoặc tải ảnh hiện trường vào hệ thống chẩn đoán.'}
            </div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16 }}>
            <div className="tag-eyebrow">{lang === 'en' ? 'STEP 2' : 'BƯỚC 2'}</div>
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
              {lang === 'en' ? 'AI Deep Analysis' : 'AI Phân tích'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {lang === 'en' ? 'Detect pathogens, calculate lesion confidence, and assess disease stage.' : 'Định danh bệnh hại, phân tích triệu chứng và tính toán độ tin cậy.'}
            </div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16 }}>
            <div className="tag-eyebrow">{lang === 'en' ? 'STEP 3' : 'BƯỚC 3'}</div>
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
              {lang === 'en' ? 'Decision & Recovery' : 'Ra quyết định & Phục hồi'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {lang === 'en' ? 'Apply targeted protocols, manage pesticide usage, and track crop recovery.' : 'Áp dụng phác đồ điều trị, quản lý thuốc và theo dõi chu kỳ mùa vụ.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
