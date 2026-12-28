import React, { useState } from 'react';
import { resolvePesticideImage, handleProductImageError } from '../constants/productImages';
import DigitalPestMap from '../components/DigitalPestMap';

export default function PesticidePage({
  apiSeedLoading,
  fetchBackendMapZones,
  focusedMapZone,
  handleApiSeedMapZones,
  handleApiSeedPesticides,
  handleAskAIFromWeather,
  handleCreateMapZone,
  handleDeleteMapZone,
  handleOpenDosingCalculator,
  lang,
  mapRegion,
  mapSeverityFilter,
  mapZones,
  navigate,
  newMapZoneForm,
  pesticideFilterContext,
  pesticideSearch,
  pesticideSubTab,
  pesticideTypeFilter,
  pesticides,
  setMapRegion,
  setMapSeverityFilter,
  setNewMapZoneForm,
  setPesticideFilterContext,
  setPesticideSearch,
  setPesticideSubTab,
  setPesticideTypeFilter,
  setSelectedPesticideDetail,
  showToast,
}) {
  const basePestList = (pesticideFilterContext && Array.isArray(pesticideFilterContext.matchedIds))
    ? pesticides.filter(p => pesticideFilterContext.matchedIds.includes(p.id) || pesticideFilterContext.matchedIds.includes(p.name))
    : pesticides;

  const [pestCropFilter, setPestCropFilter] = useState('ALL');

  const filteredPest = basePestList.filter(p => {
    const q = (pesticideSearch || '').toLowerCase().trim();
    const qCompact = q.replace(/\s+/g, '');
    const normMatch = (val) => {
      const s = (val || '').toLowerCase();
      return s.includes(q) || s.replace(/\s+/g, '').includes(qCompact);
    };
    const matchQ = !q ||
      normMatch(p.name) ||
      normMatch(p.ingredient) ||
      normMatch(p.crops) ||
      normMatch(p.target);
    const matchType = pesticideTypeFilter === 'ALL' || p.type === pesticideTypeFilter;
    const cropsTxt = `${p.crops || ''} ${p.target || ''}`.toLowerCase();
    const matchCrop = pestCropFilter === 'ALL' ||
      (pestCropFilter === 'Lúa' && (cropsTxt.includes('lúa') || cropsTxt.includes('rice'))) ||
      (pestCropFilter === 'Ngô' && (cropsTxt.includes('ngô') || cropsTxt.includes('bắp') || cropsTxt.includes('corn'))) ||
      (pestCropFilter === 'Cà chua' && (cropsTxt.includes('cà chua') || cropsTxt.includes('tomato'))) ||
      (pestCropFilter === 'Táo' && (cropsTxt.includes('táo') || cropsTxt.includes('apple'))) ||
      (pestCropFilter === 'Nho' && (cropsTxt.includes('nho') || cropsTxt.includes('grape')));
    return matchQ && matchType && matchCrop;
  });

  const [mapCropFilter, setMapCropFilter] = useState('ALL');

  const getZoneCropKey = (z) => {
    const txt = `${z?.crop || ''} ${z?.disease || ''}`.toLowerCase();
    if (txt.includes('cà chua') || txt.includes('tomato')) return 'Cà chua';
    if (txt.includes('ngô') || txt.includes('bắp') || txt.includes('corn')) return 'Ngô';
    return 'Lúa';
  };

  const filteredMapZones = mapZones.filter(z => {
    const matchRegion = !mapRegion || mapRegion === 'Toàn quốc' || (z.region || '').toLowerCase().includes(mapRegion.toLowerCase()) || (z.province || '').toLowerCase().includes(mapRegion.toLowerCase());
    const matchSeverity = mapSeverityFilter === 'ALL' || (z.severity || '').toLowerCase() === mapSeverityFilter.toLowerCase();
    const matchCrop = mapCropFilter === 'ALL' || getZoneCropKey(z) === mapCropFilter;
    return matchRegion && matchSeverity && matchCrop;
  });

  return (
    <div className="cream-shell">
      {/* Header with Navigation & API Action */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 18 }}>
        <div>
          <div className="tag-eyebrow">
            {lang === 'en' ? 'PESTICIDES & DIGITAL PEST MAP' : 'THƯ VIỆN THUỐC BVTV & BẢN ĐỒ DỊCH TỄ SỐ'}
          </div>
          <h2 style={{ fontSize: 32, fontWeight: 800 }}>
            {pesticideSubTab === 'catalog'
              ? (lang === 'en' ? 'Pesticides & Plant Protection Catalog' : 'Tra cứu thuốc bảo vệ thực vật')
              : (lang === 'en' ? 'Digital Agricultural Pest & Disease Map' : 'Bản đồ số giám sát dịch bệnh cây trồng')}
          </h2>
        </div>

        {/* Sub-tab Switches & API Center Button */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            className={pesticideSubTab === 'catalog' ? 'btn-neon' : 'btn-dark'}
            onClick={() => setPesticideSubTab('catalog')}
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <span>🧪</span> {lang === 'en' ? 'Pesticide Catalog' : 'Danh Mục Thuốc'}
          </button>
          <button
            className={pesticideSubTab === 'map' ? 'btn-neon' : 'btn-dark'}
            onClick={() => setPesticideSubTab('map')}
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <span>🗺️</span> {lang === 'en' ? 'Pest Map Zones' : 'Bản Đồ Dịch Tễ'}
          </button>
          <button
            className="btn-dark"
            onClick={() => handleOpenDosingCalculator(null)}
            style={{
              background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
              color: '#ffffff',
              borderColor: '#92400e',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 800,
              boxShadow: '0 4px 14px rgba(217, 119, 6, 0.35)',
              textShadow: '0 1px 2px rgba(0, 0, 0, 0.25)'
            }}
            title={lang === 'en' ? 'Open pesticide dosing & tank mix calculator' : 'Mở máy tính tính liều lượng pha bình thuốc BVTV chính xác'}
          >
            <span>🧮</span> {lang === 'en' ? 'Tank Mix Calculator' : 'Máy Tính Pha Bình Thuốc'}
          </button>
        </div>
      </div>

      {/* ── SUB-TAB 1: DANH MỤC THUỐC BVTV ── */}
      {pesticideSubTab === 'catalog' && (
        <>
          {/* Active Regimen Filter Banner */}
          {pesticideFilterContext && (
            <div style={{
              background: '#ecfdf5',
              border: '1px solid #10b981',
              borderRadius: 14,
              padding: '14px 18px',
              marginBottom: 16,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: '#10b981',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18
                }}>
                  🎯
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#047857', textTransform: 'uppercase' }}>
                    {lang === 'en' ? 'FILTERED BY CLINICAL PROTOCOL' : 'ĐANG LỌC THEO PHÁC ĐỒ ĐIỀU TRỊ'}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: '#10241a' }}>
                    {pesticideFilterContext.diseaseName} ({pesticideFilterContext.crop})
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#059669', marginLeft: 8 }}>
                      — {filteredPest.length} {lang === 'en' ? 'prescribed products' : 'chế phẩm đặc trị phù hợp'}
                    </span>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button
                  className="btn-dark"
                  style={{ fontSize: 12, padding: '7px 14px' }}
                  onClick={() => navigate('recommend')}
                >
                  ← {lang === 'en' ? 'Back to Regimen' : 'Quay lại Phác Đồ'}
                </button>
                <button
                  className="btn-neon"
                  style={{ fontSize: 12, padding: '7px 14px' }}
                  onClick={() => setPesticideFilterContext(null)}
                >
                  ✕ {lang === 'en' ? `Clear Filter (View All ${pesticides.length})` : `Xem tất cả ${pesticides.length} thuốc`}
                </button>
              </div>
            </div>
          )}

          {/* Filter & Search Bar */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10, alignItems: 'center' }}>
            <input
              className="input-field"
              style={{ maxWidth: 320 }}
              placeholder={lang === 'en' ? "🔍 Search pesticide name, active ingredient..." : "🔍 Tìm tên thuốc, hoạt chất..."}
              value={pesticideSearch}
              onChange={(e) => setPesticideSearch(e.target.value)}
            />
            <button className={pesticideTypeFilter === 'ALL' ? 'btn-neon' : 'btn-dark'} onClick={() => setPesticideTypeFilter('ALL')}>
              {lang === 'en' ? 'All' : 'Tất cả'}
            </button>
            <button className={pesticideTypeFilter === 'THUỐC TRỪ NẤM' ? 'btn-neon' : 'btn-dark'} onClick={() => setPesticideTypeFilter('THUỐC TRỪ NẤM')}>
              {lang === 'en' ? 'Fungicides' : 'Trừ Nấm'}
            </button>
            <button className={pesticideTypeFilter === 'THUỐC TRỪ SÂU' ? 'btn-neon' : 'btn-dark'} onClick={() => setPesticideTypeFilter('THUỐC TRỪ SÂU')}>
              {lang === 'en' ? 'Insecticides' : 'Trừ Sâu (Sâu gai)'}
            </button>
            <button className={pesticideTypeFilter === 'THUỐC TRỪ VI KHUẨN' ? 'btn-neon' : 'btn-dark'} onClick={() => setPesticideTypeFilter('THUỐC TRỪ VI KHUẨN')}>
              {lang === 'en' ? 'Bactericides' : 'Trừ Vi Khuẩn'}
            </button>
            <button className={pesticideTypeFilter === 'THUỐC SINH HỌC' ? 'btn-neon' : 'btn-dark'} onClick={() => setPesticideTypeFilter('THUỐC SINH HỌC')}>
              {lang === 'en' ? 'Biopesticides' : 'Sinh Học'}
            </button>
          </div>

          {/* Crop Filter Bar */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18, alignItems: 'center' }}>
            {[
              { id: 'ALL', label: lang === 'en' ? `🌱 All Crops (${basePestList.length})` : `🌱 Tất cả cây (${basePestList.length})` },
              { id: 'Lúa', label: lang === 'en' ? '🌾 Rice' : '🌾 Lúa' },
              { id: 'Ngô', label: lang === 'en' ? '🌽 Corn' : '🌽 Ngô' },
              { id: 'Cà chua', label: lang === 'en' ? '🍅 Tomato' : '🍅 Cà chua' },
              { id: 'Táo', label: lang === 'en' ? '🍎 Apple' : '🍎 Táo' },
              { id: 'Nho', label: lang === 'en' ? '🍇 Grape' : '🍇 Nho' },
            ].map((cp) => (
              <button
                key={cp.id}
                className={pestCropFilter === cp.id ? 'btn-neon' : 'btn-dark'}
                style={{ padding: '6px 13px', fontSize: 12 }}
                onClick={() => setPestCropFilter(cp.id)}
              >
                {cp.label}
              </button>
            ))}
          </div>

          <div>
            <div>
              {filteredPest.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '56px 20px', background: '#fff', borderRadius: 16, border: '1px dashed var(--border-light)' }}>
                  <div style={{ fontSize: 44, marginBottom: 12 }}>🧪</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-dark)', marginBottom: 6 }}>
                    {pesticideFilterContext
                      ? (lang === 'en' ? 'No Matching Pesticides for this Protocol' : 'Chưa có thuốc trong danh mục cho phác đồ này')
                      : (lang === 'en' ? 'No Pesticides in Catalog' : 'Chưa có dữ liệu thuốc BVTV')}
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-dark-muted)', maxWidth: 440, margin: '0 auto 16px' }}>
                    {pesticideFilterContext
                      ? (lang === 'en'
                        ? 'No products matched the exact clinical criteria. You can clear the protocol filter to explore the full catalog.'
                        : 'Không tìm thấy thuốc đặc thù trong danh mục hiện tại. Bạn có thể bấm bỏ lọc để tra cứu toàn bộ danh mục thuốc.')
                      : (lang === 'en'
                        ? 'The pesticide catalog is empty. You can automatically seed 60 BVTV formulations via the API button below.'
                        : 'Danh mục thuốc bảo vệ thực vật hiện chưa có dữ liệu. Bạn có thể nạp ngay 60 thuốc BVTV chuẩn Cục BVTV qua API bên dưới.')}
                  </p>
                  {pesticideFilterContext ? (
                    <button className="btn-neon" onClick={() => setPesticideFilterContext(null)}>
                      {lang === 'en' ? '✕ Clear Protocol Filter' : '✕ Bỏ Lọc Để Xem Tất Cả Thuốc'}
                    </button>
                  ) : (
                    <button className="btn-neon" onClick={handleApiSeedPesticides} disabled={apiSeedLoading}>
                      {apiSeedLoading ? (lang === 'en' ? 'Seeding via API...' : 'Đang nạp qua API...') : (lang === 'en' ? '⚡ Seed 60 BVTV Formulations via API' : '⚡ Nạp 60 Thuốc BVTV qua API')}
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
                  {filteredPest.map(item => {
                    const imgUrl = resolvePesticideImage(item.name, item.image_url);
                    return (
                    <div key={item.id} className="cream-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
                          <span className="pill-badge" style={{ background: '#f0f0eb', color: 'var(--text-dark)' }}>
                            {item.type === 'THUỐC TRỪ NẤM' ? (lang === 'en' ? 'FUNGICIDE' : 'THUỐC TRỪ NẤM')
                              : item.type === 'THUỐC TRỪ SÂU' ? (lang === 'en' ? 'INSECTICIDE' : 'THUỐC TRỪ SÂU')
                              : item.type === 'THUỐC TRỪ VI KHUẨN' ? (lang === 'en' ? 'BACTERICIDE' : 'THUỐC TRỪ VI KHUẨN')
                              : item.type === 'THUỐC SINH HỌC' ? (lang === 'en' ? 'BIOPESTICIDE' : 'THUỐC SINH HỌC')
                              : item.type}
                          </span>
                          {pesticideFilterContext && (
                            <span className="pill-badge" style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', fontWeight: 700 }}>
                              ✓ {lang === 'en' ? 'Prescribed Regimen' : 'Phù Hợp Phác Đồ'}
                            </span>
                          )}
                        </div>
                        {imgUrl && (
                          <div
                            style={{
                              height: 140,
                              borderRadius: 12,
                              background: '#ffffff',
                              border: '1px solid #e2e8f0',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: 8,
                              marginBottom: 10,
                              overflow: 'hidden',
                            }}
                          >
                            <img
                              src={imgUrl}
                              alt={item.name}
                              loading="lazy"
                              onError={(e) => handleProductImageError(e, item.name)}
                              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
                            />
                          </div>
                        )}
                        <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 2 }}>{item.name}</h3>
                        <div style={{ fontSize: 12, color: '#0d8a4e', fontWeight: 600, marginBottom: 6 }}>{item.ingredient}</div>
                        <p style={{ fontSize: 12, color: 'var(--text-dark-muted)', marginBottom: 10 }}>{item.desc}</p>
                        <div style={{ fontSize: 11, color: 'var(--text-dark-muted)', marginBottom: 4 }}>
                          <strong>{lang === 'en' ? 'Crops:' : 'Cây trồng:'}</strong> {item.crops} · <strong>{lang === 'en' ? 'Pre-harvest interval:' : 'Cách ly:'}</strong> {item.isolation}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-dark-muted)', marginBottom: 12 }}>
                          <strong>{lang === 'en' ? 'Target pests:' : 'Đặc trị:'}</strong> {item.target}
                        </div>
                      </div>
                      <div>
                        <button
                          className="btn-dark"
                          style={{
                            padding: '6px 14px',
                            fontSize: 11.5,
                            background: '#102a1e',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6
                          }}
                          onClick={() => setSelectedPesticideDetail(imgUrl ? { ...item, image_url: imgUrl } : item)}
                          title={lang === 'en' ? `View detailed introduction & guidelines for ${item.name}` : `Xem giới thiệu chi tiết về thuốc ${item.name}`}
                        >
                          <span>🔍</span> {lang === 'en' ? 'Details' : 'Chi tiết'}
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── SUB-TAB 2: BẢN ĐỒ SỐ DỊCH HẠI NÔNG NGHIỆP ── */}
      {pesticideSubTab === 'map' && (
        <>
          {/* Region & Severity Filters */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className="input-field"
                style={{ width: 250 }}
                value={mapRegion}
                onChange={(e) => {
                  setMapRegion(e.target.value);
                  fetchBackendMapZones(e.target.value);
                }}
              >
                <option value="Toàn quốc">{lang === 'en' ? '📍 Nationwide (All Zones)' : '📍 Toàn quốc (Tất cả vùng)'}</option>
                <option value="Đồng bằng sông Cửu Long">{lang === 'en' ? '🌾 Mekong Delta (ĐBSCL)' : '🌾 Đồng bằng sông Cửu Long (7 tỉnh)'}</option>
                <option value="Tây Nguyên">{lang === 'en' ? '🌾 Central Highlands (Tây Nguyên)' : '🌾 Tây Nguyên (4 tỉnh)'}</option>
                <option value="Đông Nam Bộ">{lang === 'en' ? '🌾 Southeast Region' : '🌾 Đông Nam Bộ (Đồng Nai, Bình Phước)'}</option>
                <option value="Duyên hải Nam Trung Bộ">{lang === 'en' ? '🌾 South Central Coast' : '🌾 Duyên hải Nam Trung Bộ (Bình Thuận, Ninh Thuận)'}</option>
                <option value="Bắc Trung Bộ">{lang === 'en' ? '🌾 North Central Coast' : '🌾 Bắc Trung Bộ (Thanh Hóa, Nghệ An)'}</option>
                <option value="Đồng bằng Bắc Bộ">{lang === 'en' ? '🌱 Red River Delta (Bắc Bộ)' : '🌱 Đồng bằng Bắc Bộ (Hải Dương, Thái Bình)'}</option>
                <option value="Trung du & Miền núi phía Bắc">{lang === 'en' ? '⛰️ Northern Midlands & Mountains' : '⛰️ Trung du & Miền núi phía Bắc (Sơn La, Bắc Giang)'}</option>
              </select>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  { id: 'ALL', label: lang === 'en' ? '🌱 All Crops' : '🌱 Tất cả cây' },
                  { id: 'Lúa', label: lang === 'en' ? '🌾 Rice' : '🌾 Lúa' },
                  { id: 'Ngô', label: lang === 'en' ? '🌽 Corn' : '🌽 Ngô' },
                  { id: 'Cà chua', label: lang === 'en' ? '🍅 Tomato' : '🍅 Cà chua' },
                ].map((cp) => (
                  <button
                    key={cp.id}
                    className={mapCropFilter === cp.id ? 'btn-neon' : 'btn-dark'}
                    style={{ padding: '6px 12px', fontSize: 11 }}
                    onClick={() => setMapCropFilter(cp.id)}
                  >
                    {cp.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button className={mapSeverityFilter === 'ALL' ? 'btn-neon' : 'btn-dark'} style={{ padding: '6px 12px', fontSize: 11 }} onClick={() => setMapSeverityFilter('ALL')}>
                  {lang === 'en' ? 'All Risks' : 'Tất cả mức độ'}
                </button>
                <button className={mapSeverityFilter === 'Cảnh báo' ? 'btn-neon' : 'btn-dark'} style={{ padding: '6px 12px', fontSize: 11 }} onClick={() => setMapSeverityFilter('Cảnh báo')}>
                  🔴 {lang === 'en' ? 'Alert' : 'Cảnh báo'}
                </button>
                <button className={mapSeverityFilter === 'Cao' ? 'btn-neon' : 'btn-dark'} style={{ padding: '6px 12px', fontSize: 11 }} onClick={() => setMapSeverityFilter('Cao')}>
                  🟠 {lang === 'en' ? 'High' : 'Mức cao'}
                </button>
                <button className={mapSeverityFilter === 'Trung bình' ? 'btn-neon' : 'btn-dark'} style={{ padding: '6px 12px', fontSize: 11 }} onClick={() => setMapSeverityFilter('Trung bình')}>
                  🟡 {lang === 'en' ? 'Medium' : 'Trung bình'}
                </button>
                <button className={mapSeverityFilter === 'Thấp' ? 'btn-neon' : 'btn-dark'} style={{ padding: '6px 12px', fontSize: 11 }} onClick={() => setMapSeverityFilter('Thấp')}>
                  🟢 {lang === 'en' ? 'Low' : 'Thấp'}
                </button>
              </div>
            </div>

            <button className="btn-neon" onClick={handleApiSeedMapZones} disabled={apiSeedLoading}>
              {apiSeedLoading ? (lang === 'en' ? 'Seeding Map...' : 'Đang nạp dữ liệu...') : (lang === 'en' ? '⚡ Seed 27 Zones via API' : '⚡ Nạp 27 Vùng Dịch Hại (Seed API)')}
            </button>
          </div>

          {/* ── HYBRID LEAFLET GIS & OPEN-METEO WEATHER AI ENGINE ── */}
          <div style={{ marginBottom: 22 }}>
            <DigitalPestMap
              zones={filteredMapZones}
              selectedRegion={mapRegion}
              focusedZone={focusedMapZone}
              lang={lang}
              onAskAI={handleAskAIFromWeather}
              onLookupPesticide={(pestName) => {
                const cleanLookup = (pestName || '').split(/[+(]/)[0].trim();
                setPesticideSubTab('catalog');
                setPesticideSearch(cleanLookup || '');
                setPesticideTypeFilter('ALL');
                setPesticideFilterContext(null);
                showToast(lang === 'en' ? `Searching catalog for ${cleanLookup || pestName}...` : `Đang tra cứu thuốc ${cleanLookup || pestName}...`);
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, alignItems: 'start' }}>
            {/* Zone Cards Grid */}
            <div>
              {filteredMapZones.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '56px 20px', background: '#fff', borderRadius: 16, border: '1px dashed var(--border-light)' }}>
                  <div style={{ fontSize: 44, marginBottom: 12 }}>🗺️</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-dark)', marginBottom: 6 }}>
                    {lang === 'en' ? 'No Map Zones Found' : 'Chưa có điểm quan trắc dịch hại nào trong khu vực này'}
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-dark-muted)', maxWidth: 460, margin: '0 auto 16px' }}>
                    {lang === 'en'
                      ? 'Click the button below to load 7 key agricultural provinces of Vietnam (Dong Thap, An Giang, Lam Dong, Dak Lak, etc.) via the backend API.'
                      : 'Nhấn nút nạp dữ liệu bên dưới để tự động tải 7 tỉnh nông nghiệp trọng điểm Việt Nam (Đồng Tháp, An Giang, Lâm Đồng, Đắk Lắk, Tiền Giang,...) qua API.'}
                  </p>
                  <button className="btn-neon" onClick={handleApiSeedMapZones} disabled={apiSeedLoading}>
                    {lang === 'en' ? '⚡ Seed 7 Zones via API' : '⚡ Nạp 7 Vùng Dịch Tễ Mẫu qua API'}
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
                  {filteredMapZones.map(zone => {
                    const sevLower = (zone.severity || '').toLowerCase();
                    const sevClass = sevLower.includes('cảnh báo') ? 'alert' : (sevLower.includes('cao') ? 'high' : (sevLower.includes('trung bình') ? 'medium' : 'low'));
                    return (
                      <div key={zone.id || `${zone.province}-${zone.lat}`} className="cream-card" style={{ position: 'relative' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                          <div>
                            <span className="pill-badge" style={{ background: '#f0f0eb', color: '#102a1e', fontWeight: 700 }}>
                              {zone.region}
                            </span>
                            <h3 style={{ fontSize: 20, fontWeight: 800, marginTop: 4, marginBottom: 2 }}>{zone.province}</h3>
                          </div>
                          <span className={`severity-pill ${sevClass}`}>
                            {zone.severity}
                          </span>
                        </div>

                        <div style={{ fontSize: 12, color: 'var(--text-dark-muted)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>📍 Tọa độ GPS:</span>
                          <strong style={{ color: '#0d8a4e', fontFamily: 'monospace' }}>{zone.lat?.toFixed ? zone.lat.toFixed(4) : zone.lat}, {zone.lng?.toFixed ? zone.lng.toFixed(4) : zone.lng}</strong>
                        </div>

                        <div style={{ background: '#fbfbf7', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--border-light)', marginBottom: 12, fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <div>
                            <strong>
                              {getZoneCropKey(zone) === 'Cà chua' ? '🍅' : getZoneCropKey(zone) === 'Ngô' ? '🌽' : '🌾'}{' '}
                              {lang === 'en' ? 'Crop:' : 'Cây trồng:'}
                            </strong>{' '}
                            {zone.crop}
                          </div>
                          <div><strong>🐛 {lang === 'en' ? 'Prevalent Disease:' : 'Dịch bệnh:'}</strong> <span style={{ color: '#b91c1c', fontWeight: 600 }}>{zone.disease}</span></div>
                          <div><strong>📐 {lang === 'en' ? 'Affected Area:' : 'Diện tích nhiễm:'}</strong> {zone.affected_area_ha} ha</div>
                          <div><strong>🧪 {lang === 'en' ? 'Pesticide:' : 'Thuốc khuyến cáo:'}</strong> <span style={{ color: '#047857', fontWeight: 600 }}>{zone.recommended_pesticide || 'Đang cập nhật'}</span></div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: 11, color: '#059669', background: '#ecfdf5', padding: '3px 8px', borderRadius: 6, fontWeight: 600 }}>
                            ⏱️ {zone.status || 'Đang theo dõi'}
                          </span>
                          {zone.id && (
                            <button
                              className="btn-dark"
                              style={{ padding: '4px 8px', fontSize: 10, background: '#fee2e2', color: '#b91c1c', borderColor: '#fca5a5' }}
                              onClick={() => handleDeleteMapZone(zone.id)}
                            >
                              ✕ {lang === 'en' ? 'Remove' : 'Xóa điểm'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sidebar: Add Zone Form via API */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="cream-card">
                <div className="tag-eyebrow">
                  {lang === 'en' ? 'ADD PEST ZONE VIA API' : 'THÊM ĐIỂM DỊCH BỆNH MỚI (API)'}
                </div>
                <form onSubmit={handleCreateMapZone} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input className="input-field" placeholder={lang === 'en' ? "Province / Location" : "Tỉnh / Thành phố (VD: Cần Thơ)"} value={newMapZoneForm.province} onChange={(e) => setNewMapZoneForm({ ...newMapZoneForm, province: e.target.value })} required />
                  <select className="input-field" value={newMapZoneForm.region} onChange={(e) => setNewMapZoneForm({ ...newMapZoneForm, region: e.target.value })}>
                    <option value="Đồng bằng sông Cửu Long">Đồng bằng sông Cửu Long</option>
                    <option value="Tây Nguyên">Tây Nguyên</option>
                    <option value="Đồng bằng Bắc Bộ">Đồng bằng Bắc Bộ</option>
                    <option value="Trung du & Miền núi phía Bắc">Trung du & Miền núi phía Bắc</option>
                    <option value="Duyên hải Nam Trung Bộ">Duyên hải Nam Trung Bộ</option>
                  </select>
                  <input className="input-field" placeholder={lang === 'en' ? "Target crop" : "Cây trồng (VD: Lúa ST25)"} value={newMapZoneForm.crop} onChange={(e) => setNewMapZoneForm({ ...newMapZoneForm, crop: e.target.value })} required />
                  <input className="input-field" placeholder={lang === 'en' ? "Disease name" : "Tên dịch bệnh (VD: Đạo ôn lá lúa)"} value={newMapZoneForm.disease} onChange={(e) => setNewMapZoneForm({ ...newMapZoneForm, disease: e.target.value })} required />
                  <select className="input-field" value={newMapZoneForm.severity} onChange={(e) => setNewMapZoneForm({ ...newMapZoneForm, severity: e.target.value })}>
                    <option value="Cảnh báo">🔴 Cảnh báo (Alert)</option>
                    <option value="Cao">🟠 Mức độ cao (High)</option>
                    <option value="Trung bình">🟡 Trung bình (Medium)</option>
                    <option value="Thấp">🟢 Mức độ thấp (Low)</option>
                  </select>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <input className="input-field" type="number" step="0.0001" placeholder="Vĩ độ (Lat: 10.04)" value={newMapZoneForm.lat} onChange={(e) => setNewMapZoneForm({ ...newMapZoneForm, lat: e.target.value })} />
                    <input className="input-field" type="number" step="0.0001" placeholder="Kinh độ (Lng: 105.78)" value={newMapZoneForm.lng} onChange={(e) => setNewMapZoneForm({ ...newMapZoneForm, lng: e.target.value })} />
                  </div>
                  <input className="input-field" type="number" placeholder={lang === 'en' ? "Affected area (ha)" : "Diện tích nhiễm (ha)"} value={newMapZoneForm.affected_area_ha} onChange={(e) => setNewMapZoneForm({ ...newMapZoneForm, affected_area_ha: e.target.value })} />
                  <input className="input-field" placeholder={lang === 'en' ? "Recommended pesticide" : "Thuốc đặc trị (VD: Beam 75 WP)"} value={newMapZoneForm.recommended_pesticide} onChange={(e) => setNewMapZoneForm({ ...newMapZoneForm, recommended_pesticide: e.target.value })} />
                  <button type="submit" className="btn-neon" style={{ marginTop: 4 }}>
                    {lang === 'en' ? '+ Add Zone (POST /api/map/zones)' : '+ Thêm Điểm Giám Sát (Gửi API)'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
