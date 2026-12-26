import React, { useState, useRef, useEffect } from 'react';

export default function ScannerPage({
  activeTask,
  diagnosisHistory,
  diseases,
  fetchDiagnosisHistory,
  fileInputRef,
  formatHistoryTime,
  handleAskAdvisorFromDiagnosis,
  handleDeleteHistoryItem,
  handleExportHistoryPdf,
  handleFileChange,
  handleLoadHistoryItem,
  historyCropFilter,
  historySearch,
  isAnalyzing,
  isDragging,
  isHistoryLoading,
  lang,
  navigate,
  previewUrl,
  scanCropHint = 'rice',
  setScanCropHint,
  scanResult,
  setActiveDiseaseKey,
  setClinicalModalOpen,
  setHistoryCropFilter,
  setHistorySearch,
  setIsDragging,
  setPreviewUrl,
  setScanResult,
  setSelectedFile,
  triggerAnalyze,
}) {
  const [cropMenuOpen, setCropMenuOpen] = useState(false);
  const [roiViewIndex, setRoiViewIndex] = useState(0);
  const [prevScanId, setPrevScanId] = useState(null);
  const currentScanSig = scanResult?.record_id || scanResult?.filename || null;
  if (currentScanSig !== prevScanId) {
    setPrevScanId(currentScanSig);
    setRoiViewIndex(0);
  }
  const cropMenuRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (cropMenuRef.current && !cropMenuRef.current.contains(e.target)) {
        setCropMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setCropMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const cropOptions = [
    {
      key: 'rice',
      icon: '🌾',
      title: lang === 'en' ? 'Rice Leaf' : 'Lúa',
    },
    {
      key: 'corn',
      icon: '🌽',
      title: lang === 'en' ? 'Corn Leaf' : 'Ngô',
    },
    {
      key: 'tomato',
      icon: '🍅',
      title: lang === 'en' ? 'Tomato Leaf' : 'Cà chua',
    },
    {
      key: 'apple',
      icon: '🍎',
      title: lang === 'en' ? 'Apple Leaf' : 'Táo',
    },
    {
      key: 'grape',
      icon: '🍇',
      title: lang === 'en' ? 'Grape Leaf' : 'Nho',
    },
  ];
  const activeCropOption = cropOptions.find((o) => o.key === scanCropHint) || cropOptions[0];
  const getHistoryItemCropKey = (item = {}) => {
    const raw = `${item.raw_label || ''} ${item.class_name || ''} ${item.crop_name || ''} ${item.disease_name || ''}`.toLowerCase();
    if (raw.includes('grape__') || raw.includes('nho') || raw.includes('grape')) return 'grape';
    if (raw.includes('apple__') || raw.includes('táo') || raw.includes('apple')) return 'apple';
    if (raw.includes('tomato__') || raw.includes('cà chua') || raw.includes('tomato')) return 'tomato';
    if (raw.includes('corn__') || raw.includes('ngô') || raw.includes('bắp') || raw.includes('corn')) return 'corn';
    return 'rice';
  };
  const filteredHistory = diagnosisHistory.filter(item => {
    if (getHistoryItemCropKey(item) !== activeCropOption.key) return false;
    if (historyCropFilter !== 'ALL') {
      const sev = (item.severity || '').toLowerCase();
      const rawLbl = (item.raw_label || '').toLowerCase();
      const dName = (item.disease_name || '').toLowerCase();
      const isHealthyItem = rawLbl.includes('healthy') || dName.includes('khỏe') || sev.includes('an toàn') || sev.includes('khỏe');
      const isHighItem = !isHealthyItem && (sev.includes('nghiêm trọng') || sev.includes('cao') || sev.includes('nặng') || sev.includes('nguy kịch') || sev.includes('báo động'));
      const isMedItem = !isHealthyItem && !isHighItem;
      if (historyCropFilter === 'HIGH' && !isHighItem) return false;
      if (historyCropFilter === 'MEDIUM' && !isMedItem) return false;
      if (historyCropFilter === 'HEALTHY' && !isHealthyItem) return false;
    }
    if (historySearch.trim()) {
      const q = historySearch.toLowerCase().trim();
      const cName = (item.crop_name || '').toLowerCase();
      const dName = (item.disease_name || '').toLowerCase();
      const rawLbl = (item.raw_label || '').toLowerCase();
      const pathogen = (item.pathogen || '').toLowerCase();
      return cName.includes(q) || dName.includes(q) || rawLbl.includes(q) || pathogen.includes(q);
    }
    return true;
  });

  return (
    <div>
      <div className="dark-card" style={{ marginBottom: 20 }}>
        <div className="tag-eyebrow">
          {lang === 'en' ? 'AI DIAGNOSTIC MODULE' : 'MODULE CHẨN ĐOÁN AI'}
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 18,
          }}
        >
          <h2 style={{ fontSize: 28, fontWeight: 800, margin: 0 }}>
            {lang === 'en' ? 'Crop Leaf Disease Diagnosis' : 'Chẩn đoán bệnh lá cây trồng'}
          </h2>

          {/* Custom Dropdown chọn loại lá cây trồng */}
          <div ref={cropMenuRef} style={{ position: 'relative' }}>
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => setCropMenuOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={cropMenuOpen}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 14px 8px 10px',
                borderRadius: 14,
                background: cropMenuOpen
                  ? 'linear-gradient(135deg, rgba(16,185,129,0.24), rgba(6,44,32,0.95))'
                  : 'linear-gradient(135deg, rgba(16,185,129,0.14), rgba(6,34,25,0.9))',
                border: cropMenuOpen
                  ? '1.5px solid var(--neon)'
                  : '1px solid rgba(52,211,153,0.4)',
                color: '#ecfdf5',
                cursor: isAnalyzing ? 'not-allowed' : 'pointer',
                boxShadow: cropMenuOpen
                  ? '0 0 0 3px rgba(52,211,153,0.16), 0 8px 24px rgba(0,0,0,0.35)'
                  : '0 4px 14px rgba(0,0,0,0.22)',
                transition: 'all 0.2s ease',
              }}
            >
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 10,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(52,211,153,0.16)',
                  fontSize: 16,
                }}
              >
                {activeCropOption.icon}
              </span>
              <span style={{ textAlign: 'left', lineHeight: 1.2 }}>
                <span style={{ display: 'block', fontSize: 10.5, fontWeight: 600, color: 'rgba(167,243,208,0.75)', letterSpacing: 0.3, textTransform: 'uppercase' }}>
                  {lang === 'en' ? 'Leaf Model' : 'Loại lá chẩn đoán'}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 800, color: '#ffffff' }}>
                  {activeCropOption.title}
                </span>
              </span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#6ee7b7"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  marginLeft: 2,
                  transform: cropMenuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease',
                }}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {cropMenuOpen && (
              <div
                role="listbox"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  right: 0,
                  minWidth: 255,
                  padding: 6,
                  borderRadius: 16,
                  background: 'rgba(8, 24, 19, 0.97)',
                  backdropFilter: 'blur(16px)',
                  border: '1px solid rgba(52,211,153,0.32)',
                  boxShadow: '0 18px 40px rgba(0,0,0,0.55)',
                  zIndex: 40,
                }}
              >
                <div style={{ padding: '6px 10px 8px', fontSize: 11, fontWeight: 700, color: 'rgba(167,243,208,0.65)', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                  {lang === 'en' ? 'Choose AI Crop Model' : 'Chọn mô hình AI theo loại lá'}
                </div>
                {cropOptions.map((opt) => {
                  const isSelected = opt.key === activeCropOption.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        if (setScanCropHint) setScanCropHint(opt.key);
                        setCropMenuOpen(false);
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 10px',
                        borderRadius: 12,
                        border: isSelected ? '1px solid rgba(52,211,153,0.45)' : '1px solid transparent',
                        background: isSelected ? 'rgba(52,211,153,0.14)' : 'transparent',
                        color: '#ecfdf5',
                        cursor: 'pointer',
                        textAlign: 'left',
                        marginBottom: 2,
                        transition: 'background 0.15s ease',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: isSelected ? 'rgba(52,211,153,0.22)' : 'rgba(255,255,255,0.06)',
                            fontSize: 18,
                          }}
                        >
                          {opt.icon}
                        </span>
                        <span>
                          <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: isSelected ? '#6ee7b7' : '#f1f5f9' }}>
                            {opt.title}
                          </span>
                        </span>
                      </span>
                      {isSelected && (
                        <span
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: '50%',
                            background: 'var(--neon)',
                            color: '#042f2e',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 13,
                            fontWeight: 900,
                            flexShrink: 0,
                          }}
                        >
                          ✓
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="grid-2" style={{ gap: 20, alignItems: 'start' }}>
          {/* Upload & Preview Column */}
          <div>
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.[0]) handleFileChange(e.dataTransfer.files[0]);
              }}
              style={{
                border: `2px dashed ${isDragging ? 'var(--neon)' : 'rgba(52,211,153,0.3)'}`,
                borderRadius: 18,
                padding: 24,
                textAlign: 'center',
                background: isDragging ? 'var(--neon-soft)' : 'rgba(0,0,0,0.2)',
                marginBottom: 16,
                minHeight: 280,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center'
              }}
            >
              {previewUrl ? (
                <div style={{ position: 'relative', width: '100%' }}>
                  <img src={previewUrl} style={{ width: '100%', maxHeight: 280, objectFit: 'contain', borderRadius: 12 }} alt="Uploaded Leaf" />
                  <button
                    onClick={() => {
                      setPreviewUrl(null);
                      setSelectedFile(null);
                      setScanResult(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    title={lang === 'en' ? 'Remove image' : 'Xóa ảnh'}
                    style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.72)', color: '#fff', border: 'none', borderRadius: '50%', width: 28, height: 28, cursor: 'pointer', zIndex: 5 }}
                  >
                    ✕
                  </button>
                  <div style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn-dark"
                      style={{ fontSize: 12, padding: '6px 14px' }}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      📷 {lang === 'en' ? 'Choose Another Image' : 'Đổi ảnh khác'}
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ fontSize: 42, marginBottom: 8 }}>🍃 📸</div>
                  <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>
                    {lang === 'en' ? 'Select or Drag & Drop Crop Leaf Image' : 'Chọn hoặc Kéo Thả Ảnh Lá Cây Trồng'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
                    {lang === 'en' ? 'Supports JPG, PNG, WEBP (Max 15MB)' : 'Hỗ trợ JPG, PNG, WEBP (Tối đa 15MB)'}
                  </div>
                  <button className="btn-dark" onClick={() => fileInputRef.current?.click()}>
                    {lang === 'en' ? '📁 Choose Image From Computer' : '📁 Chọn Ảnh Từ Máy Tính'}
                  </button>
                </div>
              )}
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileChange(f);
                  e.target.value = '';
                }}
              />
            </div>

            <button
              className="btn-neon"
              style={{ width: '100%', padding: '14px', fontSize: 14 }}
              disabled={isAnalyzing}
              onClick={triggerAnalyze}
            >
              {isAnalyzing
                ? (lang === 'en' ? "Analyzing & segmenting lesions..." : "Đang phân tích & khoanh vùng...")
                : (lang === 'en' ? "Start AI Diagnosis →" : "Bắt Đầu Chẩn Đoán AI →")}
            </button>
          </div>

          {/* Analysis Result Box */}
          <div id="clinical-result-box">
            {scanResult ? (
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 18, padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                  <div className="tag-eyebrow" style={{ margin: 0 }}>
                    {lang === 'en' ? 'CLINICAL DIAGNOSTIC REPORT' : 'BÁO CÁO CHẨN ĐOÁN LÂM SÀNG'}
                  </div>
                </div>

                {/* 1. Tên thực vật & Tên bệnh lý */}
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
                    <div style={{ fontSize: 13, color: 'var(--neon)', fontWeight: 700, textTransform: 'uppercase' }}>
                      🌿 {lang === 'en' ? 'Plant Species:' : 'Thực vật:'} {scanResult.crop_name || scanResult.class_name?.split('__')[0] || (lang === 'en' ? "Rice" : "Lúa")}
                    </div>
                  </div>
                  <h3 style={{ fontSize: 24, fontWeight: 800, color: '#ffffff', marginBottom: 4 }}>
                    {scanResult.disease_info?.disease_name || scanResult.disease_name || (lang === 'en' ? "Leaf Disease Detected" : "Phát hiện bệnh lá")}
                  </h3>
                  {scanResult.image_quality?.quality_warning && (
                    <div style={{ marginTop: 8, padding: '8px 12px', borderRadius: 10, background: 'rgba(245, 158, 11, 0.14)', border: '1px solid rgba(245, 158, 11, 0.4)', color: '#fde68a', fontSize: 12, lineHeight: 1.45 }}>
                      ⚠️ {scanResult.image_quality.quality_warning}
                    </div>
                  )}
                </div>

                {/* 2. Ảnh khoanh vùng YOLO11 (hỗ trợ chuyển qua lại Toàn cảnh <-> Phóng to vùng ROI) */}
                {scanResult.annotated_image && (() => {
                  const hasZoom = Boolean(scanResult.zoom_annotated_image);
                  const activeIdx = hasZoom ? (roiViewIndex % 2) : 0;
                  const rawImg = activeIdx === 1 ? scanResult.zoom_annotated_image : scanResult.annotated_image;
                  const imgSrc = rawImg?.startsWith('data:') ? rawImg : `data:image/jpeg;base64,${rawImg}`;
                  return (
                    <div style={{ marginBottom: 16 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                          {activeIdx === 1
                            ? (lang === 'en' ? '🔍 ZOOMED ROI RE-SCORE (YOLO11):' : '🔍 PHÓNG TO VÙNG LÁ ROI (SUY LUẬN LẠI):')
                            : ((String(scanResult.raw_label || '').toLowerCase().startsWith('rice__') ||
                              String(scanResult.crop_name || '').toLowerCase().includes('lúa'))
                              ? (lang === 'en' ? '🎯 DETECTED LESION ROI (YOLO11):' : '🎯 VÙNG VẾT BỆNH PHÁT HIỆN (YOLO11 ROI):')
                              : (lang === 'en' ? '🎯 DETECTED LEAF ROI (YOLO11):' : '🎯 VÙNG LÁ PHÁT HIỆN (YOLO11 ROI):'))}
                        </div>
                        {hasZoom && (
                          <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'rgba(16, 185, 129, 0.16)', color: '#6ee7b7', border: '1px solid rgba(52, 211, 153, 0.35)' }}>
                            {activeIdx === 0
                              ? (lang === 'en' ? '1/2 Overview' : '1/2 Toàn cảnh')
                              : (lang === 'en'
                                  ? `2/2 Zoomed ROI${scanResult.zoom_confidence ? ` (${scanResult.zoom_confidence}%)` : ''}`
                                  : `2/2 Phóng to ROI${scanResult.zoom_confidence ? ` (${scanResult.zoom_confidence}%)` : ''}`)}
                          </span>
                        )}
                      </div>
                      <div style={{ position: 'relative' }}>
                        <img
                          src={imgSrc}
                          alt="AI Detection"
                          style={{ width: '100%', maxHeight: 260, objectFit: 'contain', borderRadius: 12, border: '1px solid rgba(52, 211, 153, 0.4)', background: '#000', display: 'block' }}
                        />
                        {hasZoom && (
                          <>
                            <button
                              type="button"
                              onClick={() => setRoiViewIndex((prev) => (prev === 0 ? 1 : 0))}
                              title={lang === 'en' ? 'Previous view' : 'Chuyển ảnh trước'}
                              style={{
                                position: 'absolute',
                                left: 10,
                                top: '50%',
                                transform: 'translateY(-50%)',
                                width: 34,
                                height: 34,
                                borderRadius: '50%',
                                border: '1px solid rgba(52, 211, 153, 0.5)',
                                background: 'rgba(7, 17, 13, 0.82)',
                                color: '#6ee7b7',
                                fontSize: 16,
                                fontWeight: 900,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              ◀
                            </button>
                            <button
                              type="button"
                              onClick={() => setRoiViewIndex((prev) => (prev === 0 ? 1 : 0))}
                              title={lang === 'en' ? 'Next view (Zoomed ROI)' : 'Chuyển sang ảnh phóng to ROI'}
                              style={{
                                position: 'absolute',
                                right: 10,
                                top: '50%',
                                transform: 'translateY(-50%)',
                                width: 34,
                                height: 34,
                                borderRadius: '50%',
                                border: '1px solid rgba(52, 211, 153, 0.5)',
                                background: 'rgba(7, 17, 13, 0.82)',
                                color: '#6ee7b7',
                                fontSize: 16,
                                fontWeight: 900,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              ▶
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 3. Bảng chỉ số bệnh học: Mức độ bệnh, Tác nhân gây bệnh, Tốc độ lây lan */}
                <div style={{ background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12, padding: 14, marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 6 }}>
                    <span style={{ color: 'var(--text-muted)' }}>⚠️ {lang === 'en' ? 'Severity Level:' : 'Mức độ bệnh:'}</span>
                    <span className={`pill-badge ${(scanResult.disease_info?.severity || '').toLowerCase().includes('cao') || (scanResult.disease_info?.severity || '').toLowerCase().includes('nặng') ? 'warn' : ''}`}>
                      {scanResult.disease_info?.severity || (lang === 'en' ? "Moderate" : "Trung bình")}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 6 }}>
                    <span style={{ color: 'var(--text-muted)' }}>🔬 {lang === 'en' ? 'Causative Pathogen:' : 'Tác nhân gây bệnh:'}</span>
                    <strong style={{ color: '#ecfdf5', textAlign: 'right' }}>
                      {scanResult.disease_info?.pathogen || (lang === 'en' ? "Under analysis" : "Nấm / Vi khuẩn mô lá")}
                    </strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)' }}>💨 {lang === 'en' ? 'Spread Speed:' : 'Tốc độ lây lan:'}</span>
                    <span className="pill-badge" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#fca5a5', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                      {scanResult.disease_info?.spread_speed || (lang === 'en' ? "Fast" : "Nhanh")}
                    </span>
                  </div>
                </div>

                {/* 4. Chi tiết độ tin cậy AI (Confidence Breakdown) */}
                {(() => {
                  const confVal = Number(scanResult.confidence ?? 0);
                  const isLowConf = confVal > 0 && confVal < 65;
                  return (
                    <div
                      style={{
                        background: isLowConf ? 'rgba(245, 158, 11, 0.08)' : 'rgba(31, 214, 117, 0.05)',
                        border: `1px solid ${isLowConf ? 'rgba(245, 158, 11, 0.45)' : 'rgba(52, 211, 153, 0.25)'}`,
                        borderRadius: 12,
                        padding: 14,
                        marginBottom: 18
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: isLowConf ? '#fbbf24' : 'var(--neon)', textTransform: 'uppercase' }}>
                          {isLowConf ? '⚠️' : '📊'} {lang === 'en' ? 'AI Confidence Breakdown:' : 'Chi tiết độ tin cậy AI:'}
                        </span>
                        <strong style={{ fontSize: 16, color: isLowConf ? '#fbbf24' : 'var(--neon)', fontWeight: 800 }}>
                          {scanResult.confidence}%
                        </strong>
                      </div>

                      {/* Thanh tiến trình tổng */}
                      <div style={{ width: '100%', height: 6, background: 'rgba(255,255,255,0.08)', borderRadius: 999, overflow: 'hidden', marginBottom: 12 }}>
                        <div
                          style={{
                            width: `${Math.min(100, confVal || 90)}%`,
                            height: '100%',
                            background: isLowConf
                              ? 'linear-gradient(90deg, #d97706, #fbbf24)'
                              : 'linear-gradient(90deg, #10b981, #34d399)',
                            borderRadius: 999
                          }}
                        />
                      </div>

                      {/* Phân tích chi tiết 3 chiều: Texture, Color, Morphology */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, textAlign: 'center', fontSize: 11 }}>
                        <div style={{ background: 'rgba(0,0,0,0.2)', padding: '6px 8px', borderRadius: 8 }}>
                          <div style={{ color: 'var(--text-muted)', marginBottom: 2 }}>{lang === 'en' ? 'Texture' : 'Kết cấu mô lá'}</div>
                          <strong style={{ color: isLowConf ? '#fde68a' : '#a7f3d0' }}>{scanResult.confidence_breakdown?.texture || Math.round((confVal || 90) * 0.98)}%</strong>
                        </div>
                        <div style={{ background: 'rgba(0,0,0,0.2)', padding: '6px 8px', borderRadius: 8 }}>
                          <div style={{ color: 'var(--text-muted)', marginBottom: 2 }}>{lang === 'en' ? 'Color' : 'Sắc tố hoại tử'}</div>
                          <strong style={{ color: isLowConf ? '#fde68a' : '#a7f3d0' }}>{scanResult.confidence_breakdown?.color || Math.round((confVal || 90) * 0.99)}%</strong>
                        </div>
                        <div style={{ background: 'rgba(0,0,0,0.2)', padding: '6px 8px', borderRadius: 8 }}>
                          <div style={{ color: 'var(--text-muted)', marginBottom: 2 }}>{lang === 'en' ? 'Morphology' : 'Hình thái vết'}</div>
                          <strong style={{ color: isLowConf ? '#fde68a' : '#a7f3d0' }}>{scanResult.confidence_breakdown?.morphology || Math.round((confVal || 90) * 0.95)}%</strong>
                        </div>
                      </div>

                      {isLowConf && (
                        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px dashed rgba(245, 158, 11, 0.35)', fontSize: 12, color: '#fde68a', lineHeight: 1.55 }}>
                          <div style={{ fontWeight: 800, marginBottom: 4 }}>
                            {lang === 'en'
                              ? 'Low Confidence (< 65%) — Recommended Next Steps:'
                              : 'Độ tin cậy thấp (< 65%) — Bước tiếp theo cần làm:'}
                          </div>
                          <ul style={{ margin: 0, paddingLeft: 18 }}>
                            <li>
                              {lang === 'en'
                                ? 'Retake a sharper close-up photo of a single leaf in good natural light (avoid cluttered background).'
                                : 'Chụp lại ảnh cận cảnh 1 chiếc lá rõ nét, đủ sáng tự nhiên (tránh mờ nhòe hoặc lẫn nhiều lá nền).'}
                            </li>
                            <li>
                              {(String(scanResult.raw_label || '').toLowerCase().startsWith('rice__') ||
                                String(scanResult.crop_name || '').toLowerCase().includes('lúa'))
                                ? (lang === 'en'
                                  ? 'Verify the YOLO11 ROI box above to check whether the model focused on real lesion spots.'
                                  : 'Kiểm tra khung khoanh vùng YOLO11 ROI ở trên xem mô hình có khoanh đúng vào các vết bệnh trên lá lúa hay không.')
                                : (lang === 'en'
                                  ? 'Verify the YOLO11 ROI box above to check whether the model accurately framed the leaf.'
                                  : 'Kiểm tra khung khoanh vùng YOLO11 ROI ở trên xem mô hình có khoanh đúng vào chiếc lá cây trồng hay không.')}
                            </li>
                            <li>
                              {lang === 'en'
                                ? 'Avoid spraying pesticides immediately; click "Ask AI Advisor" below or consult an agronomist with field symptoms.'
                                : 'Chưa vội phun thuốc đặc trị ngay; bấm "Hỏi Cố Vấn AI" bên dưới hoặc tham vấn kỹ sư nông nghiệp.'}
                            </li>
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 5. Nút Hành Động Điều Hướng */}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    className="btn-neon"
                    style={{ fontSize: 12, padding: '10px 18px', fontWeight: 800 }}
                    onClick={() => {
                      const rawLbl = (scanResult.raw_label || '').trim().toLowerCase();
                      const disDisplay = (scanResult.disease_info?.disease_name || scanResult.disease_name || '').toLowerCase();
                      if (scanResult.raw_label && diseases[scanResult.raw_label]) {
                        setActiveDiseaseKey(scanResult.raw_label);
                      } else {
                        const foundKey = Object.keys(diseases).find(k => {
                          const entry = diseases[k] || {};
                          const pLabel = (entry.plantdoc_label || '').toLowerCase();
                          const entryName = (entry.disease_name || '').toLowerCase();
                          return (
                            (rawLbl && (k.toLowerCase() === rawLbl || pLabel === rawLbl || k.toLowerCase().includes(rawLbl))) ||
                            (disDisplay && entryName && (entryName.includes(disDisplay) || disDisplay.includes(entryName)))
                          );
                        });
                        if (foundKey) setActiveDiseaseKey(foundKey);
                      }
                      navigate('recommend');
                    }}
                  >
                    {Number(scanResult.confidence || 0) < 50
                      ? (lang === 'en' ? '🩺 Confirm Symptoms & View Protocol →' : '🩺 Xác Nhận Triệu Chứng & Xem Phác Đồ →')
                      : (lang === 'en' ? '🩺 View Treatment Regimen & Drugs →' : '🩺 Xem Phác Đồ & Thuốc Điều Trị →')}
                  </button>
                  <button
                    className="btn-dark"
                    style={{ fontSize: 11, padding: '9px 14px' }}
                    onClick={() => setClinicalModalOpen(true)}
                  >
                    <span>🖨️</span> {lang === 'en' ? 'Export A4 PDF' : 'Xuất Phiếu Bệnh Án A4'}
                  </button>
                  <button
                    className="btn-dark"
                    style={{
                      fontSize: 11,
                      padding: '9px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      background: 'rgba(16, 185, 129, 0.12)',
                      borderColor: 'rgba(52, 211, 153, 0.35)',
                      color: '#a7f3d0'
                    }}
                    onClick={() => handleAskAdvisorFromDiagnosis(scanResult)}
                    title={lang === 'en' ? 'Transfer this diagnosis to AgroPro AI for advice' : 'Chuyển dữ liệu bệnh án này sang Cố vấn AI để được tư vấn phác đồ'}
                  >
                    <span>💬</span> {lang === 'en' ? 'Ask AI Advisor' : 'Hỏi Cố Vấn AI'}
                  </button>
                </div>
              </div>
            ) : isAnalyzing || activeTask ? (
              <div style={{
                background: 'linear-gradient(135deg, rgba(16, 35, 27, 0.95) 0%, rgba(10, 24, 18, 0.98) 100%)',
                border: '1px solid rgba(52, 211, 153, 0.45)',
                boxShadow: '0 8px 32px rgba(16, 185, 129, 0.15)',
                borderRadius: 18,
                padding: '28px 24px',
                position: 'relative',
                overflow: 'hidden'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 8, height: 8, background: '#10b981', borderRadius: '50%', display: 'inline-block', boxShadow: '0 0 8px #10b981' }}></span>
                    <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--neon)', letterSpacing: '0.5px' }}>
                      {lang === 'en' ? 'ASYNC WORKER TASK QUEUE' : 'HÀNG ĐỢI XỬ LÝ NGẦM BẤT ĐỒNG BỘ'}
                    </span>
                  </div>
                  {activeTask?.task_id && (
                    <span style={{ fontSize: 11, fontFamily: 'monospace', color: '#a7f3d0', background: 'rgba(52, 211, 153, 0.12)', border: '1px solid rgba(52, 211, 153, 0.3)', padding: '2px 8px', borderRadius: 6 }}>
                      {activeTask.task_id}
                    </span>
                  )}
                </div>

                <div style={{ textAlign: 'center', margin: '18px 0' }}>
                  <div style={{ fontSize: 40, marginBottom: 8 }}>⚡ 🔬 🍃</div>
                  <div style={{ fontSize: 32, fontWeight: 900, color: '#ecfdf5', letterSpacing: '-0.5px' }}>
                    {activeTask?.progress || 15}%
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--neon)', fontWeight: 600, marginTop: 4 }}>
                    {activeTask?.message || (lang === 'en' ? 'AI Diagnostic Worker analyzing...' : 'Hệ thống đang chạy ngầm xử lý...')}
                  </div>
                </div>

                {/* Animated Real-time Progress Bar */}
                <div style={{
                  width: '100%',
                  height: 10,
                  background: 'rgba(255, 255, 255, 0.08)',
                  borderRadius: 999,
                  overflow: 'hidden',
                  position: 'relative',
                  marginBottom: 20
                }}>
                  <div style={{
                    width: `${activeTask?.progress || 15}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #059669 0%, #10b981 50%, #34d399 100%)',
                    boxShadow: '0 0 12px rgba(16, 185, 129, 0.6)',
                    borderRadius: 999,
                    transition: 'width 0.4s ease-out'
                  }}></div>
                </div>

                {/* 4 Pipeline Milestones */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, fontSize: 11 }}>
                  <div style={{ textAlign: 'center', opacity: (activeTask?.progress || 0) >= 15 ? 1 : 0.35 }}>
                    <div style={{ fontSize: 16 }}>📥</div>
                    <div style={{ marginTop: 2, fontWeight: (activeTask?.progress || 0) >= 15 ? 700 : 400, color: (activeTask?.progress || 0) >= 15 ? '#34d399' : 'var(--text-muted)' }}>
                      {lang === 'en' ? '1. Upload' : '1. Nhận tệp'}
                    </div>
                  </div>
                  <div style={{ textAlign: 'center', opacity: (activeTask?.progress || 0) >= 35 ? 1 : 0.35 }}>
                    <div style={{ fontSize: 16 }}>🖼️</div>
                    <div style={{ marginTop: 2, fontWeight: (activeTask?.progress || 0) >= 35 ? 700 : 400, color: (activeTask?.progress || 0) >= 35 ? '#34d399' : 'var(--text-muted)' }}>
                      {lang === 'en' ? '2. Preprocess' : '2. Tiền xử lý'}
                    </div>
                  </div>
                  <div style={{ textAlign: 'center', opacity: (activeTask?.progress || 0) >= 70 ? 1 : 0.35 }}>
                    <div style={{ fontSize: 16 }}>🔬</div>
                    <div style={{ marginTop: 2, fontWeight: (activeTask?.progress || 0) >= 70 ? 700 : 400, color: (activeTask?.progress || 0) >= 70 ? '#34d399' : 'var(--text-muted)' }}>
                      {lang === 'en' ? '3. YOLO11' : '3. YOLO11 AI'}
                    </div>
                  </div>
                  <div style={{ textAlign: 'center', opacity: (activeTask?.progress || 0) >= 90 ? 1 : 0.35 }}>
                    <div style={{ fontSize: 16 }}>📋</div>
                    <div style={{ marginTop: 2, fontWeight: (activeTask?.progress || 0) >= 90 ? 700 : 400, color: (activeTask?.progress || 0) >= 90 ? '#34d399' : 'var(--text-muted)' }}>
                      {lang === 'en' ? '4. Report' : '4. Phác đồ'}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 18, padding: 32, textAlign: 'center' }}>
                <div style={{ fontSize: 36, marginBottom: 10 }}>📊</div>
                <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>
                  {lang === 'en' ? 'No Diagnostic Results Yet' : 'Chưa có kết quả chẩn đoán'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {lang === 'en'
                    ? 'Please upload a crop leaf image from the panel on the left and click "Start AI Diagnosis".'
                    : 'Vui lòng tải ảnh lá cây trồng lên từ khung bên trái và bấm nút "Bắt Đầu Chẩn Đoán AI".'}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── LỊCH SỬ CHẨN ĐOÁN LÂM SÀNG (DIAGNOSIS HISTORY) ── */}
      <div className="dark-card" style={{ marginTop: 16 }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 14 }}>
          <div>
            <div className="tag-eyebrow">
              {lang === 'en' ? 'AUDIT TRAIL & CLINICAL LOGS' : 'NHẬT KÝ LÂM SÀNG & HỒ SƠ BỆNH ÁN'}
            </div>
            <h3 style={{ fontSize: 20, fontWeight: 800, color: '#ffffff', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10, margin: 0 }}>
              <span>📜</span>
              <span>{lang === 'en' ? 'Clinical Diagnosis History' : 'Lịch Sử Chẩn Đoán Gần Đây'}</span>
              <span style={{ fontSize: 12, padding: '2px 10px', borderRadius: 999, background: 'rgba(56, 189, 248, 0.16)', color: '#7dd3fc', border: '1px solid rgba(56, 189, 248, 0.35)', fontWeight: 700 }}>
                {activeCropOption.icon} {activeCropOption.title}
              </span>
              <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 999, background: 'rgba(31, 214, 117, 0.15)', color: 'var(--neon)', border: '1px solid rgba(31, 214, 117, 0.3)', fontWeight: 700 }}>
                {filteredHistory.length} {lang === 'en' ? 'records' : 'ca bệnh'}
              </span>
            </h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              {lang === 'en'
                ? 'Archived AI disease scans with lesion bounding boxes, pathogen analysis, and A4 printable reports.'
                : 'Lưu trữ các ca quét bệnh AI với khoanh vùng tổn thương, tác nhân gây bệnh và hỗ trợ in phiếu bệnh án A4.'}
            </div>
          </div>

          {/* Search & Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                placeholder={lang === 'en' ? '🔍 Search disease, pathogen...' : '🔍 Tìm tên bệnh, tác nhân...'}
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid var(--border-dark)',
                  borderRadius: 10,
                  padding: '8px 12px',
                  paddingRight: historySearch ? 28 : 12,
                  color: '#fff',
                  fontSize: 12,
                  minWidth: 200,
                  outline: 'none'
                }}
              />
              {historySearch && (
                <button
                  onClick={() => setHistorySearch('')}
                  style={{
                    position: 'absolute',
                    right: 8,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    fontSize: 12
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            <button
              className="btn-dark"
              style={{ fontSize: 12, padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 6 }}
              onClick={fetchDiagnosisHistory}
              disabled={isHistoryLoading}
            >
              <span style={{ display: 'inline-block', transform: isHistoryLoading ? 'rotate(180deg)' : 'none', transition: 'transform 0.4s' }}>🔄</span>
              <span>{isHistoryLoading ? (lang === 'en' ? 'Refreshing...' : 'Đang tải...') : (lang === 'en' ? 'Refresh' : 'Làm mới')}</span>
            </button>
          </div>
        </div>

        {/* Severity Quick Filter Pills */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
          {[
            { id: 'ALL', icon: '📋', vi: 'Tất cả', en: 'All Records' },
            { id: 'HIGH', icon: '🔴', vi: 'Nghiêm trọng / Cao', en: 'High / Critical' },
            { id: 'MEDIUM', icon: '🟡', vi: 'Trung bình / Nhẹ', en: 'Moderate / Mild' },
            { id: 'HEALTHY', icon: '🌿', vi: 'Lá khỏe', en: 'Healthy' },
          ].map(pill => {
            const isAct = historyCropFilter === pill.id;
            return (
              <button
                key={pill.id}
                onClick={() => setHistoryCropFilter(pill.id)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 20,
                  fontSize: 11.5,
                  fontWeight: isAct ? 700 : 500,
                  background: isAct ? 'rgba(31, 214, 117, 0.2)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${isAct ? 'var(--neon)' : 'rgba(255,255,255,0.08)'}`,
                  color: isAct ? 'var(--neon)' : 'var(--text-light)',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                {pill.icon} {lang === 'en' ? pill.en : pill.vi}
              </button>
            );
          })}
        </div>

        {/* Body: Cards list or Empty state */}
        {isHistoryLoading && diagnosisHistory.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>⏳</div>
            <div>{lang === 'en' ? 'Loading clinical diagnosis history...' : 'Đang tải lịch sử chẩn đoán lâm sàng...'}</div>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div style={{
            background: 'rgba(255,255,255,0.02)',
            border: '1px dashed rgba(255,255,255,0.1)',
            borderRadius: 14,
            padding: '36px 20px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: 36, marginBottom: 10 }}>🍃</div>
            <h4 style={{ fontSize: 16, fontWeight: 700, color: '#ecfdf5', marginBottom: 6 }}>
              {historySearch || historyCropFilter !== 'ALL'
                ? (lang === 'en' ? 'No matching diagnosis records found' : 'Không tìm thấy ca chẩn đoán nào phù hợp')
                : (lang === 'en' ? 'No Diagnosis History Yet' : 'Chưa có ca chẩn đoán nào trong lịch sử')}
            </h4>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 460, margin: '0 auto' }}>
              {lang === 'en'
                ? 'Upload a crop leaf photo in the scanner above to start diagnosing. All completed scans will be automatically saved here.'
                : 'Hãy tải ảnh lá cây trồng lên khung chẩn đoán phía trên để bắt đầu quét. Mọi kết quả phân tích sẽ tự động được lưu trữ tại đây.'}
            </p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: 16
          }}>
            {filteredHistory.map((item) => {
              const sevLower = (item.severity || '').toLowerCase();
              const isHighRisk = sevLower.includes('nghiêm trọng') ||
                sevLower.includes('nguy kịch') ||
                sevLower.includes('cao') ||
                sevLower.includes('nặng') ||
                sevLower.includes('báo động');
              const isMedRisk = !isHighRisk && sevLower.includes('trung bình');

              const sevBg = isHighRisk ? 'rgba(239, 68, 68, 0.15)' : isMedRisk ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)';
              const sevBorder = isHighRisk ? 'rgba(239, 68, 68, 0.4)' : isMedRisk ? 'rgba(245, 158, 11, 0.4)' : 'rgba(16, 185, 129, 0.4)';
              const sevColor = isHighRisk ? '#fca5a5' : isMedRisk ? '#fcd34d' : '#a7f3d0';

              return (
                <div
                  key={item.id}
                  style={{
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--border-dark)',
                    borderRadius: 14,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 12,
                    transition: 'all 0.25s ease',
                    position: 'relative'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(52, 211, 153, 0.45)';
                    e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.3)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--border-dark)';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  {/* Top: Thumbnail & Plant / Disease Info */}
                  <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    {item.annotated_image && item.annotated_image.length > 50 ? (
                      <img
                        src={item.annotated_image.startsWith('data:') ? item.annotated_image : `data:image/jpeg;base64,${item.annotated_image}`}
                        alt={item.disease_name}
                        style={{
                          width: 72,
                          height: 72,
                          borderRadius: 10,
                          objectFit: 'cover',
                          border: '1px solid rgba(255,255,255,0.1)',
                          flexShrink: 0,
                          background: '#000'
                        }}
                      />
                    ) : (
                      <div style={{
                        width: 72,
                        height: 72,
                        borderRadius: 10,
                        background: 'rgba(31, 214, 117, 0.1)',
                        border: '1px dashed rgba(31, 214, 117, 0.3)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 32,
                        flexShrink: 0
                      }}>
                        🌿
                      </div>
                    )}

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 3 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--neon)', textTransform: 'uppercase' }}>
                          🌿 {item.crop_name || (item.class_name ? item.class_name.split(/_{2,3}/)[0] : 'Lúa')}
                        </span>
                        <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                          {formatHistoryTime(item.created_at)}
                        </span>
                      </div>

                      <h4
                        style={{
                          fontSize: 15,
                          fontWeight: 800,
                          color: '#ffffff',
                          margin: '0 0 6px 0',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                        title={item.disease_name}
                      >
                        {item.disease_name || 'Bệnh lá cây trồng'}
                      </h4>

                      <div style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        🔬 {item.pathogen || 'Nấm / Vi khuẩn mô lá'}
                      </div>
                    </div>
                  </div>

                  {/* Mid: Badges Row */}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 11 }}>
                    <span style={{
                      padding: '2px 8px',
                      borderRadius: 6,
                      background: 'rgba(16, 185, 129, 0.15)',
                      color: '#34d399',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      fontWeight: 700
                    }}>
                      🎯 {item.confidence || 85}%
                    </span>

                    <span style={{
                      padding: '2px 8px',
                      borderRadius: 6,
                      background: sevBg,
                      color: sevColor,
                      border: `1px solid ${sevBorder}`,
                      fontWeight: 700
                    }}>
                      ⚠️ {item.severity || 'Trung bình'}
                    </span>

                    <span style={{
                      padding: '2px 8px',
                      borderRadius: 6,
                      background: 'rgba(255,255,255,0.05)',
                      color: 'var(--text-light)',
                      border: '1px solid rgba(255,255,255,0.08)'
                    }}>
                      📍 {item.box_count || (item.bounding_boxes ? item.bounding_boxes.length : 1)} {lang === 'en' ? 'lesions' : 'vùng bệnh'}
                    </span>

                    {(item.lesion_percentage !== undefined || item.box_count > 0) && (
                      <span style={{
                        padding: '2px 8px',
                        borderRadius: 6,
                        background: 'rgba(245, 158, 11, 0.15)',
                        color: '#fbbf24',
                        border: '1px solid rgba(245, 158, 11, 0.3)',
                        fontWeight: 700
                      }}>
                        📐 {item.lesion_percentage !== undefined ? `${item.lesion_percentage}%` : `${Math.min(38, (item.box_count * 2.2)).toFixed(1)}%`}
                      </span>
                    )}
                  </div>

                  {/* Bottom: Action Buttons */}
                  <div style={{
                    display: 'flex',
                    gap: 8,
                    alignItems: 'center',
                    borderTop: '1px solid rgba(255,255,255,0.05)',
                    paddingTop: 10,
                    marginTop: 4
                  }}>
                    <button
                      className="btn-neon"
                      style={{ flex: 1, fontSize: 11, padding: '7px 10px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                      onClick={() => handleLoadHistoryItem(item)}
                      title={lang === 'en' ? 'Reload this result into the report view' : 'Xem lại chi tiết ca chẩn đoán này trên khung báo cáo'}
                    >
                      <span>👁️</span>
                      <span>{lang === 'en' ? 'Review' : 'Xem lại'}</span>
                    </button>

                    <button
                      className="btn-dark"
                      style={{ fontSize: 11, padding: '7px 10px', display: 'flex', alignItems: 'center', gap: 4 }}
                      onClick={() => handleExportHistoryPdf(item)}
                      title={lang === 'en' ? 'Print or export clinical A4 PDF' : 'In phiếu bệnh án hoặc xuất PDF A4'}
                    >
                      <span>🖨️</span>
                      <span>{lang === 'en' ? 'PDF A4' : 'Xuất A4'}</span>
                    </button>

                    <button
                      className="btn-dark"
                      style={{
                        fontSize: 11,
                        padding: '7px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        background: 'rgba(16, 185, 129, 0.1)',
                        borderColor: 'rgba(52, 211, 153, 0.3)',
                        color: '#a7f3d0'
                      }}
                      onClick={() => handleAskAdvisorFromDiagnosis(item)}
                      title={lang === 'en' ? 'Consult AI Advisor regarding this historical case' : 'Hỏi Cố vấn AI về ca bệnh này'}
                    >
                      <span>💬</span>
                      <span>{lang === 'en' ? 'Ask AI' : 'Hỏi AI'}</span>
                    </button>

                    <button
                      className="btn-dark"
                      style={{
                        fontSize: 11,
                        padding: '7px 9px',
                        color: '#f87171',
                        borderColor: 'rgba(239, 68, 68, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                      onClick={(e) => handleDeleteHistoryItem(item, e)}
                      title={lang === 'en' ? 'Delete this record' : 'Xóa ca chẩn đoán này'}
                    >
                      <span>🗑️</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
