import React, { useState, useMemo } from 'react';
import { matchPesticidesForDisease } from '../constants/i18n';

const getSeverityMeta = (severity = '') => {
  const s = severity.toLowerCase();
  if (s.includes('nghiêm trọng') || s.includes('nguy kịch') || s.includes('critical')) {
    return { dot: '#ef4444', bg: 'rgba(239,68,68,0.14)', text: '#fca5a5', border: 'rgba(239,68,68,0.35)' };
  }
  if (s.includes('cao') || s.includes('nặng') || s.includes('high')) {
    return { dot: '#f97316', bg: 'rgba(249,115,22,0.14)', text: '#fdba74', border: 'rgba(249,115,22,0.35)' };
  }
  if (s.includes('trung bình') || s.includes('moderate') || s.includes('thấp') || s.includes('low')) {
    return { dot: '#eab308', bg: 'rgba(234,179,8,0.14)', text: '#fde047', border: 'rgba(234,179,8,0.35)' };
  }
  return { dot: '#10b981', bg: 'rgba(16,185,129,0.14)', text: '#6ee7b7', border: 'rgba(16,185,129,0.35)' };
};

const getPathogenGroup = (key = '', entry = {}) => {
  const txt = `${key} ${entry.pathogen || ''} ${entry.disease_name || ''}`.toLowerCase();
  if (txt.includes('healthy') || txt.includes('khỏe') || txt.includes('không có')) return 'HEALTHY';
  if (txt.includes('bacterial') || txt.includes('xanthomonas') || txt.includes('bạc lá') || txt.includes('vi khuẩn')) return 'BACTERIA';
  if (txt.includes('hispa') || txt.includes('sâu gai') || txt.includes('bọ cánh cứng')) return 'PEST';
  return 'FUNGAL';
};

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
  const [groupFilter, setGroupFilter] = useState('ALL');
  const diseaseKeys = Object.keys(diseases || {});

  const filteredKeys = useMemo(() => {
    if (groupFilter === 'ALL') return diseaseKeys;
    return diseaseKeys.filter((k) => getPathogenGroup(k, diseases[k]) === groupFilter);
  }, [diseaseKeys, diseases, groupFilter]);

  const selectedKey = (activeDiseaseKey && diseases[activeDiseaseKey])
    ? activeDiseaseKey
    : (filteredKeys[0] || diseaseKeys[0] || null);
  const disInfo = selectedKey ? diseases[selectedKey] : null;
  const sevMeta = getSeverityMeta(disInfo?.severity);

  const filterPills = [
    { id: 'ALL', label: lang === 'en' ? `All (${diseaseKeys.length})` : `Tất cả (${diseaseKeys.length})` },
    { id: 'FUNGAL', label: lang === 'en' ? 'Fungal' : 'Nấm' },
    { id: 'BACTERIA', label: lang === 'en' ? 'Bacteria' : 'Vi khuẩn' },
    { id: 'PEST', label: lang === 'en' ? 'Insect' : 'Sâu hại' },
    { id: 'HEALTHY', label: lang === 'en' ? 'Healthy' : 'Lá khỏe' },
  ];

  return (
    <div className="dark-card">
      <div className="tag-eyebrow">
        {lang === 'en' ? 'TREATMENT PROTOCOL CENTER' : 'TRUNG TÂM PHÁC ĐỒ ĐIỀU TRỊ'}
      </div>
      <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 6 }}>
        {lang === 'en' ? 'Rice Leaf Disease Management Protocols' : 'Phác đồ xử lý bệnh lá lúa'}
      </h2>
      <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 18 }}>
        {lang === 'en'
          ? 'Select any of the 9 standardized rice leaf conditions on the left to inspect symptoms, VAAS treatment regimens, and preventive measures.'
          : 'Chọn nhanh 1 trong 9 trạng thái lá lúa chuẩn hóa ở cột trái để xem phác đồ điều trị chuẩn VAAS và biện pháp phòng ngừa.'}
      </p>

      {diseaseKeys.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '56px 20px', background: 'rgba(255,255,255,0.02)', borderRadius: 16, border: '1px dashed var(--border-dark)' }}>
          <div style={{ fontSize: 44, marginBottom: 12 }}>📋</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-light)', marginBottom: 6 }}>
            {lang === 'en' ? 'No treatment protocols available' : 'Chưa có phác đồ điều trị'}
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 460, margin: '0 auto 20px' }}>
            {lang === 'en'
              ? 'No rice pathology dataset loaded. You can use AI Diagnosis to scan rice field images.'
              : 'Hệ thống chưa nạp dữ liệu bệnh học lúa. Bạn có thể sử dụng tính năng Chẩn Đoán AI để quét ảnh lá lúa hiện trường.'}
          </p>
          <button className="btn-neon" onClick={() => navigate('scanner')}>
            {lang === 'en' ? 'Go to AI Diagnosis →' : 'Đi đến Chẩn Đoán AI →'}
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 18, alignItems: 'start' }}>
          {/* Cột Trái: Bộ lọc tác nhân & Danh sách 9 bệnh */}
          <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-dark)', borderRadius: 16, padding: 14 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {filterPills.map((pill) => {
                const isAct = groupFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    onClick={() => setGroupFilter(pill.id)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: isAct ? 'rgba(31, 214, 117, 0.2)' : 'rgba(255,255,255,0.04)',
                      color: isAct ? 'var(--neon)' : 'var(--text-muted)',
                      border: `1px solid ${isAct ? 'var(--neon)' : 'rgba(255,255,255,0.08)'}`,
                    }}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filteredKeys.map((k) => {
                const item = diseases[k] || {};
                const isSelected = selectedKey === k;
                const itemSev = getSeverityMeta(item.severity);
                return (
                  <button
                    key={k}
                    onClick={() => setActiveDiseaseKey(k)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 12,
                      cursor: 'pointer',
                      background: isSelected ? 'rgba(31, 214, 117, 0.14)' : 'rgba(255,255,255,0.025)',
                      border: `1px solid ${isSelected ? 'var(--neon)' : 'rgba(255,255,255,0.07)'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: isSelected ? '#ffffff' : 'var(--text-light)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.disease_name || k}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.pathogen || k}
                      </div>
                    </div>
                    <span
                      title={item.severity || ''}
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: '50%',
                        background: itemSev.dot,
                        boxShadow: `0 0 8px ${itemSev.dot}`,
                        flexShrink: 0
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cột Phải: Chi tiết phác đồ điều trị */}
          {disInfo && (
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 18, padding: 22 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                <h3 style={{ fontSize: 22, fontWeight: 800, color: 'var(--neon)', margin: 0 }}>
                  {disInfo.disease_name}
                </h3>
                <span style={{ fontSize: 10.5, fontFamily: 'monospace', padding: '3px 8px', borderRadius: 6, background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)' }}>
                  {selectedKey}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                <span
                  className="pill-badge"
                  style={{ background: sevMeta.bg, color: sevMeta.text, border: `1px solid ${sevMeta.border}` }}
                >
                  {lang === 'en' ? 'Severity:' : 'Mức độ:'} {disInfo.severity}
                </span>
                <span className="pill-badge">
                  {lang === 'en' ? 'Spread:' : 'Lây lan:'} {disInfo.spread_speed}
                </span>
              </div>

              <div style={{ fontSize: 13, marginBottom: 14, color: 'var(--text-light)' }}>
                <strong>{lang === 'en' ? 'Pathogen:' : 'Tác nhân:'}</strong> {disInfo.pathogen}
              </div>

              <div style={{ background: 'rgba(0,0,0,0.25)', padding: 14, borderRadius: 12, marginBottom: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 8 }}>
                  {lang === 'en' ? 'Prescribed Treatment Regimen:' : 'Phác đồ thuốc điều trị:'}
                </div>
                <ul style={{ paddingLeft: 20, fontSize: 13, color: 'var(--text-light)', margin: 0 }}>
                  {disInfo.treatment?.map((t, i) => <li key={i} style={{ marginBottom: 5, lineHeight: 1.5 }}>{t}</li>)}
                </ul>
              </div>

              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20, lineHeight: 1.55 }}>
                <strong style={{ color: 'var(--text-light)' }}>{lang === 'en' ? 'Preventive Measures:' : 'Biện pháp phòng ngừa:'}</strong> {disInfo.prevention}
              </div>

              {/* Protocol Action Buttons */}
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 16 }}>
                <button className="btn-neon" onClick={() => showToast(lang === 'en' ? 'AI Priority: Isolate infected plants and alternate fungicide modes of action.' : 'AI tóm tắt: Ưu tiên cách ly nguồn bệnh và phun luân phiên thuốc theo nguyên tắc 4 đúng.')}>
                  {lang === 'en' ? '✦ AI Priority Summary' : '✦ AI Tóm Tắt Ưu Tiên'}
                </button>
                <button
                  className="btn-dark"
                  onClick={() => {
                    const regimenText = [
                      `${disInfo.disease_name}`,
                      `${lang === 'en' ? 'Severity:' : 'Mức độ:'} ${disInfo.severity} | ${lang === 'en' ? 'Pathogen:' : 'Tác nhân:'} ${disInfo.pathogen}`,
                      ...(disInfo.treatment || []).map((t, idx) => `${idx + 1}. ${t}`),
                      `${lang === 'en' ? 'Prevention:' : 'Phòng ngừa:'} ${disInfo.prevention}`
                    ].join('\n');
                    navigator.clipboard?.writeText(regimenText).catch(() => {});
                    showToast(lang === 'en' ? 'Protocol copied to clipboard!' : 'Đã sao chép phác đồ vào bộ nhớ tạm!');
                  }}
                >
                  {lang === 'en' ? '📋 Copy Regimen' : '📋 Sao Chép Phác Đồ'}
                </button>
                <button
                  className="btn-dark"
                  style={{ background: '#047857', color: '#fff', borderColor: '#10b981' }}
                  onClick={() => {
                    const currentKey = selectedKey || diseaseKeys[0];
                    const matched = matchPesticidesForDisease(currentKey, disInfo, pesticides);
                    const rawPrefix = (currentKey || '').split(/_{2,3}/)[0];
                    const cropCode = rawPrefix === 'Rice' ? 'Lúa' : (rawPrefix || 'Lúa');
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
      )}
    </div>
  );
}
