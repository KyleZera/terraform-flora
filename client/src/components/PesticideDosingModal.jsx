import React, { useState, useMemo } from 'react';

/**
 * Danh mục các loại thuốc bảo vệ thực vật phổ biến tại Việt Nam
 * kèm định mức khuyến cáo của nhà sản xuất (Cục BVTV / Syngenta / Bayer / Corteva / Lộc Trời)
 */
const POPULAR_PESTICIDES_PRESETS = [
  {
    name: 'Score 250EC',
    active_ingredient: 'Difenoconazole 250g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    defaultDosagePerLiter: 0.4, // 0.3 - 0.5 ml / L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 95000,
    isolationDays: 7,
    targets: 'Ghẻ táo, Đốm lá, Thán thư, Rỉ sắt, Phấn trắng',
    suitableCrops: ['Táo', 'Cà chua', 'Xoài', 'Cà phê', 'Thanh long', 'Cây có múi']
  },
  {
    name: 'Beam 75WP',
    active_ingredient: 'Tricyclazole 750g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    defaultDosagePerLiter: 1.1, // 15-20g / 16L
    unit: 'g',
    packSizes: [20, 100],
    pricePerPack: 28000,
    isolationDays: 14,
    targets: 'Đạo ôn lá, đạo ôn cổ bông, cháy bìa lá',
    suitableCrops: ['Lúa']
  },
  {
    name: 'Amistar Top 325SC',
    active_ingredient: 'Azoxystrobin 200g/L + Difenoconazole 125g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    defaultDosagePerLiter: 0.6, // 15ml / 25L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 165000,
    isolationDays: 10,
    targets: 'Đốm vằn, đốm nâu, vàng lá, thán thư, mốc sương',
    suitableCrops: ['Lúa', 'Cà chua', 'Xoài', 'Dưa hấu', 'Sầu riêng', 'Ớt']
  },
  {
    name: 'Ridomil Gold 68WG',
    active_ingredient: 'Metalaxyl-M 40g/kg + Mancozeb 640g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    defaultDosagePerLiter: 2.8, // 50g / 16L
    unit: 'g',
    packSizes: [100, 500, 1000],
    pricePerPack: 65000,
    isolationDays: 7,
    targets: 'Sương mai, mốc sương, nứt thân xì mủ, chết ẻo',
    suitableCrops: ['Cà chua', 'Khoai tây', 'Sầu riêng', 'Hồ tiêu', 'Cây có múi']
  },
  {
    name: 'Antracol 70WP',
    active_ingredient: 'Propineb 700g/kg + Kẽm (Zn++)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    defaultDosagePerLiter: 2.5, // 40g / 16L
    unit: 'g',
    packSizes: [100, 1000],
    pricePerPack: 45000,
    isolationDays: 7,
    targets: 'Thán thư, đốm lá, mốc lá, áo giáp kẽm bảo vệ',
    suitableCrops: ['Xoài', 'Cà chua', 'Lúa', 'Thanh long', 'Hồ tiêu']
  },
  {
    name: 'Tilt Super 300EC',
    active_ingredient: 'Difenoconazole 150g/L + Propiconazole 150g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    defaultDosagePerLiter: 0.45, // 10-12ml / 25L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 140000,
    isolationDays: 14,
    targets: 'Lem lép hạt, vàng lá, đốm vằn, gỉ sắt',
    suitableCrops: ['Lúa', 'Cà phê', 'Đậu phộng']
  },
  {
    name: 'Anvil 5SC',
    active_ingredient: 'Hexaconazole 50g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    defaultDosagePerLiter: 1.0, // 20ml / 20L
    unit: 'ml',
    packSizes: [100, 1000],
    pricePerPack: 35000,
    isolationDays: 14,
    targets: 'Khô vằn, lem lép hạt, nấm hồng, rỉ sắt, phấn trắng',
    suitableCrops: ['Lúa', 'Cà phê', 'Cao su', 'Cây ăn trái']
  },
  {
    name: 'Aliette 800WG',
    active_ingredient: 'Fosetyl Aluminium 800g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    defaultDosagePerLiter: 2.0, // 30-40g / 16L
    unit: 'g',
    packSizes: [100, 1000],
    pricePerPack: 68000,
    isolationDays: 14,
    targets: 'Thối rễ, xì mủ, loét sọc miệng cạo, nấm Phytophthora',
    suitableCrops: ['Sầu riêng', 'Cây có múi', 'Hồ tiêu', 'Cao su']
  }
];

