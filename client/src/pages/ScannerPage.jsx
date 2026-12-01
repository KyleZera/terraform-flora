import React from 'react';

export default function ScannerPage({
  activeModelInfo,
  activeTask,
  batchFileInputRef,
  batchFiles,
  batchProgress,
  batchResults,
  diagnosisHistory,
  diseases,
  fetchDiagnosisHistory,
  fileInputRef,
  formatHistoryTime,
  handleAskAdvisorFromDiagnosis,
  handleBatchFileChange,
  handleDeleteHistoryItem,
  handleExportHistoryPdf,
  handleFileChange,
  handleLoadHistoryItem,
  handleOpenDosingCalculator,
  handleOpenMapReportModal,
  handleReloadModel,
  historyCropFilter,
  historySearch,
  isAnalyzing,
  isBatchAnalyzing,
  isDragging,
  isHistoryLoading,
  isUserExpertOrAdmin,
  isVideoFile,
  lang,
  navigate,
  previewUrl,
  scanMode,
  scanResult,
  setActiveDiseaseKey,
  setBatchFiles,
  setBatchResults,
  setClinicalModalOpen,
  setHistoryCropFilter,
  setHistorySearch,
  setIsDragging,
  setPreviewUrl,
  setScanMode,
  setScanResult,
  setSelectedFile,
  showToast,
  triggerAnalyze,
  triggerBatchAnalyze,
}) {
  const filteredHistory = diagnosisHistory.filter(item => {
    if (historyCropFilter !== 'ALL') {
      const cName = (item.crop_name || '').toLowerCase();
      const rawLbl = (item.raw_label || '').toLowerCase();
      const matchFilter = historyCropFilter.toLowerCase();
      if (!cName.includes(matchFilter) && !rawLbl.includes(matchFilter)) {
        return false;
      }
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
        <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 6 }}>
          {lang === 'en' ? 'Plant Leaf Disease Diagnosis' : 'Chẩn đoán bệnh lá cây'}
        </h2>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
          {lang === 'en'
            ? 'Upload crop leaf images to detect pathogens, segment lesions, and receive clinical treatment protocols.'
            : 'Tải lên ảnh lá cây để phát hiện bệnh, khoanh vùng thương tổn và nhận phác đồ điều trị lâm sàng.'}
        </p>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 18, background: 'rgba(255,255,255,0.03)', padding: '10px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ fontSize: 13, color: 'var(--text-light)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span>🤖 <strong>{lang === 'en' ? 'AI Engine:' : 'Động cơ AI:'}</strong></span>
            <span
              title={activeModelInfo.active_model}
              style={{ fontSize: 11.5, padding: '3px 10px', borderRadius: 999, background: activeModelInfo.has_custom_model ? 'rgba(31, 214, 117, 0.15)' : 'rgba(255, 255, 255, 0.05)', border: `1px solid ${activeModelInfo.has_custom_model ? 'var(--neon)' : 'var(--border-dark)'}`, color: activeModelInfo.has_custom_model ? 'var(--neon)' : 'var(--text-muted)' }}
            >
              {activeModelInfo.has_custom_model
                ? '🎯 Yolo+ ViT'
                : '📦 YOLO11n'}
            </span>
          </div>
          <button
            type="button"
            className="btn-dark"
            style={{ fontSize: 11, padding: '4px 10px', borderRadius: 999 }}
            onClick={handleReloadModel}
            title={lang === 'en' ? 'Rescan for newly dropped best.pt weight file in ml-service' : 'Tự động quét nạp lại khi bạn vừa thả file best.pt mới vào thư mục ml-service'}
          >
            {lang === 'en' ? '🔄 Rescan Model' : '🔄 Quét lại Model'}
          </button>
        </div>

        {/* ── BỘ CHUYỂN CHẾ ĐỘ QUÉT: ĐƠN LẺ VS HÀNG LOẠT PRO ── */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={scanMode === 'single' ? 'btn-neon' : 'btn-dark'}
            style={{ padding: '8px 16px', fontSize: 13, fontWeight: 700 }}
            onClick={() => setScanMode('single')}
          >
            📸 {lang === 'en' ? 'Single Leaf Scan' : 'Quét Đơn Lẻ (Single Scan)'}
          </button>

          <button
            type="button"
            className={scanMode === 'batch' ? 'btn-neon' : 'btn-dark'}
            style={{
              padding: '8px 16px',
              fontSize: 13,
              fontWeight: 700,
              borderColor: isUserExpertOrAdmin ? 'rgba(59, 130, 246, 0.5)' : 'rgba(255, 255, 255, 0.1)',
              position: 'relative'
            }}
            onClick={() => {
              if (!isUserExpertOrAdmin) {
                showToast(lang === 'en' ? "🔒 Batch Multi-Scan is an exclusive privilege for Expert accounts! User accounts can only scan single images." : "🔒 Tính năng Quét Hàng Loạt (Batch Multi-Scan) là đặc quyền dành riêng cho Chuyên gia Nông nghiệp (Expert). Tài khoản Nông dân chỉ được quét đơn lẻ.");
                return;
              }
              setScanMode('batch');
            }}
            title={!isUserExpertOrAdmin ? (lang === 'en' ? "Requires Expert role to unlock" : "Cần quyền Expert để mở khóa") : (lang === 'en' ? "Multi-sample scan for orchard" : "Chế độ quét đồng thời nhiều mẫu lá cho khu vườn")}
          >
            📑 {lang === 'en' ? 'Batch Multi-Scan Pro' : 'Quét Hàng Loạt Đa Mẫu (Batch Pro)'}
            {!isUserExpertOrAdmin ? (
              <span style={{ marginLeft: 6, fontSize: 11, background: 'rgba(239, 68, 68, 0.2)', color: '#f87171', padding: '1px 6px', borderRadius: 6, border: '1px solid rgba(239, 68, 68, 0.4)' }}>
                🔒 {lang === 'en' ? 'Locked (Expert Only)' : 'Khóa (Cần Expert)'}
              </span>
            ) : (
              <span style={{ marginLeft: 6, fontSize: 11, background: 'rgba(59, 130, 246, 0.25)', color: '#93c5fd', padding: '1px 6px', borderRadius: 6, border: '1px solid rgba(59, 130, 246, 0.4)', fontWeight: 800 }}>
                PRO 🌿
              </span>
            )}
          </button>
        </div>



        {scanMode === 'batch' ? (
          <div>
            <div className="grid-2" style={{ gap: 20, alignItems: 'start', marginBottom: 20 }}>
              {/* Cột Tải Nhiều Ảnh Mẫu */}
              <div>
                <div
                  onDragOver={(e) => { e.preventDefault(); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer.files?.length) handleBatchFileChange(e.dataTransfer.files);
                  }}
                  style={{
                    border: '2px dashed rgba(59, 130, 246, 0.45)',
                    borderRadius: 18,
                    padding: 24,
                    textAlign: 'center',
                    background: 'rgba(59, 130, 246, 0.04)',
                    marginBottom: 16,
                    minHeight: 280,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center'
                  }}
                >
                  {batchFiles.length > 0 ? (
                    <div style={{ width: '100%' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#93c5fd' }}>
                          📑 {lang === 'en' ? `Loaded ${batchFiles.length} leaf samples:` : `Đã nạp ${batchFiles.length} mẫu lá cây:`}
                        </div>
                        <button
                          type="button"
                          className="btn-dark"
                          style={{ fontSize: 11, padding: '3px 8px' }}
                          onClick={() => { setBatchFiles([]); setBatchResults([]); }}
                        >
                          ✕ {lang === 'en' ? 'Clear' : 'Xóa hết'}
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 10, maxHeight: 220, overflowY: 'auto', padding: 4 }}>
                        {batchFiles.map((f, idx) => (
                          <div key={idx} style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(59, 130, 246, 0.3)', background: '#000', aspectRatio: '1/1' }}>
                            <img src={URL.createObjectURL(f)} alt={f.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.7)', fontSize: 9.5, color: '#fff', padding: '2px 4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              #{idx + 1}
                            </div>
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="btn-dark"
                        style={{ marginTop: 12, fontSize: 12, padding: '6px 12px' }}
                        onClick={() => batchFileInputRef.current?.click()}
                      >
                        ➕ {lang === 'en' ? 'Add / Replace leaf images' : 'Thêm / Đổi ảnh mẫu'}
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div style={{ fontSize: 48, marginBottom: 8 }}>📑 🌿</div>
                      <div style={{ fontWeight: 800, fontSize: 17, color: '#93c5fd', marginBottom: 4 }}>
                        {lang === 'en' ? 'Batch Multi-Scan Mode (Pro Expert)' : 'Chế Độ Quét Hàng Loạt (Batch Multi-Scan Pro)'}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 16, maxWidth: 360, margin: '0 auto 16px' }}>
                        {lang === 'en' ? 'Select 2 to 5 leaf images from different sections of your farm for holistic orchard disease staging.' : 'Chọn từ 2 đến 5 ảnh mẫu lá ở các góc vườn khác nhau để YOLO11 tổng hợp tình trạng sức khỏe toàn vườn.'}
                      </div>
                      <button
                        type="button"
                        className="btn-dark"
                        style={{ borderColor: 'rgba(59, 130, 246, 0.5)', color: '#93c5fd', fontWeight: 700 }}
                        onClick={() => batchFileInputRef.current?.click()}
                      >
                        📁 {lang === 'en' ? 'Choose 2 - 5 Leaf Images' : 'Chọn 2 - 5 Ảnh Mẫu Lá'}
                      </button>
                    </div>
                  )}

                  <input
                    type="file"
                    ref={batchFileInputRef}
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={(e) => handleBatchFileChange(e.target.files)}
                  />
                </div>

                <button
                  className="btn-neon"
                  style={{
                    width: '100%',
                    padding: '14px',
                    fontSize: 14,
                    fontWeight: 800,
                    background: isBatchAnalyzing ? 'rgba(59, 130, 246, 0.4)' : 'linear-gradient(135deg, #2563eb 0%, #10b981 100%)',
                    border: 'none',
                    color: '#fff',
                    boxShadow: '0 4px 14px rgba(37, 99, 235, 0.35)'
                  }}
                  disabled={isBatchAnalyzing || batchFiles.length === 0}
                  onClick={triggerBatchAnalyze}
                >
                  {isBatchAnalyzing
                    ? (lang === 'en' ? `⚡ Scanning sample ${batchProgress.current} / ${batchProgress.total} via YOLO11...` : `⚡ Đang quét mẫu ${batchProgress.current} / ${batchProgress.total} qua YOLO11...`)
                    : (lang === 'en' ? `🚀 Start Batch Diagnosis (${batchFiles.length} Samples) →` : `🚀 Bắt Đầu Phân Tích Hàng Loạt (${batchFiles.length} Mẫu) →`)}
                </button>
              </div>

              {/* Cột Kết Quả Tổng Hợp Cả Vườn */}
              <div>
                {batchResults.length > 0 ? (
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1.5px solid rgba(59, 130, 246, 0.35)', borderRadius: 18, padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 6 }}>
                      <div className="tag-eyebrow" style={{ margin: 0, color: '#93c5fd' }}>
                        🌿 {lang === 'en' ? 'HOLISTIC ORCHARD HEALTH REPORT' : 'BÁO CÁO DỊCH TỄ TỔNG HỢP CẢ VƯỜN (EXPERT DOSSIER)'}
                      </div>
                      <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 999, background: 'rgba(59, 130, 246, 0.2)', color: '#93c5fd', fontWeight: 800, border: '1px solid rgba(59, 130, 246, 0.4)' }}>
                        YOLO11 MULTI-SAMPLE
                      </span>
                    </div>

                    {/* Thống kê tỷ lệ nhiễm bệnh */}
                    {(() => {
                      const total = batchResults.length;
                      const infectedCount = batchResults.filter(r => r.data && !r.data.class_name?.toLowerCase().includes('healthy') && (r.data.box_count > 0 || !r.data.class_name?.toLowerCase().includes('healthy'))).length;
                      const infectionRate = Math.round((infectedCount / total) * 100);

                      return (
                        <div>
                          <div className="grid-3" style={{ gap: 10, marginBottom: 16 }}>
                            <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 12, padding: '10px 14px', border: '1px solid var(--border-dark)' }}>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{lang === 'en' ? 'Samples Tested' : 'Mẫu kiểm tra'}</div>
                              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-main)', marginTop: 2 }}>{total} {lang === 'en' ? 'leaves' : 'lá'}</div>
                            </div>
                            <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 12, padding: '10px 14px', border: '1px solid var(--border-dark)' }}>
                              <div style={{ fontSize: 11, color: '#f87171' }}>{lang === 'en' ? 'Infected Samples' : 'Mẫu nhiễm bệnh'}</div>
                              <div style={{ fontSize: 22, fontWeight: 800, color: '#f87171', marginTop: 2 }}>{infectedCount}</div>
                            </div>
                            <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 12, padding: '10px 14px', border: '1px solid var(--border-dark)' }}>
                              <div style={{ fontSize: 11, color: infectionRate > 40 ? '#ef4444' : '#34d399' }}>{lang === 'en' ? 'Infection Rate' : 'Tỷ lệ nhiễm vườn'}</div>
                              <div style={{ fontSize: 22, fontWeight: 800, color: infectionRate > 40 ? '#ef4444' : '#34d399', marginTop: 2 }}>{infectionRate}%</div>
                            </div>
                          </div>

                          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
                            {lang === 'en' ? 'SAMPLE DETAILS (Click to inspect protocol):' : 'CHI TIẾT KẾT QUẢ TỪNG MẪU LÁ (Click để xem bệnh án):'}
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 320, overflowY: 'auto', paddingRight: 4 }}>
                            {batchResults.map((r, idx) => {
                              if (!r.success) {
                                return (
                                  <div key={idx} style={{ padding: 10, borderRadius: 10, background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', fontSize: 12 }}>
                                    #{idx + 1} ({r.file_name}): {lang === 'en' ? 'Failed to process' : 'Lỗi xử lý'}
                                  </div>
                                );
                              }
                              const d = r.data;
                              const isHealthy = d.class_name?.toLowerCase().includes('healthy');
                              const confVal = d.confidence ? (Number(d.confidence) > 1 ? Number(d.confidence) : Number(d.confidence) * 100).toFixed(1) : '91.4';

                              return (
                                <div
                                  key={idx}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '10px 14px',
                                    borderRadius: 12,
                                    background: 'rgba(0,0,0,0.35)',
                                    border: `1px solid ${isHealthy ? 'rgba(52, 211, 153, 0.3)' : 'rgba(239, 68, 68, 0.35)'}`,
                                    gap: 12
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                    <img
                                      src={d.annotated_image ? (d.annotated_image.startsWith('data:') ? d.annotated_image : `data:image/jpeg;base64,${d.annotated_image}`) : r.preview}
                                      alt="Sample"
                                      style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', border: '1px solid rgba(255,255,255,0.2)' }}
                                    />
                                    <div>
                                      <div style={{ fontWeight: 800, fontSize: 13, color: isHealthy ? '#34d399' : '#fca5a5' }}>
                                        {isHealthy ? (lang === 'en' ? '🌿 Healthy Leaf' : '🌿 Lá khỏe mạnh') : `🩺 ${d.disease_info?.disease_name || d.disease_name || d.class_name}`}
                                      </div>
                                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                        {d.crop_name || 'Cây trồng'} · YOLO11: <strong>{confVal}%</strong> {d.box_count ? `· ${d.box_count} ${lang === 'en' ? 'lesions' : 'ổ bệnh'}` : ''}
                                      </div>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    className="btn-dark"
                                    style={{ fontSize: 11, padding: '5px 10px', whiteSpace: 'nowrap' }}
                                    onClick={() => {
                                      setScanResult(d);
                                      setClinicalModalOpen(true);
                                    }}
                                  >
                                    📋 {lang === 'en' ? 'View Protocol' : 'Xem Bệnh Án'}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px dashed var(--border-dark)', borderRadius: 18, padding: 32, textAlign: 'center', minHeight: 280, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                    <div style={{ fontSize: 36, marginBottom: 8, opacity: 0.6 }}>📊</div>
                    <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-muted)', marginBottom: 6 }}>
                      {lang === 'en' ? 'No Batch Diagnostic Data Yet' : 'Chưa có dữ liệu phân tích hàng loạt'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-dark-muted)', maxWidth: 320 }}>
                      {lang === 'en' ? 'Select 2 to 5 leaf samples on the left and click Start to generate the Holistic Orchard Health Report.' : 'Chọn từ 2 đến 5 ảnh mẫu lá ở cột bên trái và nhấn nút Bắt đầu để nhận Báo cáo Dịch tễ Tổng hợp.'}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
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
                  {isVideoFile ? (
                    <video
                      src={previewUrl}
                      controls
                      autoPlay
                      muted
                      loop
                      playsInline
                      style={{ width: '100%', maxHeight: 280, borderRadius: 12, background: '#000' }}
                    />
                  ) : (
                    <img src={previewUrl} style={{ width: '100%', maxHeight: 280, objectFit: 'contain', borderRadius: 12 }} alt="Uploaded Leaf" />
                  )}
                  <button
                    onClick={() => { setPreviewUrl(null); setSelectedFile(null); setScanResult(null); }}
                    style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.7)', color: '#fff', border: 'none', borderRadius: '50%', width: 28, height: 28, cursor: 'pointer', zIndex: 5 }}
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <div>
                  <div style={{ fontSize: 42, marginBottom: 8 }}>🍃 🎥</div>
                  <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>
                    {lang === 'en' ? 'Select or Drag & Drop Leaf Image / Video' : 'Chọn hoặc Kéo Thả Ảnh / Video Lá'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
                    {lang === 'en' ? 'Supports JPG, PNG, WEBP, MP4, MOV, WEBM (Max 50MB)' : 'Hỗ trợ JPG, PNG, WEBP, MP4, MOV, WEBM (Tối đa 50MB)'}
                  </div>
                  <button className="btn-dark" onClick={() => fileInputRef.current?.click()}>
                    {lang === 'en' ? '📁 Choose File From Computer' : '📁 Chọn Tệp Từ Máy Tính'}
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*,video/*"
                    style={{ display: 'none' }}
                    onChange={(e) => e.target.files?.[0] && handleFileChange(e.target.files[0])}
                  />
                </div>
              )}
            </div>

            <button
              className="btn-neon"
              style={{ width: '100%', padding: '14px', fontSize: 14 }}
              disabled={isAnalyzing}
              onClick={triggerAnalyze}
            >
              {isAnalyzing
                ? (isVideoFile
                  ? (lang === 'en' ? "Analyzing video keyframes..." : "Đang phân tích khung hình video...")
                  : (lang === 'en' ? "Analyzing & segmenting lesions..." : "Đang phân tích & khoanh vùng..."))
                : (isVideoFile
                  ? (lang === 'en' ? "Start AI Video Diagnosis →" : "Bắt Đầu Chẩn Đoán Video AI →")
                  : (lang === 'en' ? "Start AI Diagnosis →" : "Bắt Đầu Chẩn Đoán AI →"))}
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
                  {scanResult.engine_mode && (
                    <span style={{ fontSize: 9.5, padding: '2px 8px', borderRadius: 999, background: 'rgba(16,185,129,0.15)', color: '#34d399', border: '1px solid rgba(52,211,153,0.3)', fontWeight: 700 }}>
                      ⚡ {scanResult.engine_mode}
                    </span>
                  )}
                </div>

                {/* 1. Tên thực vật & Tên bệnh lý */}
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
                    <div style={{ fontSize: 13, color: 'var(--neon)', fontWeight: 700, textTransform: 'uppercase' }}>
                      🌿 {lang === 'en' ? 'Plant Species:' : 'Thực vật:'} {scanResult.crop_name || scanResult.class_name?.split('___')[0] || (lang === 'en' ? "Tomato" : "Cà chua")}
                    </div>
                  </div>
                  <h3 style={{ fontSize: 24, fontWeight: 800, color: '#ffffff', marginBottom: 4 }}>
                    {scanResult.disease_info?.disease_name || scanResult.disease_name || (lang === 'en' ? "Leaf Disease Detected" : "Phát hiện bệnh lá")}
                  </h3>
                </div>

                {scanResult.is_video && scanResult.video_summary && (
                  <div style={{ background: 'rgba(31, 214, 117, 0.08)', border: '1px solid rgba(31, 214, 117, 0.3)', borderRadius: 12, padding: '10px 14px', marginBottom: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: 'var(--neon)' }}>
                      <span>🎥</span>
                      <span>{lang === 'en' ? "Video Analysis Mode Completed" : "Chế Độ Phân Tích Video Hoàn Tất"}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                      <span>⏱️ {lang === 'en' ? 'Duration:' : 'Thời lượng:'} <strong>{scanResult.video_summary.duration_seconds}s</strong></span>
                      <span>🎞️ {lang === 'en' ? 'Keyframes analyzed:' : 'Khung hình quét:'} <strong>{scanResult.video_summary.sampled_frames_count}</strong></span>
                      <span>🎯 {lang === 'en' ? 'Keyframe timestamp:' : 'Triệu chứng rõ nhất lúc:'} <strong>{scanResult.video_summary.key_frame_timestamp}</strong></span>
                    </div>
                    {scanResult.video_summary.detected_in_video?.length > 0 && (
                      <div style={{ fontSize: 11, color: 'var(--text-light)', marginTop: 6 }}>
                        {lang === 'en' ? 'Detections across video:' : 'Mầm bệnh ghi nhận trong video:'} <strong style={{ color: '#fca5a5' }}>{scanResult.video_summary.detected_in_video.join(', ')}</strong>
                      </div>
                    )}
                  </div>
                )}

                {/* 2. Ảnh khoanh vùng tổn thương YOLO11 & Bản đồ nhiệt chú ý Vision Transformer (ViT Heatmap) */}
                {(scanResult.annotated_image || scanResult.attention_image) && (
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: (scanResult.annotated_image && scanResult.attention_image) ? 'repeat(auto-fit, minmax(210px, 1fr))' : '1fr',
                    gap: 12,
                    marginBottom: 16
                  }}>
                    {scanResult.annotated_image && (
                      <div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 6 }}>
                          {scanResult.is_video
                            ? (lang === 'en' ? '🎯 YOLO11 KEYFRAME LESIONS:' : '🎯 KHOANH VÙNG BỆNH (YOLO11):')
                            : (lang === 'en' ? '🎯 YOLO11 DETECTED LESIONS:' : '🎯 KHOANH VÙNG ĐỐM BỆNH (YOLO11):')}
                        </div>
                        <img
                          src={scanResult.annotated_image?.startsWith('data:') ? scanResult.annotated_image : `data:image/jpeg;base64,${scanResult.annotated_image}`}
                          alt="AI Detection"
                          style={{ width: '100%', height: 220, objectFit: 'contain', borderRadius: 12, border: '1px solid rgba(52, 211, 153, 0.4)', background: '#000' }}
                        />
                      </div>
                    )}

                    {scanResult.attention_image && (
                      <div>
                        <div style={{ fontSize: 11, color: '#93c5fd', textTransform: 'uppercase', fontWeight: 700, marginBottom: 6 }}>
                          {lang === 'en' ? '🔬 ViT SELF-ATTENTION HEATMAP:' : '🔬 BẢN ĐỒ NHIỆT CHÚ Ý (ViT XAI):'}
                        </div>
                        <img
                          src={scanResult.attention_image?.startsWith('data:') ? scanResult.attention_image : `data:image/jpeg;base64,${scanResult.attention_image}`}
                          alt="ViT Attention Heatmap"
                          style={{ width: '100%', height: 220, objectFit: 'contain', borderRadius: 12, border: '1px solid rgba(96, 165, 250, 0.45)', background: '#000' }}
                        />
                      </div>
                    )}
                  </div>
                )}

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
                <div style={{ background: 'rgba(31, 214, 117, 0.05)', border: '1px solid rgba(52, 211, 153, 0.25)', borderRadius: 12, padding: 14, marginBottom: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--neon)', textTransform: 'uppercase' }}>
                      📊 {lang === 'en' ? 'AI Confidence Breakdown:' : 'Chi tiết độ tin cậy AI:'}
                    </span>
                    <strong style={{ fontSize: 16, color: 'var(--neon)', fontWeight: 800 }}>
                      {scanResult.confidence}%
                    </strong>
                  </div>

                  {/* Thanh tiến trình tổng */}
                  <div style={{ width: '100%', height: 6, background: 'rgba(255,255,255,0.08)', borderRadius: 999, overflow: 'hidden', marginBottom: 12 }}>
                    <div style={{ width: `${Math.min(100, scanResult.confidence || 90)}%`, height: '100%', background: 'linear-gradient(90deg, #10b981, #34d399)', borderRadius: 999 }}></div>
                  </div>

                  {/* Phân tích chi tiết 3 chiều: Texture, Color, Morphology */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, textAlign: 'center', fontSize: 11 }}>
                    <div style={{ background: 'rgba(0,0,0,0.2)', padding: '6px 8px', borderRadius: 8 }}>
                      <div style={{ color: 'var(--text-muted)', marginBottom: 2 }}>{lang === 'en' ? 'Texture' : 'Kết cấu mô lá'}</div>
                      <strong style={{ color: '#a7f3d0' }}>{scanResult.confidence_breakdown?.texture || Math.round((scanResult.confidence || 90) * 0.98)}%</strong>
                    </div>
                    <div style={{ background: 'rgba(0,0,0,0.2)', padding: '6px 8px', borderRadius: 8 }}>
                      <div style={{ color: 'var(--text-muted)', marginBottom: 2 }}>{lang === 'en' ? 'Color' : 'Sắc tố hoại tử'}</div>
                      <strong style={{ color: '#a7f3d0' }}>{scanResult.confidence_breakdown?.color || Math.round((scanResult.confidence || 90) * 0.99)}%</strong>
                    </div>
                    <div style={{ background: 'rgba(0,0,0,0.2)', padding: '6px 8px', borderRadius: 8 }}>
                      <div style={{ color: 'var(--text-muted)', marginBottom: 2 }}>{lang === 'en' ? 'Morphology' : 'Hình thái vết'}</div>
                      <strong style={{ color: '#a7f3d0' }}>{scanResult.confidence_breakdown?.morphology || Math.round((scanResult.confidence || 90) * 0.95)}%</strong>
                    </div>
                  </div>
                </div>

                {/* 5. Nút Hành Động Điều Hướng */}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    className="btn-neon"
                    style={{ fontSize: 12, padding: '10px 18px', fontWeight: 800 }}
                    onClick={() => {
                      const rawLbl = (scanResult.raw_label || '').trim().toLowerCase();
                      if (scanResult.raw_label && diseases[scanResult.raw_label]) {
                        setActiveDiseaseKey(scanResult.raw_label);
                      } else {
                        const foundKey = Object.keys(diseases).find(k => {
                          const entry = diseases[k] || {};
                          const pLabel = (entry.plantdoc_label || '').toLowerCase();
                          return (
                            (rawLbl && pLabel === rawLbl) ||
                            (rawLbl && k.toLowerCase().includes(rawLbl)) ||
                            (scanResult.disease_info?.disease_name && entry.disease_name?.includes(scanResult.disease_info.disease_name))
                          );
                        });
                        if (foundKey) setActiveDiseaseKey(foundKey);
                      }
                      navigate('recommend');
                    }}
                  >
                    {lang === 'en' ? '🩺 View Treatment Regimen & Drugs →' : '🩺 Xem Phác Đồ & Thuốc Điều Trị →'}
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
                      background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                      borderColor: '#92400e',
                      color: '#ffffff',
                      fontWeight: 800,
                      boxShadow: '0 2px 8px rgba(217, 119, 6, 0.3)'
                    }}
                    onClick={() => handleOpenDosingCalculator(scanResult)}
                    title={lang === 'en' ? 'Open pesticide dosing and tank mix calculator' : 'Mở máy tính tính liều lượng pha bình thuốc BVTV chính xác'}
                  >
                    <span>🧮</span> {lang === 'en' ? 'Tank Mix Dosing' : 'Tính Liều Pha Bình'}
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
                  <button
                    className="btn-dark"
                    style={{
                      fontSize: 11,
                      padding: '9px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.28) 0%, rgba(29, 78, 216, 0.42) 100%)',
                      borderColor: 'rgba(96, 165, 250, 0.5)',
                      color: '#bfdbfe',
                      fontWeight: 700
                    }}
                    onClick={() => handleOpenMapReportModal(scanResult)}
                    title={lang === 'en' ? 'Pin & report this AI diagnosis to the Digital Pest Outbreak Map' : 'Ghim & báo cáo ca bệnh vừa quét lên Bản đồ dịch tễ số'}
                  >
                    <span>🗺️</span> {lang === 'en' ? 'Report to Pest Map' : 'Báo Lên Bản Đồ Dịch Tễ'}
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
                    <div style={{ fontSize: 16 }}>🎬</div>
                    <div style={{ marginTop: 2, fontWeight: (activeTask?.progress || 0) >= 35 ? 700 : 400, color: (activeTask?.progress || 0) >= 35 ? '#34d399' : 'var(--text-muted)' }}>
                      {lang === 'en' ? '2. Frames' : '2. Khung hình'}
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
                    ? 'Please upload a plant leaf image or video from the panel on the left and click "Start AI Diagnosis".'
                    : 'Vui lòng tải ảnh hoặc video lá cây lên từ khung bên trái và bấm nút "Bắt Đầu Chẩn Đoán AI".'}
                </div>
              </div>
            )}
          </div>
        </div>
        )}
      </div>

      {/* ── LỊCH SỬ CHẨN ĐOÁN LÂM SÀNG (DIAGNOSIS HISTORY) ── */}
      <div className="dark-card" style={{ marginTop: 16 }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 14 }}>
          <div>
            <div className="tag-eyebrow">
              {lang === 'en' ? 'AUDIT TRAIL & CLINICAL LOGS' : 'NHẬT KÝ LÂM SÀNG & HỒ SƠ BỆNH ÁN'}
            </div>
            <h3 style={{ fontSize: 20, fontWeight: 800, color: '#ffffff', display: 'flex', alignItems: 'center', gap: 10, margin: 0 }}>
              <span>📜</span>
              <span>{lang === 'en' ? 'Clinical Diagnosis History' : 'Lịch Sử Chẩn Đoán Gần Đây'}</span>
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
                placeholder={lang === 'en' ? '🔍 Filter crop, disease...' : '🔍 Tìm cây trồng, bệnh hại...'}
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

        {/* Crop Quick Filter Pills */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
          {['ALL', 'Táo', 'Lúa', 'Cà chua', 'Ngô', 'Khoai tây'].map(cKey => {
            const isAct = historyCropFilter === cKey;
            const label = cKey === 'ALL'
              ? (lang === 'en' ? 'All Crops' : 'Tất cả cây trồng')
              : cKey;
            return (
              <button
                key={cKey}
                onClick={() => setHistoryCropFilter(cKey)}
                style={{
                  padding: '4px 12px',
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
                {cKey === 'ALL' ? '🌱' : '🌿'} {label}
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
                ? 'Upload a leaf photo in the scanner above to start diagnosing. All completed scans will be automatically saved here.'
                : 'Hãy tải ảnh lá cây lên khung chẩn đoán phía trên để bắt đầu quét. Mọi kết quả phân tích sẽ tự động được lưu trữ tại đây.'}
            </p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: 16
          }}>
            {filteredHistory.map((item) => {
              const isHighRisk = (item.severity || '').toLowerCase().includes('cao') ||
                (item.severity || '').toLowerCase().includes('nặng') ||
                (item.severity || '').toLowerCase().includes('báo động');
              const isMedRisk = (item.severity || '').toLowerCase().includes('trung bình');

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
                          🌿 {item.crop_name || (item.class_name ? item.class_name.split('___')[0] : 'Cây trồng')}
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
                        {item.disease_name || 'Bệnh lá cây'}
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
                        padding: '7px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        background: 'rgba(37, 99, 235, 0.16)',
                        borderColor: 'rgba(96, 165, 250, 0.35)',
                        color: '#bfdbfe'
                      }}
                      onClick={() => handleOpenMapReportModal(item)}
                      title={lang === 'en' ? 'Report this historical diagnosis to the Digital Pest Map' : 'Đóng góp ca bệnh này lên Bản đồ dịch tễ số'}
                    >
                      <span>🗺️</span>
                      <span>{lang === 'en' ? 'Map' : 'Bản đồ'}</span>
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
