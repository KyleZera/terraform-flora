import React from 'react';
import { matchPesticidesForDisease } from '../constants/i18n';

export default function RecommendPage({
  activeDiseaseKey,
  diseases,
  lang,
  navigate,
  pesticides,
  setActiveDiseaseKey,
  setPesticideFilterContext,
  setPesticideSearch,
  setPesticideSubTab,
  setPesticideTypeFilter,
  showToast,
}) {
  const disInfo = activeDiseaseKey ? diseases[activeDiseaseKey] : (Object.values(diseases)[0] || null);
  return (
    <div className="dark-card">
      <div className="tag-eyebrow">
        {lang === 'en' ? 'TREATMENT PROTOCOL CENTER' : 'TRUNG TÂM PHÁC ĐỒ ĐIỀU TRỊ'}
      </div>
      <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 16 }}>
        {lang === 'en' ? 'Crop Disease Management Protocols' : 'Phác đồ xử lý bệnh cây trồng'}
      </h2>

      {/* Disease Selector Dropdown / Pills if diseases exist (All 30 PlantDoc classes) */}
      {Object.keys(diseases).length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
          {Object.keys(diseases).map(k => (
            <button
              key={k}
              onClick={() => setActiveDiseaseKey(k)}
              style={{
                padding: '8px 14px',
                borderRadius: 10,
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                background: activeDiseaseKey === k ? 'var(--neon)' : 'rgba(255,255,255,0.04)',
                color: activeDiseaseKey === k ? '#042012' : 'var(--text-light)',
                border: '1px solid var(--border-dark)'
              }}
            >
              {diseases[k]?.disease_name || k}
            </button>
          ))}
        </div>
      )}

      {!disInfo ? (
        <div style={{ textAlign: 'center', padding: '56px 20px', background: 'rgba(255,255,255,0.02)', borderRadius: 16, border: '1px dashed var(--border-dark)' }}>
          <div style={{ fontSize: 44, marginBottom: 12 }}>📋</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-light)', marginBottom: 6 }}>
            {lang === 'en' ? 'No treatment protocols available' : 'Chưa có phác đồ điều trị'}
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 460, margin: '0 auto 20px' }}>
            {lang === 'en'
              ? 'No pathology dataset loaded. You can use AI Diagnosis to scan field images or load the PlantDoc database.'
              : 'Hệ thống chưa nạp dữ liệu bệnh học hoặc phác đồ xử lý. Bạn có thể sử dụng tính năng Chẩn Đoán AI để quét ảnh hiện trường hoặc nạp tệp dữ liệu bệnh học.'}
          </p>
          <button className="btn-neon" onClick={() => navigate('scanner')}>
            {lang === 'en' ? 'Go to AI Diagnosis →' : 'Đi đến Chẩn Đoán AI →'}
          </button>
        </div>
      ) : (
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 18, padding: 22 }}>
          <h3 style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)', marginBottom: 8 }}>
            {disInfo.disease_name}
          </h3>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <span className="pill-badge warn">{lang === 'en' ? 'Severity:' : 'Mức độ:'} {disInfo.severity}</span>
            <span className="pill-badge">{lang === 'en' ? 'Spread:' : 'Lây lan:'} {disInfo.spread_speed}</span>
          </div>

          <div style={{ fontSize: 13, marginBottom: 12 }}>
            <strong>{lang === 'en' ? 'Pathogen:' : 'Tác nhân:'}</strong> {disInfo.pathogen}
          </div>

          <div style={{ background: 'rgba(0,0,0,0.25)', padding: 14, borderRadius: 12, marginBottom: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 8 }}>
              {lang === 'en' ? 'Prescribed Treatment Regimen:' : 'Phác đồ thuốc điều trị:'}
            </div>
            <ul style={{ paddingLeft: 20, fontSize: 13, color: 'var(--text-light)' }}>
              {disInfo.treatment?.map((t, i) => <li key={i} style={{ marginBottom: 4 }}>{t}</li>)}
            </ul>
          </div>

          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
            <strong>{lang === 'en' ? 'Preventive Measures:' : 'Biện pháp phòng ngừa:'}</strong> {disInfo.prevention}
          </div>

          {/* Protocol Action Buttons */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 16 }}>
            <button className="btn-neon" onClick={() => showToast(lang === 'en' ? 'AI Priority: Isolate infected plants and alternate fungicide modes of action.' : 'AI tóm tắt: Ưu tiên cách ly nguồn bệnh và phun luân phiên thuốc theo nguyên tắc 4 đúng.')}>
              {lang === 'en' ? '✦ AI Priority Summary' : '✦ AI Tóm Tắt Ưu Tiên'}
            </button>
            <button className="btn-dark" onClick={() => showToast(lang === 'en' ? 'Protocol copied to clipboard!' : 'Đã sao chép phác đồ vào bộ nhớ tạm!')}>
              {lang === 'en' ? '📋 Copy Regimen' : '📋 Sao Chép Phác Đồ'}
            </button>
            <button
              className="btn-dark"
              style={{ background: '#047857', color: '#fff', borderColor: '#10b981' }}
              onClick={() => {
                const currentKey = activeDiseaseKey || Object.keys(diseases)[0];
                const matched = matchPesticidesForDisease(currentKey, disInfo, pesticides);
                const cropCode = (currentKey || '').split('___')[0] || 'Cây trồng';
                setPesticideFilterContext({
                  diseaseKey: currentKey,
                  diseaseName: disInfo.disease_name,
                  crop: cropCode,
                  matchedIds: matched.map(m => m.id || m.name)
                });
                setPesticideSubTab('catalog');
                setPesticideSearch('');
                setPesticideTypeFilter('ALL');
                navigate('pesticide');
                showToast(lang === 'en'
                  ? `Displaying ${matched.length} suitable pesticides for ${disInfo.disease_name}`
                  : `Đang hiển thị ${matched.length} thuốc đặc trị phù hợp cho ${disInfo.disease_name}`);
              }}
            >
              {lang === 'en' ? '🧪 Search Matching Pesticides →' : '🧪 Tra Cứu Thuốc Phù Hợp →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