export default function PesticideDosingModal({
  isOpen,
  onClose,
  diagData = null,
  lang = 'vi',
  onAskAI = null
}) {
  // ── Khởi tạo tham số tính toán từ ngữ cảnh chẩn đoán ─────────────────────────
  const initialCrop = diagData?.crop_name || diagData?.crop || 'Lúa';

  // Tìm thuốc khuyến nghị phù hợp nhất từ kết quả chẩn đoán
  const matchedPreset = useMemo(() => {
    if (!diagData) return POPULAR_PESTICIDES_PRESETS[0];
    const diseaseStr = `${diagData.disease_name_vi || ''} ${diagData.disease_name || ''} ${diagData.raw_label || ''} ${JSON.stringify(diagData.treatment || '')}`.toLowerCase();
    
    // Ưu tiên khớp tên thuốc có trong treatment
    for (const preset of POPULAR_PESTICIDES_PRESETS) {
      if (diseaseStr.includes(preset.name.toLowerCase().split(' ')[0])) {
        return preset;
      }
    }
    // Khớp theo loại cây trồng
    for (const preset of POPULAR_PESTICIDES_PRESETS) {
      if (preset.suitableCrops.some(c => (diagData.crop_name || '').toLowerCase().includes(c.toLowerCase()))) {
        return preset;
      }
    }
    return POPULAR_PESTICIDES_PRESETS[0];
  }, [diagData]);

  const [overridePestName, setOverridePestName] = useState(null);
  const [overrideDosage, setOverrideDosage] = useState(null);
  const [overrideCanopy, setOverrideCanopy] = useState(null);

  const selectedPestName = overridePestName || matchedPreset.name;
  const customDosage = overrideDosage !== null ? overrideDosage : matchedPreset.defaultDosagePerLiter;
  const isFruitTree = ['Táo', 'Xoài', 'Sầu riêng', 'Cam', 'Cây có múi'].some(c => (diagData?.crop_name || '').includes(c));
  const canopyType = overrideCanopy || (isFruitTree ? 'fruit_tree' : 'foliage');

  const [tankCapacity, setTankCapacity] = useState(16); // 16L, 20L, 25L, 200L, 30L-drone, 50L-drone
  const [areaValue, setAreaValue] = useState(2); // 2 sào
  const [areaUnit, setAreaUnit] = useState('sao_bac'); // 'sao_bac' | 'sao_trung' | 'sao_nam' | 'ha' | 'm2'
  const [copied, setCopied] = useState(false);

  const activePesticide = useMemo(() => {
    return POPULAR_PESTICIDES_PRESETS.find(p => p.name === selectedPestName) || matchedPreset;
  }, [selectedPestName, matchedPreset]);

  // Cập nhật nồng độ khi đổi thuốc
  const handleSelectPesticide = (name) => {
    setOverridePestName(name);
    const p = POPULAR_PESTICIDES_PRESETS.find(item => item.name === name);
    if (p) {
      setOverrideDosage(p.defaultDosagePerLiter);
    }
  };

  // ── Tính toán khoa học nông học ─────────────────────────────────────────────
  const calculation = useMemo(() => {
    // 1. Quy đổi diện tích sang mét vuông (m²) và Hecta (ha)
    const unitMultipliers = {
      sao_bac: 360,
      sao_trung: 500,
      sao_nam: 1000,
      ha: 10000,
      m2: 1
    };
    const areaM2 = Math.max(1, (Number(areaValue) || 1) * (unitMultipliers[areaUnit] || 360));
    const areaHa = areaM2 / 10000;

    // 2. Hệ số điều chỉnh theo Cấp độ bệnh lâm sàng (Lesion Severity Stage)
    // Cấp 1 (Chớm bệnh): 1.0x | Cấp 2: 1.05x | Cấp 3 (Dịch): 1.2x | Cấp 4 (Nguy kịch): 1.25x
    const stageCode = diagData?.stage_code ?? (diagData?.lesion_staging?.stage_code ?? 2);
    let stageMultiplier = 1.0;
    if (stageCode === 1) stageMultiplier = 1.0;
    else if (stageCode === 2) stageMultiplier = 1.05;
    else if (stageCode === 3) stageMultiplier = 1.20;
    else if (stageCode === 4) stageMultiplier = 1.25;

    // 3. Định mức nước phun chuẩn bảo vệ thực vật
    const isDrone = tankCapacity === 30 || tankCapacity === 50;
    let waterRateLitersPerHa = 450; // Chuẩn lúa, hoa màu
    if (isDrone) {
      waterRateLitersPerHa = 25; // Phun siêu mịn ULV máy bay
    } else if (canopyType === 'fruit_tree') {
      waterRateLitersPerHa = 900; // Tán cây ăn quả dày, cần ướt đẫm 2 mặt lá
    }

    // 4. Tổng lượng nước thuốc cần chuẩn bị
    const totalWaterLitersExact = areaHa * waterRateLitersPerHa;
    // Làm tròn lên theo dung tích bình phun
    const totalTanks = Math.max(1, Math.ceil(totalWaterLitersExact / tankCapacity));
    const totalWaterLiters = totalTanks * tankCapacity;

    // 5. Lượng thuốc đong cho MỖI BÌNH
    const effectiveDosagePerL = (Number(customDosage) || activePesticide.defaultDosagePerLiter) * stageMultiplier;
    const dosePerTank = Number((effectiveDosagePerL * tankCapacity).toFixed(1));

    // 6. Tổng lượng thuốc cần dùng cho toàn bộ diện tích
    const totalChemical = Number((dosePerTank * totalTanks).toFixed(1));

    // 7. Quy đổi ra bao bì thương phẩm thực tế (Chai / Gói)
    const packSize = activePesticide.packSizes[0] || 100;
    const packsNeeded = Math.ceil(totalChemical / packSize);
    const leftover = Number((packsNeeded * packSize - totalChemical).toFixed(1));
    const estimatedCost = packsNeeded * activePesticide.pricePerPack;

    // 8. Dụng cụ đong thực tế cho nông dân
    let householdMeasure = '';
    if (activePesticide.formulation === 'liquid') {
      const capEstimate = (dosePerTank / 10).toFixed(1);
      householdMeasure = `~${capEstimate} nắp chai tiêu chuẩn (mỗi nắp 10ml)`;
    } else {
      const spoonEstimate = (dosePerTank / 15).toFixed(1);
      householdMeasure = `~${spoonEstimate} muỗng canh gạt ngang (mỗi muỗng ~15g)`;
    }

    return {
      areaM2,
      areaHa,
      stageCode,
      stageMultiplier,
      isDrone,
      waterRateLitersPerHa,
      totalWaterLiters,
      totalTanks,
      effectiveDosagePerL: Number(effectiveDosagePerL.toFixed(2)),
      dosePerTank,
      totalChemical,
      packSize,
      packsNeeded,
      leftover,
      estimatedCost,
      householdMeasure
    };
  }, [areaValue, areaUnit, tankCapacity, customDosage, activePesticide, canopyType, diagData]);

  // Sao chép hướng dẫn pha vào Clipboard
  const handleCopyGuide = () => {
    const text = `📋 HƯỚNG DẪN PHA BÌNH THUỐC BVTV AGRITECH:
• Thuốc: ${activePesticide.name} (${activePesticide.active_ingredient})
• Diện tích: ${areaValue} ${areaUnit === 'sao_bac' ? 'sào Bắc Bộ (360m²)' : areaUnit === 'sao_nam' ? 'công Nam Bộ (1000m²)' : areaUnit === 'ha' ? 'Hecta' : 'm²'}
• Thiết bị: Bình ${tankCapacity}L (${calculation.totalTanks} bình)
• Tổng nước: ${calculation.totalWaterLiters} Lít
👉 ĐONG MỖI BÌNH: ${calculation.dosePerTank} ${activePesticide.unit} (${calculation.householdMeasure})
• Tổng lượng thuốc: ${calculation.totalChemical} ${activePesticide.unit} (Cần mua ${calculation.packsNeeded} gói/chai ${calculation.packSize}${activePesticide.unit})
• Thời gian cách ly (PHI): ${activePesticide.isolationDays} ngày.`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Chuyển câu hỏi tính toán sang Cố Vấn AI Chatbot
  const handleConsultAIAboutDosing = () => {
    if (onAskAI) {
      const prompt = `Tôi đang chuẩn bị pha thuốc ${activePesticide.name} (${activePesticide.active_ingredient}) cho ${areaValue} ${areaUnit} cây ${initialCrop} bị bệnh.
Công thức đã tính:
- Loại bình: ${tankCapacity} Lít (cần phun ${calculation.totalTanks} bình, tổng ${calculation.totalWaterLiters}L nước).
- Liều đong: ${calculation.dosePerTank} ${activePesticide.unit} / bình.
Xin chuyên gia tư vấn:
1. Thuốc này có pha chung được với thuốc rầy/sâu hoặc phân bón lá không?
2. Thứ tự hòa tan và thời điểm phun xịt trong ngày tốt nhất?`;

      onAskAI(prompt, `Tư vấn kỹ thuật pha bình thuốc ${activePesticide.name} diện tích ${areaValue} ${areaUnit}`);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="clinical-modal-backdrop" onClick={onClose} style={{ zIndex: 10000 }}>
      <div className="clinical-modal-wrapper" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 880 }}>
        
        {/* Toolbar Header */}
        <div className="clinical-toolbar" style={{ border: '1px solid rgba(16, 185, 129, 0.4)', background: '#0e1713' }}>
          <div className="toolbar-left">
            <span className="toolbar-badge" style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid rgba(52, 211, 153, 0.3)' }}>
              🧮 {lang === 'en' ? 'PRECISION DOSING & TANK MIX CALCULATOR' : 'MÁY TÍNH LIỀU LƯỢNG PHA BÌNH THUỐC BVTV'}
            </span>
            <span className="toolbar-sub" style={{ color: '#9ca3af' }}>
              {lang === 'en' ? 'Calculated by AgriTech Agronomy Engine • 4 Rights Standard' : 'Chuẩn hóa định mức theo Nguyên tắc 4 Đúng & Cục Bảo vệ Thực vật'}
            </span>
          </div>
          <div className="toolbar-right">
            <button className="btn-close-modal" onClick={onClose} title={lang === 'en' ? 'Close' : 'Đóng'}>
              ✕
            </button>
          </div>
        </div>

        {/* Nội dung bảng tính toán chính */}
        <div style={{
          background: 'linear-gradient(145deg, #111a15 0%, #0d1410 100%)',
          border: '1px solid rgba(52, 211, 153, 0.25)',
          borderRadius: 16,
          padding: '24px 22px',
          color: '#e5e7eb',
          boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
        }}>

          {/* Banner thông báo ca bệnh đang được đồng bộ */}
          {diagData && (
            <div style={{
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(52, 211, 153, 0.3)',
              borderRadius: 12,
              padding: '10px 14px',
              marginBottom: 20,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              fontSize: 12
            }}>
              <div>
                <span style={{ color: 'var(--neon)', fontWeight: 800 }}>🌱 ĐỒNG BỘ CA BỆNH:</span>{' '}
                <strong>{initialCrop}</strong> bị <strong>{diagData.disease_name_vi || diagData.disease_name}</strong>{' '}
                <span style={{ color: '#9ca3af' }}>
                  ({diagData.severity_stage || `Cấp ${calculation.stageCode}`})
                </span>
              </div>
              <div style={{ color: '#a7f3d0', fontSize: 11 }}>
                🎯 Tự động tối ưu nồng độ theo mức độ tổn thương ({calculation.stageMultiplier}x)
              </div>
            </div>
          )}

          {/* Grid 2 Cột: Bên trái nhập liệu / Bên phải kết quả ra lò */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: 20, alignItems: 'start' }}>
            
            {/* ── CỘT TRÁI: NHẬP THAM SỐ THỰC ĐỊA ── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              
              {/* 1. Chọn Thuốc BVTV */}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#a7f3d0' }}>
                  1. Loại thuốc BVTV đặc trị:
                </label>
                <select
                  value={selectedPestName}
                  onChange={(e) => handleSelectPesticide(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: '#1a2720',
                    border: '1px solid rgba(52, 211, 153, 0.4)',
                    color: '#fff',
                    fontSize: 13,
                    fontWeight: 700,
                    outline: 'none'
                  }}
                >
                  {POPULAR_PESTICIDES_PRESETS.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} ({p.active_ingredient}) — {p.type}
                    </option>
                  ))}
                </select>
                <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 4 }}>
                  🎯 Đối tượng: {activePesticide.targets}
                </div>
              </div>

              {/* 2. Nhập Diện tích canh tác */}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#a7f3d0' }}>
                  2. Diện tích vườn cần phun:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 8 }}>
                  <input
                    type="number"
                    min="0.1"
                    step="0.5"
                    value={areaValue}
                    onChange={(e) => setAreaValue(Math.max(0.1, parseFloat(e.target.value) || 0))}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: '#1a2720',
                      border: '1px solid rgba(255,255,255,0.15)',
                      color: '#fff',
                      fontSize: 14,
                      fontWeight: 800,
                      outline: 'none'
                    }}
                  />
                  <select
                    value={areaUnit}
                    onChange={(e) => setAreaUnit(e.target.value)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: '#1a2720',
                      border: '1px solid rgba(255,255,255,0.15)',
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: 600,
                      outline: 'none'
                    }}
                  >
                    <option value="sao_bac">Sào Bắc Bộ (360 m²)</option>
                    <option value="sao_trung">Sào Trung Bộ (500 m²)</option>
                    <option value="sao_nam">Sào / Công Nam Bộ (1.000 m²)</option>
                    <option value="ha">Hécta (10.000 m²)</option>
                    <option value="m2">Mét vuông (m²)</option>
                  </select>
                </div>
                <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 4 }}>
                  Quy đổi: <strong>{calculation.areaM2.toLocaleString('vi-VN')} m²</strong> (~{(calculation.areaHa).toFixed(3)} ha)
                </div>
              </div>

              {/* 3. Chọn Dung tích bình & Loại thiết bị */}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#a7f3d0' }}>
                  3. Loại bình / Thiết bị phun:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {[
                    { cap: 16, label: 'Bình 16L', icon: '🎒', sub: 'Đeo vai cơ' },
                    { cap: 20, label: 'Bình 20L', icon: '⚡', sub: 'Chạy điện' },
                    { cap: 25, label: 'Bình 25L', icon: '🚜', sub: 'Gạt máy xăng' },
                    { cap: 200, label: 'Phuy 200L', icon: '🛢️', sub: 'Kéo dây vòi' },
                    { cap: 30, label: 'Drone 30L', icon: '🛸', sub: 'Phun sương ULV' },
                    { cap: 50, label: 'Drone 50L', icon: '🛸', sub: 'Drone công suất lớn' }
                  ].map((item) => (
                    <button
                      key={item.cap + item.label}
                      type="button"
                      onClick={() => setTankCapacity(item.cap)}
                      style={{
                        padding: '8px 6px',
                        borderRadius: 8,
                        background: tankCapacity === item.cap ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.03)',
                        border: tankCapacity === item.cap ? '1.5px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                        color: tankCapacity === item.cap ? '#34d399' : '#d1d5db',
                        cursor: 'pointer',
                        textAlign: 'center',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ fontSize: 15 }}>{item.icon}</div>
                      <div style={{ fontSize: 11, fontWeight: 800 }}>{item.label}</div>
                      <div style={{ fontSize: 9.5, color: '#9ca3af' }}>{item.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Loại tán cây trồng */}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#a7f3d0' }}>
                  4. Đặc điểm tán lá & Nhu cầu nước:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setOverrideCanopy('foliage')}
                    style={{
                      padding: '8px',
                      borderRadius: 8,
                      background: canopyType === 'foliage' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255,255,255,0.03)',
                      border: canopyType === 'foliage' ? '1px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                      color: canopyType === 'foliage' ? '#34d399' : '#9ca3af',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    🌾 Lúa / Hoa màu / Rau<br/>
                    <span style={{ fontSize: 10, fontWeight: 400 }}>(Định mức 450L/ha)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverrideCanopy('fruit_tree')}
                    style={{
                      padding: '8px',
                      borderRadius: 8,
                      background: canopyType === 'fruit_tree' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255,255,255,0.03)',
                      border: canopyType === 'fruit_tree' ? '1px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                      color: canopyType === 'fruit_tree' ? '#34d399' : '#9ca3af',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    🌳 Cây ăn trái / Sầu riêng / Táo<br/>
                    <span style={{ fontSize: 10, fontWeight: 400 }}>(Định mức 900L/ha)</span>
                  </button>
                </div>
              </div>

            </div>

            {/* ── CỘT PHẢI: KẾT QUẢ ĐONG THUỐC CHI TIẾT ── */}
            <div style={{
              background: 'rgba(0, 0, 0, 0.35)',
              border: '1.5px solid rgba(52, 211, 153, 0.4)',
              borderRadius: 14,
              padding: '18px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--neon)', textTransform: 'uppercase' }}>
                  🎯 KẾT QUẢ PHA BÌNH CHÍNH XÁC:
                </span>
                <span style={{ fontSize: 11, background: 'rgba(16,185,129,0.15)', color: '#34d399', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                  PHI: {activePesticide.isolationDays} ngày
                </span>
              </div>

              {/* CARD TO: ĐONG VÀO MỖI BÌNH */}
              <div style={{
                background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.25) 100%)',
                border: '1.5px solid var(--neon)',
                borderRadius: 12,
                padding: '14px 16px',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: 11.5, color: '#d1fae5', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
                  LƯỢNG THUỐC ĐONG CHO MỖI BÌNH {tankCapacity}L:
                </div>
                <div style={{ fontSize: 32, fontWeight: 900, color: '#34d399', margin: '4px 0' }}>
                  {calculation.dosePerTank} <span style={{ fontSize: 20 }}>{activePesticide.unit}</span>
                </div>
                <div style={{ fontSize: 13, color: '#fbbf24', fontWeight: 700, textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}>
                  👉 {calculation.householdMeasure}
                </div>
              </div>

              {/* THÔNG SỐ TOÀN VƯỜN */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ color: '#9ca3af', fontSize: 11 }}>Số bình cần phun:</div>
                  <strong style={{ fontSize: 16, color: '#fff' }}>{calculation.totalTanks} bình</strong>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ color: '#9ca3af', fontSize: 11 }}>Tổng lượng nước:</div>
                  <strong style={{ fontSize: 16, color: '#fff' }}>{calculation.totalWaterLiters} Lít</strong>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ color: '#9ca3af', fontSize: 11 }}>Tổng thuốc cả vườn:</div>
                  <strong style={{ fontSize: 16, color: '#f59e0b' }}>{calculation.totalChemical} {activePesticide.unit}</strong>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ color: '#9ca3af', fontSize: 11 }}>Cần mua ở đại lý:</div>
                  <strong style={{ fontSize: 14, color: '#a7f3d0' }}>
                    {calculation.packsNeeded} gói/chai ({calculation.packSize}{activePesticide.unit})
                  </strong>
                </div>
              </div>

              {/* Hướng dẫn thứ tự hòa tan (Tank Mixing Steps) */}
              <div style={{
                background: 'rgba(0,0,0,0.25)',
                borderLeft: '3px solid #3b82f6',
                padding: '8px 12px',
                borderRadius: '0 8px 8px 0',
                fontSize: 11.5,
                lineHeight: 1.45,
                color: '#d1d5db'
              }}>
                <strong style={{ color: '#60a5fa' }}>💡 Quy tắc pha chuẩn:</strong> Đổ 1/3 nước sạch vào bình → Đong {calculation.dosePerTank}{activePesticide.unit} thuốc vào ca nhỏ khuấy tan → Rót vào bình → Bổ sung nước đủ {tankCapacity}L và lắc đều trước khi phun.
              </div>

              {/* Nút Hành Động: Copy & Hỏi Cố Vấn AI */}
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn-dark"
                  onClick={handleCopyGuide}
                  style={{ flex: 1, fontSize: 12, padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                >
                  <span>{copied ? '✅' : '📋'}</span>
                  <span>{copied ? 'Đã sao chép!' : 'Sao chép hướng dẫn'}</span>
                </button>
                {onAskAI && (
                  <button
                    type="button"
                    className="btn-neon"
                    onClick={handleConsultAIAboutDosing}
                    style={{ flex: 1.2, fontSize: 12, padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontWeight: 800 }}
                  >
                    <span>💬</span>
                    <span>Hỏi AI về cách pha này</span>
                  </button>
                )}
              </div>

            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
