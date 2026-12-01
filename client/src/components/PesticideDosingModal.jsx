import React, { useState, useMemo } from 'react';

/**
 * Danh mục các loại thuốc bảo vệ thực vật phổ biến tại Việt Nam
 * kèm định mức khuyến cáo của nhà sản xuất (Cục BVTV / Syngenta / Bayer / Corteva / Lộc Trời)
 */
const POPULAR_PESTICIDES_PRESETS = [
  {
    id: 'score_250ec',
    name: 'Score 250EC',
    active_ingredient: 'Difenoconazole 250g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 0.4, // 0.3 - 0.5 ml / L (pha 6-8ml/16L)
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 95000,
    isolationDays: 7,
    targets: 'Ghẻ táo, Đốm lá, Thán thư, Rỉ sắt, Phấn trắng',
    suitableCrops: ['Táo', 'Cà chua', 'Xoài', 'Cà phê', 'Thanh long', 'Cây có múi']
  },
  {
    id: 'beam_75wp',
    name: 'Beam 75WP',
    active_ingredient: 'Tricyclazole 750g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.1, // 15-20g / 16L
    unit: 'g',
    packSizes: [20, 100],
    pricePerPack: 28000,
    isolationDays: 14,
    targets: 'Đạo ôn lá, đạo ôn cổ bông, cháy bìa lá',
    suitableCrops: ['Lúa']
  },
  {
    id: 'amistar_top_325sc',
    name: 'Amistar Top 325SC',
    active_ingredient: 'Azoxystrobin 200g/L + Difenoconazole 125g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 0.6, // 15ml / 25L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 165000,
    isolationDays: 10,
    targets: 'Đốm vằn, đốm nâu, vàng lá, thán thư, mốc sương',
    suitableCrops: ['Lúa', 'Cà chua', 'Xoài', 'Dưa hấu', 'Sầu riêng', 'Ớt']
  },
  {
    id: 'ridomil_gold_68wg',
    name: 'Ridomil Gold 68WG',
    active_ingredient: 'Metalaxyl-M 40g/kg + Mancozeb 640g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 2.8, // 50g / 16L
    unit: 'g',
    packSizes: [100, 500, 1000],
    pricePerPack: 65000,
    isolationDays: 7,
    targets: 'Sương mai, mốc sương, nứt thân xì mủ, chết ẻo',
    suitableCrops: ['Cà chua', 'Khoai tây', 'Sầu riêng', 'Hồ tiêu', 'Cây có múi']
  },
  {
    id: 'antracol_70wp',
    name: 'Antracol 70WP',
    active_ingredient: 'Propineb 700g/kg + Kẽm (Zn++)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 2.5, // 40g / 16L
    unit: 'g',
    packSizes: [100, 1000],
    pricePerPack: 45000,
    isolationDays: 7,
    targets: 'Thán thư, đốm lá, mốc lá, áo giáp kẽm bảo vệ',
    suitableCrops: ['Xoài', 'Cà chua', 'Lúa', 'Thanh long', 'Hồ tiêu']
  },
  {
    id: 'tilt_super_300ec',
    name: 'Tilt Super 300EC',
    active_ingredient: 'Difenoconazole 150g/L + Propiconazole 150g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 0.45, // 10-12ml / 25L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 140000,
    isolationDays: 14,
    targets: 'Lem lép hạt, vàng lá, đốm vằn, gỉ sắt',
    suitableCrops: ['Lúa', 'Cà phê', 'Đậu phộng']
  },
  {
    id: 'anvil_5sc',
    name: 'Anvil 5SC',
    active_ingredient: 'Hexaconazole 50g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.0, // 20ml / 20L
    unit: 'ml',
    packSizes: [100, 1000],
    pricePerPack: 35000,
    isolationDays: 14,
    targets: 'Khô vằn, lem lép hạt, nấm hồng, rỉ sắt, phấn trắng',
    suitableCrops: ['Lúa', 'Cà phê', 'Cao su', 'Cây ăn trái']
  },
  {
    id: 'aliette_800wg',
    name: 'Aliette 800WG',
    active_ingredient: 'Fosetyl Aluminium 800g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 2.0, // 30-40g / 16L
    unit: 'g',
    packSizes: [100, 1000],
    pricePerPack: 68000,
    isolationDays: 14,
    targets: 'Thối rễ, xì mủ, loét sọc miệng cạo, nấm Phytophthora',
    suitableCrops: ['Sầu riêng', 'Cây có múi', 'Hồ tiêu', 'Cao su']
  },
  {
    id: 'radiant_60sc',
    name: 'Radiant 60SC',
    active_ingredient: 'Spinetoram 60g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ SÂU SINH HỌC',
    type_code: 'pest',
    defaultDosagePerLiter: 0.5, // 15ml / 25-30L (0.4-0.6ml/L)
    unit: 'ml',
    packSizes: [15, 50, 100],
    pricePerPack: 52000,
    isolationDays: 3,
    targets: 'Bọ trĩ, sâu tơ, sâu xanh da láng, dòi đục lá',
    suitableCrops: ['Cà chua', 'Ớt', 'Dưa hấu', 'Hoa hồng', 'Lúa', 'Bắp cải']
  },
  {
    id: 'confidor_200sl',
    name: 'Confidor 200SL',
    active_ingredient: 'Imidacloprid 200g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ RẦY & RỆP',
    type_code: 'pest',
    defaultDosagePerLiter: 0.5, // 20ml / 40L (0.5ml/L)
    unit: 'ml',
    packSizes: [20, 100],
    pricePerPack: 48000,
    isolationDays: 7,
    targets: 'Rầy nâu, rầy mềm, rệp sáp, rầy chổng cánh',
    suitableCrops: ['Cây có múi', 'Cà phê', 'Lúa', 'Hồ tiêu', 'Rau ăn lá']
  },
  {
    id: 'kasumin_2sl',
    name: 'Kasumin 2SL',
    active_ingredient: 'Kasugamycin 2%',
    formulation: 'liquid',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 1.5, // 20-30ml / 16L (1.5ml/L)
    unit: 'ml',
    packSizes: [100, 450],
    pricePerPack: 42000,
    isolationDays: 7,
    targets: 'Bạc lá lúa, đốm sọc vi khuẩn, loét cam chanh, thối nhũn bắp cải',
    suitableCrops: ['Lúa', 'Bắp cải', 'Cam', 'Bưởi', 'Hành tỏi']
  },
  {
    id: 'custom_pest',
    name: 'Custom',
    active_ingredient: 'Tự nhập theo nhãn bao bì',
    formulation: 'liquid',
    type: 'THUỐC TỰ NHẬP',
    type_code: 'custom',
    defaultDosagePerLiter: 1.0,
    unit: 'ml',
    packSizes: [100],
    pricePerPack: 50000,
    isolationDays: 7,
    targets: 'Tùy chỉnh theo đơn thuốc ngoài đại lý',
    suitableCrops: ['Mọi loại cây']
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

  // Tìm thuốc khuyến nghị phù hợp nhất từ kết quả chẩn đoán (nếu có diagData)
  const matchedPreset = useMemo(() => {
    if (!diagData) return null;
    const diseaseStr = `${diagData.disease_name_vi || ''} ${diagData.disease_name || ''} ${diagData.raw_label || ''} ${JSON.stringify(diagData.treatment || '')}`.toLowerCase();
    
    // Ưu tiên khớp tên thuốc có trong treatment
    for (const preset of POPULAR_PESTICIDES_PRESETS) {
      if (preset.name !== 'Custom' && diseaseStr.includes(preset.name.toLowerCase().split(' ')[0])) {
        return preset;
      }
    }
    // Khớp theo loại cây trồng
    for (const preset of POPULAR_PESTICIDES_PRESETS) {
      if (preset.name !== 'Custom' && preset.suitableCrops.some(c => (diagData.crop_name || '').toLowerCase().includes(c.toLowerCase()))) {
        return preset;
      }
    }
    return POPULAR_PESTICIDES_PRESETS[0];
  }, [diagData]);

  // Nếu mở từ kết quả chẩn đoán bệnh -> tự chọn thuốc đề xuất
  // Nếu mở trực tiếp tự do (không qua chẩn đoán) -> khởi tạo trống để người dùng tự chọn thuốc!
  const [selectedPestName, setSelectedPestName] = useState(diagData && matchedPreset ? matchedPreset.name : '');
  const [customDosage, setCustomDosage] = useState(1.0);
  const [customUnit, setCustomUnit] = useState('ml');
  const [customName, setCustomName] = useState('Thuốc tự nhập');
  const [overrideCanopy, setOverrideCanopy] = useState(null);

  // Modal bảng chọn thuốc BVTV chuyên dụng (Custom Pesticide Picker Modal)
  const [showPestPicker, setShowPestPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerTab, setPickerTab] = useState('all'); // 'all' | 'fungus' | 'pest' | 'bacteria' | 'custom'

  // Cập nhật khi diagData thay đổi (render-time sync theo chuẩn React)
  const [prevDiagData, setPrevDiagData] = useState(diagData);
  if (diagData !== prevDiagData) {
    setPrevDiagData(diagData);
    if (diagData && matchedPreset) {
      setSelectedPestName(matchedPreset.name);
      setCustomDosage(matchedPreset.defaultDosagePerLiter);
      setCustomUnit(matchedPreset.unit);
    } else if (!diagData) {
      setSelectedPestName((prev) => prev || '');
    }
  }

  // Chế độ tính toán: 'single_tank' (Pha theo 1 bình xịt) | 'by_area' (Tính theo diện tích cả vườn)
  const [calcMode, setCalcMode] = useState('single_tank');

  // Dung tích bình phun (Hỗ trợ từ bình mini 1.5L, 2L, 5L, 8L đến 16L, 20L, 25L, 200L, Drone, hoặc tự gõ)
  const [tankCapacity, setTankCapacity] = useState(2); // Mặc định bình 2L cầm tay hoặc chuyển sang 16L
  const [isCustomTank, setIsCustomTank] = useState(false);
  const [customTankInput, setCustomTankInput] = useState('2');

  const [areaValue, setAreaValue] = useState(50); // 50m2 hoặc 1 sào
  const [areaUnit, setAreaUnit] = useState('m2'); // 'm2' | 'sao_bac' | 'sao_trung' | 'sao_nam' | 'ha'
  const [copied, setCopied] = useState(false);

  const activePesticide = useMemo(() => {
    if (!selectedPestName) return null;
    const p = POPULAR_PESTICIDES_PRESETS.find(item => item.name === selectedPestName);
    if (!p) return POPULAR_PESTICIDES_PRESETS[0];
    if (p.name === 'Custom') {
      return {
        ...p,
        name: customName || 'Thuốc tự nhập',
        defaultDosagePerLiter: customDosage,
        unit: customUnit
      };
    }
    return p;
  }, [selectedPestName, customName, customDosage, customUnit]);

  // Chọn thuốc từ bảng chọn
  const handleSelectFromPicker = (preset) => {
    if (preset.name === 'Custom') {
      setSelectedPestName('Custom');
    } else {
      setSelectedPestName(preset.name);
      setCustomDosage(preset.defaultDosagePerLiter);
      setCustomUnit(preset.unit);
    }
    setShowPestPicker(false);
  };

  const isFruitTree = ['Táo', 'Xoài', 'Sầu riêng', 'Cam', 'Cây có múi'].some(c => (diagData?.crop_name || '').includes(c));
  const canopyType = overrideCanopy || (isFruitTree ? 'fruit_tree' : 'foliage');

  // Lấy dung tích bình thực tế
  const effectiveTankCapacity = useMemo(() => {
    if (isCustomTank) {
      return Math.max(0.5, parseFloat(customTankInput) || 2);
    }
    return Number(tankCapacity) || 2;
  }, [isCustomTank, customTankInput, tankCapacity]);

  // Danh sách thuốc được lọc trong Bảng chọn
  const filteredPresetsForPicker = useMemo(() => {
    return POPULAR_PESTICIDES_PRESETS.filter((p) => {
      // Tab filter
      if (pickerTab === 'fungus' && p.type_code !== 'fungus') return false;
      if (pickerTab === 'pest' && p.type_code !== 'pest') return false;
      if (pickerTab === 'bacteria' && p.type_code !== 'bacteria') return false;
      if (pickerTab === 'custom' && p.type_code !== 'custom') return false;

      // Search filter
      if (!pickerSearch.trim()) return true;
      const q = pickerSearch.toLowerCase().trim();
      return (
        p.name.toLowerCase().includes(q) ||
        p.active_ingredient.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        p.targets.toLowerCase().includes(q) ||
        p.suitableCrops.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [pickerSearch, pickerTab]);

  // ── Tính toán khoa học nông học & Quy đổi dụng cụ đong cho nông dân ────────────
  const calculation = useMemo(() => {
    if (!activePesticide) return null;

    // 1. Quy đổi diện tích sang mét vuông (m²) và Hecta (ha)
    const unitMultipliers = {
      m2: 1,
      sao_bac: 360,
      sao_trung: 500,
      sao_nam: 1000,
      ha: 10000
    };
    const areaM2 = Math.max(1, (Number(areaValue) || 1) * (unitMultipliers[areaUnit] || 1));
    const areaHa = areaM2 / 10000;

    // 2. Hệ số điều chỉnh theo Cấp độ bệnh lâm sàng (Lesion Severity Stage)
    const stageCode = diagData?.stage_code ?? (diagData?.lesion_staging?.stage_code ?? 2);
    let stageMultiplier = 1.0;
    if (diagData) {
      if (stageCode === 1) stageMultiplier = 1.0;
      else if (stageCode === 2) stageMultiplier = 1.05;
      else if (stageCode === 3) stageMultiplier = 1.20;
      else if (stageCode === 4) stageMultiplier = 1.25;
    }

    // 3. Định mức nước phun chuẩn bảo vệ thực vật
    const isDrone = effectiveTankCapacity === 30 || effectiveTankCapacity === 50;
    let waterRateLitersPerHa = 450; // Chuẩn lúa, hoa màu
    if (isDrone) {
      waterRateLitersPerHa = 25; // Phun siêu mịn ULV máy bay
    } else if (canopyType === 'fruit_tree') {
      waterRateLitersPerHa = 900; // Tán cây ăn quả dày, cần ướt đẫm 2 mặt lá
    }

    // 4. Lượng thuốc đong cho MỖI BÌNH (ml hoặc g)
    const effectiveDosagePerL = (Number(customDosage) || activePesticide.defaultDosagePerLiter) * stageMultiplier;
    const dosePerTank = Number((effectiveDosagePerL * effectiveTankCapacity).toFixed(1));

    // 5. Tính toán theo diện tích (nếu ở chế độ by_area)
    const totalWaterLitersExact = areaHa * waterRateLitersPerHa;
    const totalTanks = Math.max(1, Math.ceil(totalWaterLitersExact / effectiveTankCapacity));
    const totalWaterLiters = calcMode === 'single_tank' ? effectiveTankCapacity : totalTanks * effectiveTankCapacity;
    const totalChemical = calcMode === 'single_tank'
      ? dosePerTank
      : Number((dosePerTank * totalTanks).toFixed(1));

    // 6. Quy đổi bao bì thương phẩm
    const packSize = activePesticide.packSizes?.[0] || 100;
    const packsNeeded = Math.ceil(totalChemical / packSize);
    const leftover = Number((packsNeeded * packSize - totalChemical).toFixed(1));
    const estimatedCost = packsNeeded * (activePesticide.pricePerPack || 0);

    // 7. DỤNG CỤ ĐONG THỰC TẾ CHO NÔNG DÂN & BÌNH NHỎ (Ống tiêm, giọt, muỗng, nắp chai)
    let householdMeasure = '';
    const unit = activePesticide.unit;

    if (unit === 'ml') {
      if (dosePerTank < 1.0) {
        const drops = Math.round(dosePerTank * 20);
        householdMeasure = `~${drops} giọt (hoặc rút đúng ${dosePerTank}ml bằng ống tiêm y tế; 1ml ≈ 20 giọt)`;
      } else if (dosePerTank <= 3.0) {
        const drops = Math.round(dosePerTank * 20);
        householdMeasure = `Rút đúng ${dosePerTank}ml bằng ống tiêm y tế (mua ~2.000đ ở tiệm thuốc) hoặc khoảng ~${drops} giọt`;
      } else if (dosePerTank <= 8.0) {
        const tsp = (dosePerTank / 5).toFixed(1);
        householdMeasure = `~${tsp} thìa cà phê (1 thìa nhỏ ≈ 5ml) hoặc ống tiêm ${dosePerTank}ml`;
      } else {
        const capEstimate = (dosePerTank / 10).toFixed(1);
        householdMeasure = `~${capEstimate} nắp chai tiêu chuẩn (mỗi nắp ~10ml)`;
      }
    } else {
      // Dạng bột (g)
      if (dosePerTank < 2.0) {
        householdMeasure = `~${dosePerTank}g (khoảng 1/2 muỗng nhỏ sữa chua gạt ngang)`;
      } else if (dosePerTank <= 6.0) {
        const tsp = (dosePerTank / 5).toFixed(1);
        householdMeasure = `~${tsp} thìa cà phê gạt ngang (1 thìa cafe ≈ 5g)`;
      } else {
        const spoonEstimate = (dosePerTank / 15).toFixed(1);
        householdMeasure = `~${spoonEstimate} muỗng canh gạt ngang (mỗi muỗng canh ≈ 15g)`;
      }
    }

    return {
      areaM2,
      areaHa,
      stageCode,
      stageMultiplier,
      isDrone,
      waterRateLitersPerHa,
      effectiveTankCapacity,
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
  }, [areaValue, areaUnit, effectiveTankCapacity, customDosage, activePesticide, canopyType, diagData, calcMode]);

  // Sao chép hướng dẫn pha vào Clipboard
  const handleCopyGuide = () => {
    if (!calculation || !activePesticide) return;
    const text = `📋 HƯỚNG DẪN PHA BÌNH THUỐC BVTV AGRITECH:
• Thuốc: ${activePesticide.name} (${activePesticide.active_ingredient})
• Chế độ: ${calcMode === 'single_tank' ? `Pha 1 bình ${effectiveTankCapacity}L` : `Phun cho ${areaValue} ${areaUnit} (cần ${calculation.totalTanks} bình, ${calculation.totalWaterLiters}L nước)`}
👉 ĐONG CHO MỖI BÌNH ${effectiveTankCapacity}L: ${calculation.dosePerTank} ${activePesticide.unit}
👉 DỤNG CỤ ĐONG: ${calculation.householdMeasure}
• Nồng độ định mức: ${calculation.effectiveDosagePerL} ${activePesticide.unit}/Lít nước
• Thời gian cách ly (PHI): ${activePesticide.isolationDays} ngày.`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Chuyển câu hỏi tính toán sang Cố Vấn AI Chatbot
  const handleConsultAIAboutDosing = () => {
    if (onAskAI && activePesticide && calculation) {
      const prompt = `Tôi đang chuẩn bị pha thuốc ${activePesticide.name} (${activePesticide.active_ingredient}) cho bình ${effectiveTankCapacity} Lít cây ${initialCrop}.
Công thức đã tính:
- Loại bình: ${effectiveTankCapacity} Lít.
- Liều đong: ${calculation.dosePerTank} ${activePesticide.unit} (${calculation.householdMeasure}).
Xin chuyên gia nông nghiệp tư vấn giúp tôi:
1. Thuốc này có pha chung được với thuốc rầy/sâu hoặc phân bón lá không?
2. Cách hòa tan an toàn và thời điểm phun xịt trong ngày tốt nhất?`;

      onAskAI(prompt, `Tư vấn kỹ thuật pha bình thuốc ${activePesticide.name} cho bình ${effectiveTankCapacity}L`);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="clinical-modal-backdrop" onClick={onClose} style={{ zIndex: 10000 }}>
      <div className="clinical-modal-wrapper" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 940, position: 'relative' }}>
        
        {/* Toolbar Header */}
        <div className="clinical-toolbar" style={{ border: '1px solid rgba(16, 185, 129, 0.4)', background: '#0e1713' }}>
          <div className="toolbar-left">
            <span className="toolbar-badge" style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid rgba(52, 211, 153, 0.3)' }}>
              🧮 {lang === 'en' ? 'PRECISION DOSING & TANK MIX CALCULATOR' : 'MÁY TÍNH LIỀU LƯỢNG PHA BÌNH THUỐC BVTV'}
            </span>
            <span className="toolbar-sub" style={{ color: '#9ca3af' }}>
              {lang === 'en' ? 'Support from 1.5L mini hand sprayers to 200L tanks & Drones • 4 Rights Standard' : 'Hỗ trợ từ bình xịt mini 1.5L - 2L đến phuy 200L & Drone • Chuẩn 4 Đúng'}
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
          padding: '22px 20px',
          color: '#e5e7eb',
          boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
        }}>

          {/* Banner thông báo đồng bộ theo ca bệnh (nếu có diagData) */}
          {diagData ? (
            <div style={{
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(52, 211, 153, 0.35)',
              borderRadius: 12,
              padding: '10px 14px',
              marginBottom: 18,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              fontSize: 12
            }}>
              <div>
                <span style={{ color: 'var(--neon)', fontWeight: 800 }}>🌱 ĐỒNG BỘ TỪ KẾT QUẢ QUÉT:</span>{' '}
                <strong>{initialCrop}</strong> bị <strong>{diagData.disease_name_vi || diagData.disease_name}</strong>{' '}
                <span style={{ color: '#9ca3af' }}>
                  ({diagData.severity_stage || `Cấp ${calculation?.stageCode || 2}`})
                </span>
                {matchedPreset && (
                  <span style={{ marginLeft: 8, color: '#34d399', fontWeight: 700 }}>
                    → Đã gợi ý thuốc đặc trị: <u>{matchedPreset.name}</u>
                  </span>
                )}
              </div>
              <div style={{ color: '#a7f3d0', fontSize: 11 }}>
                🎯 Bạn hoàn toàn có thể đổi sang thuốc khác hoặc chỉnh dung tích bình bên dưới
              </div>
            </div>
          ) : (
            <div style={{
              background: 'rgba(59, 130, 246, 0.08)',
              border: '1px solid rgba(59, 130, 246, 0.25)',
              borderRadius: 12,
              padding: '8px 14px',
              marginBottom: 16,
              fontSize: 12,
              color: '#93c5fd',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <span>💡 <strong>Chế độ tính toán độc lập:</strong> Bấm vào thẻ thuốc bên dưới để mở Bảng chọn thuốc chuẩn hóa.</span>
              <span style={{ fontSize: 11, color: '#bfdbfe' }}>Hỗ trợ cả bình nhỏ 1.5L - 2L</span>
            </div>
          )}

          {/* Tabs chuyển đổi chế độ tính toán: Pha 1 bình vs Tính theo diện tích */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <button
              type="button"
              onClick={() => setCalcMode('single_tank')}
              style={{
                flex: 1,
                padding: '10px 14px',
                borderRadius: 10,
                background: calcMode === 'single_tank' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255,255,255,0.03)',
                border: calcMode === 'single_tank' ? '1.5px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                color: calcMode === 'single_tank' ? '#34d399' : '#9ca3af',
                fontWeight: 800,
                fontSize: 13,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                transition: 'all 0.15s ease'
              }}
            >
              <span>🧴</span>
              <span>Pha theo 1 bình xịt (Nhanh & Tiện lợi cho bình nhỏ)</span>
            </button>
            <button
              type="button"
              onClick={() => setCalcMode('by_area')}
              style={{
                flex: 1,
                padding: '10px 14px',
                borderRadius: 10,
                background: calcMode === 'by_area' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255,255,255,0.03)',
                border: calcMode === 'by_area' ? '1.5px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                color: calcMode === 'by_area' ? '#34d399' : '#9ca3af',
                fontWeight: 800,
                fontSize: 13,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                transition: 'all 0.15s ease'
              }}
            >
              <span>🌾</span>
              <span>Tính theo diện tích vườn (Quy mô sào / ha / mua thuốc)</span>
            </button>
          </div>

          {/* Grid 2 Cột: Bên trái nhập liệu / Bên phải kết quả ra lò */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 18, alignItems: 'start' }}>
            
            {/* ── CỘT TRÁI: NHẬP THAM SỐ THỰC ĐỊA ── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              
              {/* 1. BẢNG CHỌN THUỐC BVTV CHUYÊN NGHIỆP (Thay thế hoàn toàn select xấu) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#a7f3d0' }}>
                    1. Loại thuốc BVTV cần pha:
                  </label>
                  {selectedPestName && (
                    <span style={{ fontSize: 11, color: '#34d399', fontWeight: 700 }}>
                      ✓ Đã chọn thuốc
                    </span>
                  )}
                </div>

                {/* Khối kích hoạt mở Bảng chọn thuốc (Custom Trigger Card) */}
                {selectedPestName ? (
                  <div
                    onClick={() => setShowPestPicker(true)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1.5px solid var(--neon)',
                      boxShadow: '0 0 16px rgba(52, 211, 153, 0.12)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.2s ease'
                    }}
                    title="Bấm để mở Bảng tra cứu & Đổi thuốc khác"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                      <div style={{
                        fontSize: 22,
                        background: 'rgba(16, 185, 129, 0.2)',
                        width: 42,
                        height: 42,
                        borderRadius: 10,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        {activePesticide?.type.includes('NẤM') ? '🍄' : activePesticide?.type.includes('SÂU') ? '🐛' : activePesticide?.type.includes('VI KHUẨN') ? '🦠' : '🧪'}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 15, color: '#fff', fontWeight: 900 }}>{activePesticide?.name}</span>
                          <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 6, background: 'rgba(52, 211, 153, 0.2)', color: '#34d399', fontWeight: 800 }}>
                            {activePesticide?.type}
                          </span>
                          <span style={{ fontSize: 11, color: '#a7f3d0', fontWeight: 700 }}>
                            • {customDosage} {customUnit}/L
                          </span>
                        </div>
                        <div style={{ fontSize: 11.5, color: '#9ca3af', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          Hoạt chất: <strong style={{ color: '#d1d5db' }}>{activePesticide?.active_ingredient}</strong>
                        </div>
                      </div>
                    </div>
                    <div style={{
                      padding: '6px 12px',
                      fontSize: 11.5,
                      fontWeight: 800,
                      borderRadius: 8,
                      background: 'rgba(255,255,255,0.08)',
                      color: '#34d399',
                      marginLeft: 8,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4
                    }}>
                      <span>Đổi thuốc</span>
                      <span>▾</span>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => setShowPestPicker(true)}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 12,
                      background: 'rgba(245, 158, 11, 0.08)',
                      border: '1.5px dashed rgba(245, 158, 11, 0.55)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.2s ease'
                    }}
                    title="Bấm để mở Bảng tra cứu & Chọn thuốc BVTV"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{
                        fontSize: 22,
                        background: 'rgba(245,158,11,0.15)',
                        width: 42,
                        height: 42,
                        borderRadius: 10,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        🔍
                      </div>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#fbbf24' }}>
                          Bấm vào đây để mở Bảng chọn thuốc BVTV...
                        </div>
                        <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
                          Có tìm kiếm theo tên, hoạt chất, sâu bệnh hoặc tự nhập thuốc riêng
                        </div>
                      </div>
                    </div>
                    <div style={{
                      padding: '6px 14px',
                      fontSize: 11.5,
                      fontWeight: 800,
                      borderRadius: 8,
                      background: 'var(--neon)',
                      color: '#07110d',
                      boxShadow: '0 2px 10px rgba(31, 214, 117, 0.3)'
                    }}>
                      Mở bảng chọn ➔
                    </div>
                  </div>
                )}

                {/* Nếu chọn Tự nhập hoặc muốn chỉnh nồng độ */}
                {selectedPestName === 'Custom' && (
                  <div style={{ marginTop: 10, padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: '#d1d5db', width: 90 }}>Tên thuốc:</span>
                      <input
                        type="text"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder="Nhập tên thuốc của bạn..."
                        style={{ flex: 1, padding: '6px 10px', borderRadius: 8, background: '#111a15', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', fontSize: 13 }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: '#d1d5db', width: 90 }}>Định mức bao bì:</span>
                      <input
                        type="number"
                        step="0.1"
                        min="0.01"
                        value={customDosage}
                        onChange={(e) => setCustomDosage(parseFloat(e.target.value) || 0.1)}
                        style={{ width: 80, padding: '6px 10px', borderRadius: 8, background: '#111a15', border: '1px solid var(--neon)', color: '#fff', fontSize: 13, fontWeight: 700 }}
                      />
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          type="button"
                          onClick={() => setCustomUnit('ml')}
                          style={{
                            padding: '6px 10px',
                            borderRadius: 6,
                            background: customUnit === 'ml' ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.04)',
                            border: customUnit === 'ml' ? '1px solid var(--neon)' : '1px solid rgba(255,255,255,0.1)',
                            color: customUnit === 'ml' ? '#34d399' : '#9ca3af',
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          💧 ml / Lít
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomUnit('g')}
                          style={{
                            padding: '6px 10px',
                            borderRadius: 6,
                            background: customUnit === 'g' ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.04)',
                            border: customUnit === 'g' ? '1px solid var(--neon)' : '1px solid rgba(255,255,255,0.1)',
                            color: customUnit === 'g' ? '#34d399' : '#9ca3af',
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          🌾 g / Lít
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. CHỌN DUNG TÍCH BÌNH PHUN (ĐẶC BIỆT CHÚ TRỌNG BÌNH NHỎ) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#a7f3d0' }}>
                    2. Loại bình / Thiết bị phun bạn đang có:
                  </label>
                  <span style={{ fontSize: 11, color: '#34d399', fontWeight: 700 }}>
                    Đang chọn: Bình {effectiveTankCapacity} Lít
                  </span>
                </div>

                {/* Phân nhóm rõ ràng: Bình nhỏ gia đình / Bình đeo vai / Phuy & Drone */}
                <div style={{ marginBottom: 6, fontSize: 10.5, color: '#9ca3af', fontWeight: 600 }}>
                  🧴 BÌNH NHỎ CẦM TAY & XÁCH TAY (Vườn rau, ban công, hoa kiểng):
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 10 }}>
                  {[
                    { cap: 1.5, label: 'Bình 1.5L', icon: '🧴', sub: 'Cầm tay mini' },
                    { cap: 2, label: 'Bình 2L', icon: '🧴', sub: 'Áp suất phổ biến' },
                    { cap: 5, label: 'Bình 5L', icon: '🪣', sub: 'Xách tay mini' },
                    { cap: 8, label: 'Bình 8L', icon: '🎒', sub: 'Đeo vai nhỏ gọn' }
                  ].map((item) => {
                    const isSelected = !isCustomTank && tankCapacity === item.cap;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setIsCustomTank(false);
                          setTankCapacity(item.cap);
                        }}
                        style={{
                          padding: '7px 4px',
                          borderRadius: 8,
                          background: isSelected ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.03)',
                          border: isSelected ? '1.5px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                          color: isSelected ? '#34d399' : '#d1d5db',
                          cursor: 'pointer',
                          textAlign: 'center',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ fontSize: 14 }}>{item.icon}</div>
                        <div style={{ fontSize: 11, fontWeight: 800 }}>{item.label}</div>
                        <div style={{ fontSize: 9, color: '#9ca3af' }}>{item.sub}</div>
                      </button>
                    );
                  })}
                </div>

                <div style={{ marginBottom: 6, fontSize: 10.5, color: '#9ca3af', fontWeight: 600 }}>
                  🎒 BÌNH ĐEO VAI & MÁY XĂNG NÔNG NGHIỆP:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 10 }}>
                  {[
                    { cap: 16, label: 'Bình 16L', icon: '🎒', sub: 'Đeo vai cơ' },
                    { cap: 20, label: 'Bình 20L', icon: '⚡', sub: 'Chạy điện ắc quy' },
                    { cap: 25, label: 'Bình 25L', icon: '🚜', sub: 'Gạt máy xăng' }
                  ].map((item) => {
                    const isSelected = !isCustomTank && tankCapacity === item.cap;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setIsCustomTank(false);
                          setTankCapacity(item.cap);
                        }}
                        style={{
                          padding: '7px 4px',
                          borderRadius: 8,
                          background: isSelected ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.03)',
                          border: isSelected ? '1.5px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                          color: isSelected ? '#34d399' : '#d1d5db',
                          cursor: 'pointer',
                          textAlign: 'center',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ fontSize: 14 }}>{item.icon}</div>
                        <div style={{ fontSize: 11, fontWeight: 800 }}>{item.label}</div>
                        <div style={{ fontSize: 9, color: '#9ca3af' }}>{item.sub}</div>
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {[
                    { cap: 200, label: 'Phuy 200L', icon: '🛢️', sub: 'Dây vòi nén' },
                    { cap: 30, label: 'Drone 30L', icon: '🛸', sub: 'Phun sương ULV' },
                    { cap: 'custom', label: 'Tùy chỉnh...', icon: '⚙️', sub: 'Nhập số lít' }
                  ].map((item) => {
                    const isSelected = item.cap === 'custom' ? isCustomTank : (!isCustomTank && tankCapacity === item.cap);
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          if (item.cap === 'custom') {
                            setIsCustomTank(true);
                          } else {
                            setIsCustomTank(false);
                            setTankCapacity(item.cap);
                          }
                        }}
                        style={{
                          padding: '7px 4px',
                          borderRadius: 8,
                          background: isSelected ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.03)',
                          border: isSelected ? '1.5px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                          color: isSelected ? '#34d399' : '#d1d5db',
                          cursor: 'pointer',
                          textAlign: 'center',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ fontSize: 14 }}>{item.icon}</div>
                        <div style={{ fontSize: 11, fontWeight: 800 }}>{item.label}</div>
                        <div style={{ fontSize: 9, color: '#9ca3af' }}>{item.sub}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Nếu chọn Tùy chỉnh dung tích bình */}
                {isCustomTank && (
                  <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.03)', padding: 8, borderRadius: 8 }}>
                    <span style={{ fontSize: 11, color: '#d1d5db' }}>Nhập dung tích bình của bạn:</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="1000"
                      value={customTankInput}
                      onChange={(e) => setCustomTankInput(e.target.value)}
                      placeholder="VD: 3, 10, 12..."
                      style={{
                        width: 90,
                        padding: '4px 8px',
                        borderRadius: 6,
                        background: '#111a15',
                        border: '1px solid var(--neon)',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: 13
                      }}
                    />
                    <span style={{ fontSize: 12, color: '#34d399', fontWeight: 700 }}>Lít</span>
                  </div>
                )}
              </div>

              {/* 3. NHẬP DIỆN TÍCH (Chỉ hiển thị khi chọn chế độ by_area - Thay select bằng pills 1-chạm) */}
              {calcMode === 'by_area' && (
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#a7f3d0' }}>
                    3. Diện tích khu vườn cần phun:
                  </label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={areaValue}
                      onChange={(e) => setAreaValue(Math.max(1, parseFloat(e.target.value) || 0))}
                      style={{
                        flex: 1,
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: '#1a2720',
                        border: '1px solid rgba(255,255,255,0.15)',
                        color: '#fff',
                        fontSize: 15,
                        fontWeight: 800,
                        outline: 'none'
                      }}
                    />
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#34d399', minWidth: 60 }}>
                      {areaUnit === 'm2' ? 'm²' : areaUnit === 'sao_bac' ? 'Sào Bắc' : areaUnit === 'sao_trung' ? 'Sào Trung' : areaUnit === 'sao_nam' ? 'Công Nam' : 'Hécta'}
                    </span>
                  </div>

                  {/* Pills chọn đơn vị diện tích 1 chạm thay thế cho select */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
                    {[
                      { id: 'm2', label: 'm²', sub: 'Vườn nhỏ' },
                      { id: 'sao_bac', label: 'Sào Bắc', sub: '360 m²' },
                      { id: 'sao_trung', label: 'Sào Trung', sub: '500 m²' },
                      { id: 'sao_nam', label: 'Công Nam', sub: '1.000 m²' },
                      { id: 'ha', label: 'Hécta', sub: '10.000 m²' }
                    ].map((u) => {
                      const isSel = areaUnit === u.id;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setAreaUnit(u.id)}
                          style={{
                            padding: '6px 2px',
                            borderRadius: 8,
                            background: isSel ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.03)',
                            border: isSel ? '1.5px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                            color: isSel ? '#34d399' : '#9ca3af',
                            cursor: 'pointer',
                            textAlign: 'center',
                            fontSize: 11,
                            fontWeight: 700,
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div>{u.label}</div>
                          <div style={{ fontSize: 8.5, opacity: 0.7 }}>{u.sub}</div>
                        </button>
                      );
                    })}
                  </div>

                  {calculation && (
                    <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 6 }}>
                      Quy đổi: <strong>{calculation.areaM2.toLocaleString('vi-VN')} m²</strong> (~{(calculation.areaHa).toFixed(3)} ha)
                    </div>
                  )}
                </div>
              )}

              {/* 4. Đặc điểm tán cây */}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#a7f3d0' }}>
                  {calcMode === 'by_area' ? '4.' : '3.'} Đặc điểm loại cây trồng:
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
                    🌾 Lúa / Hoa màu / Rau / Cây cảnh<br/>
                    <span style={{ fontSize: 10, fontWeight: 400 }}>(Tán mỏng, ướt sương lá)</span>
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
                    🌳 Cây ăn trái / Sầu riêng / Cây lâu năm<br/>
                    <span style={{ fontSize: 10, fontWeight: 400 }}>(Tán dày, cần ướt đẫm 2 mặt lá)</span>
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
              
              {!selectedPestName ? (
                /* Trạng thái chưa chọn thuốc */
                <div style={{ textAlign: 'center', padding: '50px 16px', color: '#9ca3af' }}>
                  <div style={{ fontSize: 44, marginBottom: 12 }}>🧪</div>
                  <h3 style={{ color: '#fff', fontSize: 15, fontWeight: 800, marginBottom: 8 }}>
                    Chưa Chọn Loại Thuốc BVTV
                  </h3>
                  <p style={{ fontSize: 12.5, lineHeight: 1.5, maxWidth: 280, margin: '0 auto 16px', color: '#d1d5db' }}>
                    👈 Bấm vào nút màu vàng bên trái để mở <strong>Bảng chọn thuốc BVTV</strong>, hoặc bấm ngay nút bên dưới:
                  </p>
                  <button
                    type="button"
                    className="btn-neon"
                    onClick={() => setShowPestPicker(true)}
                    style={{ padding: '10px 20px', borderRadius: 10, fontWeight: 800, fontSize: 13 }}
                  >
                    🌿 Mở Bảng Chọn Thuốc Ngay
                  </button>
                </div>
              ) : calculation && activePesticide ? (
                /* Có thuốc đã chọn -> hiển thị kết quả tính toán chi tiết */
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 10 }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--neon)', textTransform: 'uppercase' }}>
                      🎯 KẾT QUẢ PHA BÌNH {effectiveTankCapacity}L:
                    </span>
                    <span style={{ fontSize: 11, background: 'rgba(16,185,129,0.15)', color: '#34d399', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                      PHI: {activePesticide.isolationDays} ngày
                    </span>
                  </div>

                  {/* CARD TO: ĐONG VÀO BÌNH ĐANG CHỌN */}
                  <div style={{
                    background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.25) 100%)',
                    border: '1.5px solid var(--neon)',
                    borderRadius: 12,
                    padding: '14px 16px',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: 11.5, color: '#d1fae5', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
                      LƯỢNG THUỐC ĐONG CHO BÌNH {effectiveTankCapacity} LÍT:
                    </div>
                    <div style={{ fontSize: 34, fontWeight: 900, color: '#34d399', margin: '4px 0' }}>
                      {calculation.dosePerTank} <span style={{ fontSize: 20 }}>{activePesticide.unit}</span>
                    </div>
                    <div style={{
                      fontSize: 12.5,
                      color: '#fbbf24',
                      fontWeight: 700,
                      lineHeight: 1.4,
                      background: 'rgba(0,0,0,0.3)',
                      padding: '6px 10px',
                      borderRadius: 8,
                      marginTop: 4
                    }}>
                      👉 {calculation.householdMeasure}
                    </div>
                  </div>

                  {/* THÔNG SỐ TOÀN VƯỜN (HOẶC PHA 1 BÌNH) */}
                  {calcMode === 'by_area' ? (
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
                        <strong style={{ fontSize: 13, color: '#a7f3d0' }}>
                          {calculation.packsNeeded} gói/chai ({calculation.packSize}{activePesticide.unit})
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)', fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ color: '#9ca3af' }}>Dung tích bình:</span>
                        <strong style={{ color: '#fff' }}>{effectiveTankCapacity} Lít nước sạch</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ color: '#9ca3af' }}>Nồng độ khuyến cáo:</span>
                        <strong style={{ color: '#34d399' }}>{calculation.effectiveDosagePerL} {activePesticide.unit}/Lít</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#9ca3af' }}>Cách ly thu hoạch (PHI):</span>
                        <strong style={{ color: '#f59e0b' }}>{activePesticide.isolationDays} ngày</strong>
                      </div>
                    </div>
                  )}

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
                    <strong style={{ color: '#60a5fa' }}>💡 Quy tắc pha chuẩn:</strong> Đổ khoảng 1/3 lượng nước sạch vào bình → Đong <strong>{calculation.dosePerTank}{activePesticide.unit}</strong> thuốc vào một ca nhỏ khuấy tan trước → Đổ vào bình và bổ sung nước cho đủ <strong>{effectiveTankCapacity}L</strong> → Đóng nắp lắc đều trước khi xịt.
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
                </>
              ) : null}

            </div>

          </div>

        </div>

      </div>

      {/* ── BẢNG CHỌN THUỐC BVTV CHUYÊN NGHIỆP (CUSTOM PESTICIDE PICKER MODAL) ── */}
      {showPestPicker && (
        <div
          className="clinical-modal-backdrop"
          onClick={() => setShowPestPicker(false)}
          style={{ zIndex: 10050, background: 'rgba(0, 0, 0, 0.85)', backdropFilter: 'blur(10px)' }}
        >
          <div
            className="clinical-modal-wrapper"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: 820,
              width: '92%',
              maxHeight: '90vh',
              background: '#0d1612',
              border: '1.5px solid rgba(52, 211, 153, 0.4)',
              borderRadius: 20,
              padding: '24px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              boxShadow: '0 25px 60px rgba(0,0,0,0.85)'
            }}
          >
            
            {/* Header của bảng chọn */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 14 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#34d399', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  DANH MỤC THUỐC CHUẨN HÓA BẢO VỆ THỰC VẬT
                </div>
                <h3 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: '2px 0 0' }}>
                  🌿 Bảng Chọn Thuốc BVTV Đặc Trị
                </h3>
              </div>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setShowPestPicker(false)}
                title="Đóng bảng chọn"
                style={{ width: 34, height: 34, fontSize: 16 }}
              >
                ✕
              </button>
            </div>

            {/* Thanh tìm kiếm nhanh thời gian thực */}
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                autoFocus
                placeholder="🔍 Tìm theo tên thuốc (Score, Beam, Radiant...), hoạt chất, hoặc sâu bệnh hại (nấm, bọ trĩ, rầy...)..."
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 16px 12px 42px',
                  borderRadius: 12,
                  background: 'rgba(255,255,255,0.06)',
                  border: '1.5px solid rgba(52, 211, 153, 0.35)',
                  color: '#fff',
                  fontSize: 14,
                  fontWeight: 600,
                  outline: 'none',
                  boxShadow: '0 4px 14px rgba(0,0,0,0.3)'
                }}
              />
              <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 18, color: '#34d399' }}>
                🔍
              </span>
              {pickerSearch && (
                <button
                  type="button"
                  onClick={() => setPickerSearch('')}
                  style={{
                    position: 'absolute',
                    right: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'rgba(255,255,255,0.1)',
                    border: 'none',
                    color: '#9ca3af',
                    borderRadius: '50%',
                    width: 22,
                    height: 22,
                    fontSize: 12,
                    cursor: 'pointer'
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {/* Tabs phân loại nhóm thuốc */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: 'Tất cả thuốc', icon: '🧪' },
                { id: 'fungus', label: 'Trừ nấm & bệnh lá', icon: '🍄' },
                { id: 'pest', label: 'Trừ sâu & rầy bọ', icon: '🐛' },
                { id: 'bacteria', label: 'Trừ vi khuẩn', icon: '🦠' },
                { id: 'custom', label: 'Tự nhập thuốc khác', icon: '⚙️' }
              ].map((tab) => {
                const isSel = pickerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPickerTab(tab.id)}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 10,
                      background: isSel ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.03)',
                      border: isSel ? '1.5px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                      color: isSel ? '#34d399' : '#9ca3af',
                      fontWeight: 800,
                      fontSize: 12,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>{tab.icon}</span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Danh sách thẻ thuốc dạng Grid 2 cột */}
            <div style={{
              overflowY: 'auto',
              maxHeight: '52vh',
              paddingRight: 4,
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: 12
            }}>
              {filteredPresetsForPicker.map((p) => {
                const isSelected = selectedPestName === p.name;
                const isFungus = p.type_code === 'fungus';
                const isPest = p.type_code === 'pest';
                const isBacteria = p.type_code === 'bacteria';

                return (
                  <div
                    key={p.name}
                    onClick={() => handleSelectFromPicker(p)}
                    style={{
                      padding: '14px 14px',
                      borderRadius: 14,
                      background: isSelected ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255,255,255,0.03)',
                      border: isSelected ? '2px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                      boxShadow: isSelected ? '0 0 20px rgba(52, 211, 153, 0.2)' : 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 10,
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
                        e.currentTarget.style.borderColor = 'rgba(52, 211, 153, 0.35)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
                      }
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                        <span style={{
                          fontSize: 10,
                          fontWeight: 800,
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: isFungus ? 'rgba(16, 185, 129, 0.2)' : isPest ? 'rgba(245, 158, 11, 0.2)' : isBacteria ? 'rgba(59, 130, 246, 0.2)' : 'rgba(255,255,255,0.1)',
                          color: isFungus ? '#34d399' : isPest ? '#fbbf24' : isBacteria ? '#60a5fa' : '#d1d5db'
                        }}>
                          {p.type}
                        </span>
                        <span style={{
                          fontSize: 12,
                          fontWeight: 900,
                          color: '#34d399',
                          background: 'rgba(0,0,0,0.3)',
                          padding: '2px 8px',
                          borderRadius: 6
                        }}>
                          {p.defaultDosagePerLiter} {p.unit}/L
                        </span>
                      </div>

                      <h4 style={{ fontSize: 16, fontWeight: 900, color: '#fff', margin: '4px 0 2px' }}>
                        {p.name}
                      </h4>
                      <div style={{ fontSize: 11.5, color: '#10b981', fontWeight: 600, marginBottom: 6 }}>
                        {p.active_ingredient}
                      </div>

                      <div style={{ fontSize: 11, color: '#9ca3af', lineHeight: 1.4, marginBottom: 4 }}>
                        🎯 <strong>Đặc trị:</strong> {p.targets}
                      </div>

                      <div style={{ fontSize: 10.5, color: '#6b7280' }}>
                        🌱 <strong>Cây:</strong> {p.suitableCrops.join(', ')}
                      </div>
                    </div>

                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderTop: '1px solid rgba(255,255,255,0.06)',
                      paddingTop: 8,
                      marginTop: 4
                    }}>
                      <span style={{ fontSize: 10.5, color: '#9ca3af' }}>
                        Cách ly: <strong style={{ color: '#f59e0b' }}>{p.isolationDays} ngày</strong>
                      </span>
                      <button
                        type="button"
                        style={{
                          padding: '4px 10px',
                          borderRadius: 6,
                          background: isSelected ? 'var(--neon)' : 'rgba(255,255,255,0.08)',
                          color: isSelected ? '#07110d' : '#fff',
                          fontWeight: 800,
                          fontSize: 11,
                          border: 'none',
                          cursor: 'pointer'
                        }}
                      >
                        {isSelected ? '✓ Đang dùng' : 'Chọn thuốc ➔'}
                      </button>
                    </div>

                  </div>
                );
              })}

              {filteredPresetsForPicker.length === 0 && (
                <div style={{ gridColumn: 'span 2', textAlign: 'center', padding: '40px 10px', color: '#9ca3af' }}>
                  <div style={{ fontSize: 36, marginBottom: 8 }}>🔍</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>Không tìm thấy thuốc phù hợp</div>
                  <div style={{ fontSize: 12, marginTop: 4 }}>
                    Thử tìm với từ khóa khác hoặc bấm chọn <strong>"Tự nhập thuốc khác"</strong> để tự gõ nồng độ.
                  </div>
                </div>
              )}
            </div>

            {/* Footer của bảng chọn */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 12 }}>
              <span style={{ fontSize: 11.5, color: '#9ca3af' }}>
                Tổng cộng: <strong style={{ color: '#fff' }}>{filteredPresetsForPicker.length}</strong> loại thuốc hiển thị
              </span>
              <button
                type="button"
                className="btn-dark"
                onClick={() => setShowPestPicker(false)}
                style={{ padding: '8px 18px', fontSize: 12 }}
              >
                Đóng bảng chọn
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
