import React, { useState, useMemo, useEffect } from 'react';
import { resolvePesticideImage, resolveLocalPesticideImage } from '../constants/productImages';

const getPesticideImageUrl = (name) => {
  if (!name || name === 'Custom') return null;
  const resolved = resolvePesticideImage(name, '');
  if (resolved) return resolved;
  const slug = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug ? `/products/${slug}.webp` : null;
};

function PesticideThumb({ name, type = '', size = 46 }) {
  const [failed, setFailed] = useState(false);
  const [prevName, setPrevName] = useState(name);
  if (name !== prevName) {
    setPrevName(name);
    setFailed(false);
  }
  const src = getPesticideImageUrl(name);
  const fallbackEmoji = type.includes('NẤM')
    ? '🍄'
    : type.includes('SÂU')
      ? '🐛'
      : type.includes('VI KHUẨN')
        ? '🦠'
        : '🧪';

  if (!src || failed) {
    return (
      <div
        style={{
          fontSize: Math.round(size * 0.48),
          background: 'rgba(16, 185, 129, 0.2)',
          width: size,
          height: size,
          borderRadius: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {fallbackEmoji}
      </div>
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: 10,
        overflow: 'hidden',
        background: '#ffffff',
        border: '1px solid rgba(52, 211, 153, 0.35)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <img
        src={src}
        alt={name}
        onError={(e) => {
          const img = e.currentTarget;
          if (img.dataset.fallbackApplied !== '1') {
            const localUrl = resolveLocalPesticideImage(name, src);
            if (localUrl && !img.src.endsWith(localUrl)) {
              img.dataset.fallbackApplied = '1';
              img.src = localUrl;
              return;
            }
          }
          setFailed(true);
        }}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          padding: 2,
          display: 'block',
        }}
      />
    </div>
  );
}

/**
 * Danh mục các loại thuốc bảo vệ thực vật phổ biến tại Việt Nam
 * kèm định mức khuyến cáo của nhà sản xuất (Cục BVTV / Syngenta / Bayer / Corteva / Lộc Trời)
 */
const POPULAR_PESTICIDES_PRESETS = [
  {
    id: 'beam_75wp',
    name: 'Beam 75 WP',
    active_ingredient: 'Tricyclazole (min 95%)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.1, // 15-20g / 16L
    unit: 'g',
    packSizes: [20, 100],
    pricePerPack: 28000,
    isolationDays: 14,
    targets: 'Đặc trị đạo ôn lá, đạo ôn cổ bông hại lúa',
    suitableCrops: ['Lúa']
  },
  {
    id: 'filia_525se',
    name: 'Filia 525 SE',
    active_ingredient: 'Tricyclazole 400g/l + Propiconazole 125g/l',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.1, // 15-20ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 135000,
    isolationDays: 14,
    targets: 'Đạo ôn lá, đạo ôn cổ bông hại lúa',
    suitableCrops: ['Lúa']
  },
  {
    id: 'fuan_40ec',
    name: 'Fuan 40 EC',
    active_ingredient: 'Isoprothiolane (min 96%)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.7, // 25-30ml / 16L
    unit: 'ml',
    packSizes: [100, 450],
    pricePerPack: 65000,
    isolationDays: 14,
    targets: 'Bệnh đạo ôn lá, đạo ôn cổ bông hại lúa',
    suitableCrops: ['Lúa']
  },
  {
    id: 'vectra_200ec',
    name: 'Vectra 200 EC',
    active_ingredient: 'Bromuconazole (min 96%)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.1, // 15-20ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 115000,
    isolationDays: 14,
    targets: 'Đốm nâu, đạo ôn, khô vằn hại lúa',
    suitableCrops: ['Lúa']
  },
  {
    id: 'tilt_super_300ec',
    name: 'Tilt Super 300 EC',
    active_ingredient: 'Propiconazole 150g/L + Difenoconazole 150g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 0.85, // 12-15ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 140000,
    isolationDays: 14,
    targets: 'Đốm nâu hẹp, cháy lá, than lá, lem lép hạt lúa; gỉ sắt, đốm xám, cháy lá lớn ngô',
    suitableCrops: ['Lúa', 'Ngô']
  },
  {
    id: 'amistar_top_325sc',
    name: 'Amistar Top 325 SC',
    active_ingredient: 'Azoxystrobin 200g/L + Difenoconazole 125g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 0.95, // 15-20ml / 16-20L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 165000,
    isolationDays: 10,
    targets: 'Đốm nâu, đạo ôn cổ bông lúa; đốm lá xám, cháy lá lớn, gỉ sắt ngô',
    suitableCrops: ['Lúa', 'Ngô']
  },
  {
    id: 'antracol_70wp',
    name: 'Antracol 70 WP',
    active_ingredient: 'Propineb 700g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 2.5, // 40g / 16L
    unit: 'g',
    packSizes: [100, 1000],
    pricePerPack: 45000,
    isolationDays: 7,
    targets: 'Cháy lá, đốm nâu, đạo ôn, vàng lá lúa',
    suitableCrops: ['Lúa']
  },
  {
    id: 'anvil_5sc',
    name: 'Anvil 5 SC',
    active_ingredient: 'Hexaconazole (min 85%)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.3, // 20-25ml / 16L
    unit: 'ml',
    packSizes: [100, 1000],
    pricePerPack: 35000,
    isolationDays: 14,
    targets: 'Đốm nâu hẹp, khô vằn, lem lép hạt lúa',
    suitableCrops: ['Lúa']
  },
  {
    id: 'starner_20wp',
    name: 'Starner 20 WP',
    active_ingredient: 'Oxolinic acid (min 93%)',
    formulation: 'powder',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 1.1, // 15-20g / 16L
    unit: 'g',
    packSizes: [15, 100],
    pricePerPack: 48000,
    isolationDays: 7,
    targets: 'Bệnh bạc lá (cháy bìa lá), lem lép hạt vi khuẩn hại lúa',
    suitableCrops: ['Lúa']
  },
  {
    id: 'bion_50wg',
    name: 'Bion 50 WG',
    active_ingredient: 'Acibenzolar-S-methyl (min 96%)',
    formulation: 'powder',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 0.7, // 10-12g / 16L
    unit: 'g',
    packSizes: [25, 100],
    pricePerPack: 62000,
    isolationDays: 7,
    targets: 'Bệnh bạc lá hại lúa - kích kháng nội sinh',
    suitableCrops: ['Lúa']
  },
  {
    id: 'sasumi_70wp',
    name: 'Sasumi 70 WP',
    active_ingredient: 'Copper Oxychloride 60% + Oxolinic acid 10%',
    formulation: 'powder',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 1.4, // 20-25g / 16L
    unit: 'g',
    packSizes: [25, 100],
    pricePerPack: 55000,
    isolationDays: 7,
    targets: 'Bệnh bạc lá hại lúa',
    suitableCrops: ['Lúa']
  },
  {
    id: 'ditacin_8l',
    name: 'Ditacin 8 L',
    active_ingredient: 'Ningnanmycin',
    formulation: 'liquid',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 1.7, // 25-30ml / 16L
    unit: 'ml',
    packSizes: [100, 450],
    pricePerPack: 42000,
    isolationDays: 7,
    targets: 'Bệnh bạc lá lúa - kháng sinh sinh học',
    suitableCrops: ['Lúa']
  },
  {
    id: 'cuproxat_345sc',
    name: 'Cuproxat 345 SC',
    active_ingredient: 'Copper Sulfate (Tribasic min 98%)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 1.7, // 25-30ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 58000,
    isolationDays: 7,
    targets: 'Bạc lá lúa, than lá lúa',
    suitableCrops: ['Lúa']
  },
  {
    id: 'ofatox_400wp',
    name: 'Ofatox 400 WP',
    active_ingredient: 'Fenitrothion 200g/kg + Trichlorfon 200g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ SÂU',
    type_code: 'pest',
    defaultDosagePerLiter: 1.7, // 25-30g / 16L
    unit: 'g',
    packSizes: [25, 100],
    pricePerPack: 32000,
    isolationDays: 14,
    targets: 'Đặc trị sâu gai (Rice Hispa), bọ trĩ, bọ xít hại lúa',
    suitableCrops: ['Lúa']
  },
  {
    id: 'sherzol_205ec',
    name: 'Sherzol 205 EC',
    active_ingredient: 'Phosalone 175g/l + Cypermethrin 30g/l',
    formulation: 'liquid',
    type: 'THUỐC TRỪ SÂU',
    type_code: 'pest',
    defaultDosagePerLiter: 1.4, // 20-25ml / 16L
    unit: 'ml',
    packSizes: [100, 450],
    pricePerPack: 46000,
    isolationDays: 14,
    targets: 'Sâu gai hại lúa, sâu cuốn lá, bọ xít hại lúa',
    suitableCrops: ['Lúa']
  },
  {
    id: 'tp_zep_18ec',
    name: 'TP - Zep 18 EC',
    active_ingredient: 'Tổ hợp dầu thực vật (màng tang, sả, hồng, hương nhu, chanh)',
    formulation: 'liquid',
    type: 'THUỐC SINH HỌC',
    type_code: 'bio',
    defaultDosagePerLiter: 1.4, // 20-25ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 58000,
    isolationDays: 3,
    targets: 'Đạo ôn, bạc lá, lem lép hạt, đốm sọc vi khuẩn hại lúa',
    suitableCrops: ['Lúa']
  },
  // ── THUỐC ĐẶC TRỊ NGÔ (6 sản phẩm chuẩn Cục BVTV) ────────────────────────────
  {
    id: 'nativo_750wg',
    name: 'Nativo 750 WG',
    active_ingredient: 'Tebuconazole 500g/kg + Trifloxystrobin 250g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 0.45, // 6-8g / 16L
    unit: 'g',
    packSizes: [10, 60],
    pricePerPack: 32000,
    isolationDays: 14,
    targets: 'Gỉ sắt ngô, đốm lá xám ngô, cháy lá lớn ngô; thối đen, cháy lá & phấn trắng nho',
    suitableCrops: ['Ngô', 'Lúa', 'Nho']
  },
  {
    id: 'ridomil_gold_68wg',
    name: 'Ridomil Gold 68 WG',
    active_ingredient: 'Metalaxyl-M 40g/kg + Mancozeb 640g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 2.8, // 40-50g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 78000,
    isolationDays: 14,
    targets: 'Cháy lá lớn ngô, sương mai ngô, thối thân, thối rễ; mốc sương cà chua',
    suitableCrops: ['Ngô', 'Cà chua']
  },
  {
    id: 'betakill_150sc',
    name: 'Betakill 150 SC',
    active_ingredient: 'Indoxacarb 150g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ SÂU',
    type_code: 'pest',
    defaultDosagePerLiter: 0.95, // 10-20ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 95000,
    isolationDays: 14,
    targets: 'Sâu keo mùa thu, sâu đục thân, sâu ăn lá ngô; côn trùng chích hút',
    suitableCrops: ['Ngô', 'Cà chua']
  },
  {
    id: 'tiktot_60ec',
    name: 'Tiktot 60 EC',
    active_ingredient: 'Emamectin benzoate + hoạt chất đặc trị sâu ăn lá (60g/L)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ SÂU',
    type_code: 'pest',
    defaultDosagePerLiter: 1.25, // 15-25ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 85000,
    isolationDays: 14,
    targets: 'Sâu keo mùa thu, sâu tơ, sâu xanh, sâu đục thân hại ngô',
    suitableCrops: ['Ngô']
  },
  {
    id: 'topzaza_9se',
    name: 'Topzaza 9 SE',
    active_ingredient: 'Hoạt chất đặc trị sâu miệng nhai kháng thuốc dạng SE (9%)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ SÂU',
    type_code: 'pest',
    defaultDosagePerLiter: 1.25, // 15-25ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 82000,
    isolationDays: 14,
    targets: 'Sâu keo mùa thu, sâu xanh da láng, sâu đục thân hại ngô',
    suitableCrops: ['Ngô']
  },
  {
    id: 'envitein_50sc',
    name: 'Envitein 50 SC',
    active_ingredient: 'Hoạt chất chuyên dụng dạng huyền phù đậm đặc (50g/L)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ SÂU',
    type_code: 'pest',
    defaultDosagePerLiter: 0.95, // 10-20ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 88000,
    isolationDays: 14,
    targets: 'Sâu hại và dịch hại trên cây trồng cạn như ngô',
    suitableCrops: ['Ngô']
  },
  // ── THUỐC ĐẶC TRỊ CÀ CHUA (9 sản phẩm chuẩn Cục BVTV) ───────────────────────
  {
    id: 'envio_250sc',
    name: 'Envio 250 SC',
    active_ingredient: 'Azoxystrobin 250g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 0.8, // 10-15ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 135000,
    isolationDays: 7,
    targets: 'Mốc sương, đốm đích, đốm lá Septoria, đốm vòng, thán thư cà chua',
    suitableCrops: ['Cà chua']
  },
  {
    id: 'ortiva_600sc',
    name: 'Ortiva 600 SC',
    active_ingredient: 'Azoxystrobin / Strobilurin đậm đặc (SC)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 0.95, // 10-20ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 145000,
    isolationDays: 7,
    targets: 'Mốc lá, mốc sương, đốm lá, thán thư cà chua',
    suitableCrops: ['Cà chua']
  },
  {
    id: 'azosaic_16ml',
    name: 'Azosaic 16ml',
    active_ingredient: 'Azoxystrobin + hoạt chất phối trộn',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.0, // 1 gói 16ml / 16L
    unit: 'ml',
    packSizes: [16, 100],
    pricePerPack: 25000,
    isolationDays: 7,
    targets: 'Đốm vòng, mốc sương, đốm mắt cua, phấn trắng cà chua',
    suitableCrops: ['Cà chua']
  },
  {
    id: 'phytocide_50wp',
    name: 'Phytocide 50 WP',
    active_ingredient: 'Dimethomorph 500g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.25, // 15-25g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 75000,
    isolationDays: 7,
    targets: 'Đặc trị mốc sương cà chua (Phytophthora infestans), thối thân, thối rễ',
    suitableCrops: ['Cà chua']
  },
  {
    id: 'thalonil_75wp',
    name: 'Thalonil 75 WP',
    active_ingredient: 'Chlorothalonil 750g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 2.2, // 30-40g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 58000,
    isolationDays: 7,
    targets: 'Đốm lá Septoria, mốc sương, đốm vòng, thán thư, thối quả cà chua',
    suitableCrops: ['Cà chua']
  },
  {
    id: 'anti_xo_200wp',
    name: 'Anti XO 200 WP',
    active_ingredient: 'Oxolinic acid 200g/kg',
    formulation: 'powder',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 1.25, // 15-25g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 65000,
    isolationDays: 7,
    targets: 'Đặc trị đốm vi khuẩn cà chua, héo xanh vi khuẩn, loét cà chua',
    suitableCrops: ['Cà chua']
  },
  {
    id: 'score_250ec',
    name: 'Score 250 EC',
    active_ingredient: 'Difenoconazole 250g/L',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 0.8, // 10-15ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 145000,
    isolationDays: 7,
    targets: 'Đặc trị đốm vòng, đốm lá Septoria, đốm mắt cua, thán thư cà chua',
    suitableCrops: ['Cà chua']
  },
  {
    id: 'norshield_862wg',
    name: 'Norshield 86.2 WG',
    active_ingredient: 'Cuprous Oxide 862g/kg (75% đồng nguyên chất)',
    formulation: 'powder',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 1.25, // 15-25g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 85000,
    isolationDays: 7,
    targets: 'Đốm vi khuẩn cà chua, héo xanh, mốc sương; thán thư, sởi đen Esca & rửa vườn nho',
    suitableCrops: ['Cà chua', 'Nho']
  },
  {
    id: 'agrilife_100sl',
    name: 'Agrilife 100 SL',
    active_ingredient: 'Kasugamycin / hoạt chất sinh học dạng dung dịch (100g/L)',
    formulation: 'liquid',
    type: 'THUỐC SINH HỌC',
    type_code: 'bio',
    defaultDosagePerLiter: 1.55, // 20-30ml / 16L
    unit: 'ml',
    packSizes: [100, 450],
    pricePerPack: 92000,
    isolationDays: 3,
    targets: 'Đốm vi khuẩn cà chua, héo xanh, thối nhũn, mốc sương cà chua',
    suitableCrops: ['Cà chua']
  },
  // ── THUỐC ĐẶC TRỊ TÁO (7 sản phẩm) ──────────────────────────────────────────
  {
    id: 'rally_40wsp',
    name: 'Rally 40 WSP',
    active_ingredient: 'Myclobutanil 40% w/w (FRAC 3)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.25, // 15-25g / 16-20L
    unit: 'g',
    packSizes: [100, 250],
    pricePerPack: 135000,
    isolationDays: 14,
    targets: 'Đặc trị ghẻ lá táo (Apple Scab), gỉ sắt lá táo, phấn trắng',
    suitableCrops: ['Táo']
  },
  {
    id: 'topsin_m_70wp',
    name: 'Topsin M 70 WP',
    active_ingredient: 'Thiophanate-Methyl 70% w/w (FRAC 1)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 0.75, // 6-10g / 10-12L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 95000,
    isolationDays: 14,
    targets: 'Thối đen lá táo (Apple Black Rot), thán thư, đốm lá, phấn trắng, gỉ sắt',
    suitableCrops: ['Táo']
  },
  {
    id: 'cabrio_top_600wg',
    name: 'Cabrio Top 600 WG',
    active_ingredient: 'Metiram 550g/kg + Pyraclostrobin 50g/kg (FRAC M03+11)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 2.8, // 30-60g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 125000,
    isolationDays: 14,
    targets: 'Ghẻ lá táo, thối đen lá táo, gỉ sắt lá táo, thán thư, sương mai',
    suitableCrops: ['Táo']
  },
  {
    id: 'manozeb_80wp',
    name: 'Manozeb 80 WP',
    active_ingredient: 'Mancozeb 80% w/w + Zn & Mn (FRAC M03)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 4.4, // 38-50g / 10L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 75000,
    isolationDays: 14,
    targets: 'Ghẻ lá táo, thối đen, thán thư, đốm lá, gỉ sắt phổ rộng trên táo',
    suitableCrops: ['Táo']
  },
  {
    id: 'champion_576dp',
    name: 'Champion 57.6 DP',
    active_ingredient: 'Copper Hydroxide 57.6% w/w (FRAC M01)',
    formulation: 'powder',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 1.5, // ~24g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 88000,
    isolationDays: 7,
    targets: 'Nấm phổ rộng & vi khuẩn trên táo: ghẻ sẹo, thối đen, loét (Không pha chung Fosetyl-Al)',
    suitableCrops: ['Táo']
  },
  {
    id: 'imunox',
    name: 'Imunox',
    active_ingredient: 'Fosetyl-Al / Azoxystrobin (đối chiếu nhãn lô hàng)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.5, // 20-30ml / 16L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 145000,
    isolationDays: 10,
    targets: 'Tăng đề kháng, phòng trừ sương mai, thán thư, đốm lá & thối đen táo',
    suitableCrops: ['Táo']
  },
  {
    id: 'eagle_20ew',
    name: 'Eagle 20 EW',
    active_ingredient: 'Myclobutanil 200g/L (20% EW — FRAC 3)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.25, // 15-25ml / 16-20L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 158000,
    isolationDays: 14,
    targets: 'Đặc trị gỉ sắt lá táo (Cedar Rust), ghẻ táo, phấn trắng, đốm đen',
    suitableCrops: ['Táo']
  },
  // ── THUỐC ĐẶC TRỊ NHO (10 sản phẩm mới; Nativo & Norshield đã hỗ trợ Nho) ───
  {
    id: 'folicur_250ew',
    name: 'Folicur 250 EW',
    active_ingredient: 'Tebuconazole 250g/L (FRAC 3)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.0, // 25ml / 25L
    unit: 'ml',
    packSizes: [100, 250],
    pricePerPack: 165000,
    isolationDays: 14,
    targets: 'Thối đen lá nho (Black Rot), cháy lá nho, phấn trắng, thán thư',
    suitableCrops: ['Nho']
  },
  {
    id: 'coc_85',
    name: 'COC 85',
    active_ingredient: 'Copper Oxychloride 85% w/w (FRAC M01)',
    formulation: 'powder',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 3.1, // 40-60g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 78000,
    isolationDays: 7,
    targets: 'Sởi đen Esca (bảo vệ vết cắt), mốc sương, thối đen, cháy lá nho (Không pha chung Fosetyl-Al)',
    suitableCrops: ['Nho']
  },
  {
    id: 'byphan_800wp',
    name: 'Byphan 800 WP',
    active_ingredient: 'Mancozeb 800g/kg (FRAC M03)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.8, // 40-50g / 25L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 68000,
    isolationDays: 14,
    targets: 'Cháy lá nho (Leaf Blight), mốc sương, thối đen, thán thư, gỉ sắt nho',
    suitableCrops: ['Nho']
  },
  {
    id: 'aliette_800wg',
    name: 'Aliette 800 WG',
    active_ingredient: 'Fosetyl-Aluminium 800g/kg (FRAC P07)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 2.1, // 28-40g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 118000,
    isolationDays: 14,
    targets: 'Lưu dẫn 2 chiều: sương mai, thối trái, tăng đề kháng Esca nho (KHÔNG pha chung gốc Đồng)',
    suitableCrops: ['Nho']
  },
  {
    id: 'merpan_80wdg',
    name: 'Merpan 80 WDG',
    active_ingredient: 'Captan 80% w/w (FRAC M04)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 1.8, // 25-35g / 16-20L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 112000,
    isolationDays: 14,
    targets: 'Thối đen lá nho, cháy lá nho, sương mai, thán thư, thối trái nho',
    suitableCrops: ['Nho']
  },
  {
    id: 'phos_f_80wp',
    name: 'Phos-F 80 WP',
    active_ingredient: 'Fosetyl-Aluminium 80% w/w (FRAC P07)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 2.2, // 30-40g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 92000,
    isolationDays: 14,
    targets: 'Mốc sương, thối rễ, xì mủ nho (KHÔNG pha chung gốc Đồng)',
    suitableCrops: ['Nho']
  },
  {
    id: 'kocide_538df',
    name: 'Kocide 53.8 DF',
    active_ingredient: 'Copper Hydroxide 53.8% w/w (FRAC M01)',
    formulation: 'powder',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 1.0, // 15-16g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 105000,
    isolationDays: 7,
    targets: 'Cháy lá nho, thối đen, sương mai, thán thư, loét vi khuẩn (Không pha chung Fosetyl-Al)',
    suitableCrops: ['Nho']
  },
  {
    id: 'nano_dong',
    name: 'Nano Đồng',
    active_ingredient: 'Nano Đồng Cu / Copper Oxychloride siêu mịn (FRAC M01)',
    formulation: 'liquid',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 1.8, // 20-50ml / 16-25L
    unit: 'ml',
    packSizes: [250, 500],
    pricePerPack: 110000,
    isolationDays: 5,
    targets: 'Sương mai, thán thư, cháy lá nho, vi khuẩn & bổ sung vi lượng đồng',
    suitableCrops: ['Nho']
  },
  {
    id: 'champion_77wp',
    name: 'Champion 77 WP',
    active_ingredient: 'Copper Hydroxide 77% w/w (FRAC M01)',
    formulation: 'powder',
    type: 'THUỐC TRỪ VI KHUẨN',
    type_code: 'bacteria',
    defaultDosagePerLiter: 2.8, // 40-50g / 16L
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 86000,
    isolationDays: 7,
    targets: 'Rửa vườn nho sau cắt tỉa, sởi đen Esca, nấm hồng, thán thư, sương mai (Không pha chung Fosetyl-Al)',
    suitableCrops: ['Nho']
  },
  {
    id: 'dithane_m45_80wp',
    name: 'Dithane M-45 80 WP',
    active_ingredient: 'Mancozeb 80% w/w + Zn & Mn (FRAC M03)',
    formulation: 'powder',
    type: 'THUỐC TRỪ NẤM',
    type_code: 'fungus',
    defaultDosagePerLiter: 5.0, // 80-100g / 16L trên nho
    unit: 'g',
    packSizes: [100, 500],
    pricePerPack: 82000,
    isolationDays: 14,
    targets: 'Đặc trị mốc sương, cháy lá nho (Isariopsis), thối đen & thán thư nho',
    suitableCrops: ['Nho']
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
    suitableCrops: ['Lúa', 'Ngô', 'Cà chua', 'Táo', 'Nho']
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
  const normalizeCropLabel = (val = '') => {
    const s = String(val || '').toLowerCase();
    if (s.includes('nho') || s.includes('grape')) return 'Nho';
    if (s.includes('táo') || s.includes('apple')) return 'Táo';
    if (s.includes('cà chua') || s.includes('tomato')) return 'Cà chua';
    if (s.includes('ngô') || s.includes('bắp') || s.includes('corn')) return 'Ngô';
    return 'Lúa';
  };
  const initialCrop = normalizeCropLabel(diagData?.crop_name || diagData?.crop || diagData?.raw_label || 'Lúa');

  // Tìm thuốc khuyến nghị phù hợp nhất từ kết quả chẩn đoán hoặc từ Modal Chi Tiết Thuốc
  const matchedPreset = useMemo(() => {
    if (!diagData) return null;

    // 1. Ưu tiên khớp tên thuốc truyền trực tiếp (recommended_pesticide / pesticide_obj)
    const directName = (diagData.recommended_pesticide || diagData.pesticide_obj?.name || '').toLowerCase().trim();
    if (directName) {
      const normDirect = directName.replace(/\s+/g, '');
      const exactMatch = POPULAR_PESTICIDES_PRESETS.find(
        p => p.name !== 'Custom' && (
          p.name.toLowerCase() === directName ||
          p.name.toLowerCase().replace(/\s+/g, '') === normDirect
        )
      );
      if (exactMatch) return exactMatch;

      if (diagData.pesticide_obj) {
        const obj = diagData.pesticide_obj;
        const dosageStr = String(obj.dosage || '').toLowerCase();
        const isGram = dosageStr.includes('g /') || dosageStr.includes('g/') || String(obj.name || '').includes('WP') || String(obj.name || '').includes('WG');
        // Tự bóc liều lượng từ chuỗi VD: "15-25g / bình 16-20L" -> ~1.25 g/L
        let parsedPerLiter = 1.25;
        const rangeMatch = dosageStr.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*(?:ml|g)/);
        const singleMatch = dosageStr.match(/(\d+(?:\.\d+)?)\s*(?:ml|g)/);
        if (rangeMatch) {
          parsedPerLiter = Number((((parseFloat(rangeMatch[1]) + parseFloat(rangeMatch[2])) / 2) / 16).toFixed(2));
        } else if (singleMatch) {
          parsedPerLiter = Number((parseFloat(singleMatch[1]) / 16).toFixed(2));
        }
        const customTemplate = POPULAR_PESTICIDES_PRESETS.find(p => p.name === 'Custom');
        return {
          ...customTemplate,
          _fromCustomObj: true,
          _customName: obj.name || directName,
          defaultDosagePerLiter: Math.max(0.2, Math.min(5.0, parsedPerLiter)),
          unit: isGram ? 'g' : 'ml',
          isolationDays: parseInt(String(obj.isolation || obj.isolation_period_days || '7'), 10) || 7,
          active_ingredient: obj.ingredient || obj.active_ingredient || 'Hoạt chất',
          type: obj.type || 'THUỐC BVTV'
        };
      }
    }

    const diseaseStr = `${diagData.disease_name_vi || ''} ${diagData.disease_name || ''} ${diagData.raw_label || ''} ${JSON.stringify(diagData.treatment || '')}`.toLowerCase();
    if (diseaseStr.includes('healthy') || diseaseStr.includes('khỏe mạnh')) {
      return null;
    }

    // 2. Khớp tên thuốc có trong phác đồ điều trị trả về từ AI
    for (const preset of POPULAR_PESTICIDES_PRESETS) {
      if (preset.name !== 'Custom') {
        const firstWord = preset.name.toLowerCase().split(' ')[0];
        if (firstWord.length >= 4 && diseaseStr.includes(firstWord)) return preset;
      }
    }

    // 3. Ánh xạ chuẩn theo 31 lớp bệnh lá cây trồng (Lúa · Ngô · Cà chua · Táo · Nho) sang thuốc đặc trị
    const findByName = (n) => POPULAR_PESTICIDES_PRESETS.find(p => p.name === n);
    // Táo
    if (diseaseStr.includes('apple__scab') || diseaseStr.includes('ghẻ lá táo') || diseaseStr.includes('apple scab')) return findByName('Rally 40 WSP');
    if (diseaseStr.includes('apple__blackrot') || diseaseStr.includes('thối đen lá táo')) return findByName('Topsin M 70 WP');
    if (diseaseStr.includes('apple__cedarrust') || diseaseStr.includes('gỉ sắt lá táo') || diseaseStr.includes('cedar rust')) return findByName('Eagle 20 EW');
    // Nho
    if (diseaseStr.includes('grape__blackrot') || diseaseStr.includes('thối đen lá nho')) return findByName('Nativo 750 WG');
    if (diseaseStr.includes('grape__esca') || diseaseStr.includes('sởi đen') || diseaseStr.includes('esca')) return findByName('COC 85');
    if (diseaseStr.includes('grape__leafblight') || diseaseStr.includes('cháy lá nho') || diseaseStr.includes('isariopsis')) return findByName('Dithane M-45 80 WP');
    // Cà chua
    if (diseaseStr.includes('lateblight') || diseaseStr.includes('mốc sương')) return findByName('Phytocide 50 WP');
    if (diseaseStr.includes('earlyblight') || diseaseStr.includes('đốm vòng')) return findByName('Score 250 EC');
    if (diseaseStr.includes('bacterialspot') || diseaseStr.includes('đốm vi khuẩn')) return findByName('Anti XO 200 WP');
    if (diseaseStr.includes('leafmold') || diseaseStr.includes('mốc lá')) return findByName('Ortiva 600 SC');
    if (diseaseStr.includes('septoria')) return findByName('Thalonil 75 WP');
    if (diseaseStr.includes('targetspot') || diseaseStr.includes('đốm đích')) return findByName('Envio 250 SC');
    if (diseaseStr.includes('spidermites') || diseaseStr.includes('nhện đỏ')) return findByName('Betakill 150 SC');
    if (diseaseStr.includes('yellowleafcurl') || diseaseStr.includes('xoăn vàng') || diseaseStr.includes('mosaic') || diseaseStr.includes('khảm')) return findByName('Sherzol 205 EC');
    // Ngô
    if (diseaseStr.includes('commonrust') || diseaseStr.includes('gỉ sắt')) return findByName('Nativo 750 WG');
    if (diseaseStr.includes('grayleafspot') || diseaseStr.includes('đốm lá xám')) return findByName('Amistar Top 325 SC');
    if (diseaseStr.includes('northernleafblight') || diseaseStr.includes('cháy lá lớn')) return findByName('Ridomil Gold 68 WG');
    // Lúa
    if (diseaseStr.includes('bacterial') || diseaseStr.includes('bạc lá') || diseaseStr.includes('cháy bìa')) return findByName('Starner 20 WP');
    if (diseaseStr.includes('hispa') || diseaseStr.includes('sâu gai')) return findByName('Ofatox 400 WP');
    if (diseaseStr.includes('narrow') || diseaseStr.includes('đốm nâu hẹp')) return findByName('Tilt Super 300 EC');
    if (diseaseStr.includes('brown') || diseaseStr.includes('đốm nâu')) return findByName('Vectra 200 EC');
    if (diseaseStr.includes('scald') || diseaseStr.includes('cháy lá')) return findByName('Antracol 70 WP');
    if (diseaseStr.includes('smut') || diseaseStr.includes('than lá')) return findByName('Cuproxat 345 SC');
    if (diseaseStr.includes('blast') || diseaseStr.includes('đạo ôn') || diseaseStr.includes('cổ bông')) return findByName('Beam 75 WP');

    return POPULAR_PESTICIDES_PRESETS[0];
  }, [diagData]);

  // Khởi tạo thuốc & liều lượng chuẩn ngay từ đầu
  const [selectedPestName, setSelectedPestName] = useState(
    diagData && matchedPreset ? (matchedPreset._fromCustomObj ? 'Custom' : matchedPreset.name) : ''
  );
  const [customDosage, setCustomDosage] = useState(matchedPreset ? matchedPreset.defaultDosagePerLiter : 1.1);
  const [customUnit, setCustomUnit] = useState(matchedPreset ? matchedPreset.unit : 'g');
  const [customName, setCustomName] = useState(matchedPreset?._customName || 'Thuốc tự nhập');

  // Modal bảng chọn thuốc BVTV chuyên dụng (Custom Pesticide Picker Modal)
  const [showPestPicker, setShowPestPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCrop, setPickerCrop] = useState('all'); // 'all' | 'Lúa' | 'Ngô' | 'Cà chua'
  const [pickerTab, setPickerTab] = useState('all'); // 'all' | 'fungus' | 'bacteria' | 'pest' | 'bio' | 'custom'
  const [selectedCrop, setSelectedCrop] = useState(initialCrop); // 'Lúa' (450L/ha) | 'Ngô' (500L/ha) | 'Cà chua' (600L/ha)

  // Cập nhật khi diagData thay đổi (render-time sync theo chuẩn React)
  const [prevDiagData, setPrevDiagData] = useState(diagData);
  if (diagData !== prevDiagData) {
    setPrevDiagData(diagData);
    setSelectedCrop(initialCrop);
    if (diagData && matchedPreset) {
      if (matchedPreset._fromCustomObj) {
        setSelectedPestName('Custom');
        setCustomName(matchedPreset._customName || 'Thuốc');
      } else {
        setSelectedPestName(matchedPreset.name);
      }
      setCustomDosage(matchedPreset.defaultDosagePerLiter);
      setCustomUnit(matchedPreset.unit);
    } else if (!diagData) {
      setSelectedPestName((prev) => prev || '');
    }
  }

  // Chế độ tính toán: 'single_tank' (Pha theo 1 bình xịt) | 'by_area' (Tính theo diện tích ruộng lúa)
  const [calcMode, setCalcMode] = useState('single_tank');

  // Dung tích bình phun (Mặc định bình 16L đeo vai chuẩn đồng ruộng lúa)
  const [tankCapacity, setTankCapacity] = useState(16);
  const [isCustomTank, setIsCustomTank] = useState(false);
  const [customTankInput, setCustomTankInput] = useState('16');

  const [areaValue, setAreaValue] = useState(1); // VD: 1 công/sào hoặc 1 ha
  const [areaUnit, setAreaUnit] = useState('sao_nam'); // 'm2' | 'sao_bac' | 'sao_trung' | 'sao_nam' | 'ha'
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
      if (Array.isArray(preset.suitableCrops) && preset.suitableCrops.length === 1) {
        setSelectedCrop(preset.suitableCrops[0]);
      }
    }
    setShowPestPicker(false);
  };

  // Lấy dung tích bình thực tế
  const effectiveTankCapacity = useMemo(() => {
    if (isCustomTank) {
      return Math.max(0.5, parseFloat(customTankInput) || 16);
    }
    return Number(tankCapacity) || 16;
  }, [isCustomTank, customTankInput, tankCapacity]);

  // Danh sách thuốc được lọc trong Bảng chọn
  const filteredPresetsForPicker = useMemo(() => {
    return POPULAR_PESTICIDES_PRESETS.filter((p) => {
      // Crop filter
      if (pickerCrop !== 'all' && p.type_code !== 'custom' && !p.suitableCrops.includes(pickerCrop)) {
        return false;
      }
      // Tab filter
      if (pickerTab === 'fungus' && p.type_code !== 'fungus') return false;
      if (pickerTab === 'pest' && p.type_code !== 'pest') return false;
      if (pickerTab === 'bacteria' && p.type_code !== 'bacteria') return false;
      if (pickerTab === 'bio' && p.type_code !== 'bio') return false;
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
  }, [pickerCrop, pickerSearch, pickerTab]);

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
    const areaM2 = Math.max(1, (parseFloat(areaValue) || 1) * (unitMultipliers[areaUnit] || 1));
    const areaHa = areaM2 / 10000;

    // 2. Hệ số điều chỉnh theo Cấp độ bệnh lâm sàng (Lesion Severity Stage)
    const stageCode = diagData?.stage_code ?? (diagData?.lesion_staging?.stage_code ?? 2);
    let stageMultiplier = 1.0;
    if (diagData) {
      if (stageCode <= 1) stageMultiplier = 1.0;
      else if (stageCode === 2) stageMultiplier = 1.05;
      else if (stageCode === 3) stageMultiplier = 1.20;
      else if (stageCode >= 4) stageMultiplier = 1.25;
    }

    // 3. Định mức nước phun chuẩn theo loại cây trồng (Lúa 450 L/ha, Ngô 500 L/ha, Cà chua 600 L/ha; Drone ULV 25 L/ha)
    const isDrone = !isCustomTank && (effectiveTankCapacity === 30 || effectiveTankCapacity === 50);
    const cropWaterRates = { 'Lúa': 450, 'Ngô': 500, 'Cà chua': 600, 'Táo': 600, 'Nho': 600 };
    const standardWaterPerHa = cropWaterRates[selectedCrop] || 450;
    const waterRateLitersPerHa = isDrone ? 25 : standardWaterPerHa;
    // Khi phun Drone ULV (25L/ha), tổng lượng thuốc trên 1 ha vẫn giữ nguyên nên nồng độ đậm đặc hơn
    const ulvConcentrationFactor = isDrone ? (standardWaterPerHa / waterRateLitersPerHa) : 1;

    // 4. Lượng thuốc đong cho MỖI BÌNH (ml hoặc g)
    const effectiveDosagePerL = (Number(customDosage) || activePesticide.defaultDosagePerLiter) * stageMultiplier * ulvConcentrationFactor;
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
      } else if (dosePerTank <= 80.0) {
        const capEstimate = (dosePerTank / 10).toFixed(1);
        householdMeasure = `~${capEstimate} nắp chai tiêu chuẩn (mỗi nắp ~10ml) hoặc cốc chia vạch`;
      } else {
        const bottleEst = (dosePerTank / 100).toFixed(1);
        householdMeasure = `Đong bằng ca chia vạch (${dosePerTank}ml ≈ ${bottleEst} chai 100ml)`;
      }
    } else {
      // Dạng bột (g)
      if (dosePerTank < 2.0) {
        householdMeasure = `~${dosePerTank}g (khoảng 1/2 muỗng nhỏ sữa chua gạt ngang)`;
      } else if (dosePerTank <= 6.0) {
        const tsp = (dosePerTank / 5).toFixed(1);
        householdMeasure = `~${tsp} thìa cà phê gạt ngang (1 thìa cafe ≈ 5g)`;
      } else if (dosePerTank <= 60.0) {
        const spoonEstimate = (dosePerTank / 15).toFixed(1);
        householdMeasure = `~${spoonEstimate} muỗng canh gạt ngang (mỗi muỗng canh ≈ 15g)`;
      } else {
        const packEst = (dosePerTank / 100).toFixed(1);
        householdMeasure = `Cân đúng ${dosePerTank}g bằng cân tiểu ly (≈ ${packEst} gói 100g)`;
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
  }, [areaValue, areaUnit, effectiveTankCapacity, isCustomTank, customDosage, activePesticide, diagData, calcMode, selectedCrop]);

  // Chốt kết quả chỉ khi người dùng bấm nút "Tính Liều Lượng" (tránh nhảy số khi đang chọn thông số)
  const [submittedSnapshot, setSubmittedSnapshot] = useState(null);
  const currentInputSig = `${calcMode}|${selectedPestName}|${customName}|${customDosage}|${customUnit}|${effectiveTankCapacity}|${areaValue}|${areaUnit}`;
  const isResultStale = Boolean(submittedSnapshot && submittedSnapshot.sig !== currentInputSig);
  const resCalc = submittedSnapshot?.calculation || null;
  const resPest = submittedSnapshot?.pesticide || null;
  const resTank = submittedSnapshot?.effectiveTankCapacity || effectiveTankCapacity;
  const resMode = submittedSnapshot?.calcMode || calcMode;

  const handleComputeDosing = () => {
    if (!activePesticide || !calculation) return;
    setSubmittedSnapshot({
      sig: currentInputSig,
      calcMode,
      effectiveTankCapacity,
      areaValue,
      areaUnit,
      pesticide: { ...activePesticide },
      calculation: { ...calculation },
    });
  };

  // Sao chép hướng dẫn pha vào Clipboard
  const handleCopyGuide = () => {
    const c = resCalc || calculation;
    const p = resPest || activePesticide;
    const t = resTank || effectiveTankCapacity;
    const m = resMode || calcMode;
    if (!c || !p) return;
    const text = `📋 HƯỚNG DẪN PHA BÌNH THUỐC BVTV AGRITECH:
• Thuốc: ${p.name} (${p.active_ingredient})
• Chế độ: ${m === 'single_tank' ? `Pha 1 bình ${t}L` : `Phun cho ${submittedSnapshot?.areaValue || areaValue} ${submittedSnapshot?.areaUnit || areaUnit} (cần ${c.totalTanks} bình, ${c.totalWaterLiters}L nước)`}
👉 ĐONG CHO MỖI BÌNH ${t}L: ${c.dosePerTank} ${p.unit}
👉 DỤNG CỤ ĐONG: ${c.householdMeasure}
• Nồng độ định mức: ${c.effectiveDosagePerL} ${p.unit}/Lít nước
• Thời gian cách ly (PHI): ${p.isolationDays} ngày.`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Chuyển câu hỏi tính toán sang Cố Vấn AI Chatbot
  const handleConsultAIAboutDosing = () => {
    const c = resCalc || calculation;
    const p = resPest || activePesticide;
    const t = resTank || effectiveTankCapacity;
    if (onAskAI && p && c) {
      const prompt = `Tôi đang chuẩn bị pha thuốc ${p.name} (${p.active_ingredient}) cho bình ${t} Lít cây ${initialCrop}.
Công thức đã tính:
- Loại bình: ${t} Lít.
- Liều đong: ${c.dosePerTank} ${p.unit} (${c.householdMeasure}).
Xin chuyên gia nông nghiệp tư vấn giúp tôi:
1. Thuốc này có pha chung được với thuốc rầy/sâu hoặc phân bón lá không?
2. Cách hòa tan an toàn và thời điểm phun xịt trong ngày tốt nhất?`;

      onAskAI(prompt, `Tư vấn kỹ thuật pha bình thuốc ${p.name} cho bình ${t}L`);
      onClose();
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="clinical-modal-backdrop" onClick={onClose} style={{ zIndex: 10000, padding: '10px 14px', alignItems: 'center', overscrollBehavior: 'contain' }}>
      <div className="clinical-modal-wrapper" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 920, position: 'relative', margin: '0 auto' }}>
        
        {/* Toolbar Header */}
        <div
          className="clinical-toolbar"
          style={{
            border: '1px solid rgba(52, 211, 153, 0.3)',
            background: 'linear-gradient(135deg, #0f1c16 0%, #0b1410 100%)',
            borderRadius: 12,
            padding: '8px 14px',
            marginBottom: 8,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
          }}
        >
          <div className="toolbar-left" style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <span
              className="toolbar-badge"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 11px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: '0.03em',
                background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.22) 0%, rgba(52, 211, 153, 0.1) 100%)',
                color: '#6ee7b7',
                border: '1px solid rgba(52, 211, 153, 0.38)',
              }}
            >
              <span>🧮</span>
              <span>{lang === 'en' ? 'PRECISION DOSING & TANK MIX CALCULATOR' : 'MÁY TÍNH LIỀU LƯỢNG PHA BÌNH THUỐC BVTV'}</span>
            </span>
            <span className="toolbar-sub" style={{ color: '#9ca3af', fontSize: 11.5 }}>
              {lang === 'en' ? '1.5L–200L tanks & Drones • 4 Rights' : 'Từ bình 1.5L đến phuy 200L & Drone • Chuẩn 4 Đúng'}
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
          borderRadius: 14,
          padding: '14px 16px',
          color: '#e5e7eb',
          boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
        }}>

          {/* Banner thông báo đồng bộ theo ca bệnh (nếu có diagData) */}
          {diagData ? (
            <div style={{
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(52, 211, 153, 0.35)',
              borderRadius: 10,
              padding: '7px 12px',
              marginBottom: 10,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
              fontSize: 11.5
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
          <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setCalcMode('single_tank')}
              style={{
                flex: '1 1 220px',
                padding: '7px 12px',
                borderRadius: 9,
                background: calcMode === 'single_tank' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255,255,255,0.03)',
                border: calcMode === 'single_tank' ? '1.5px solid var(--neon)' : '1px solid rgba(255,255,255,0.08)',
                color: calcMode === 'single_tank' ? '#34d399' : '#9ca3af',
                fontWeight: 800,
                fontSize: 12.5,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                transition: 'all 0.15s ease'
              }}
            >
              <span>🧴</span>
              <span>Pha theo 1 bình xịt</span>
            </button>
            <button
              type="button"
              onClick={() => setCalcMode('by_area')}
              style={{
                flex: '1 1 220px',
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
              <span>🌱</span>
              <span>Tính theo diện tích (Sào / Ha)</span>
            </button>
          </div>

          {/* Grid 2 Cột Responsive: Bên trái nhập liệu / Bên phải kết quả ra lò */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 18, alignItems: 'start' }}>
            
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
                      <PesticideThumb name={activePesticide?.name} type={activePesticide?.type || ''} size={48} />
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

                {/* Phân nhóm rõ ràng: Bình phun phổ biến / Bình nhỏ & Drone */}
                <div style={{ marginBottom: 6, fontSize: 10.5, color: '#9ca3af', fontWeight: 600 }}>
                  🎒 BÌNH PHUN PHỔ BIẾN & DRONE:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))', gap: 6, marginBottom: 10 }}>
                  {[
                    { cap: 16, label: 'Bình 16L', icon: '🎒', sub: 'Đeo vai chuẩn' },
                    { cap: 20, label: 'Bình 20L', icon: '⚡', sub: 'Bình điện' },
                    { cap: 25, label: 'Bình 25L', icon: '🚜', sub: 'Máy xăng' },
                    { cap: 30, label: 'Drone 30L', icon: '🛸', sub: 'Phun ULV' }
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
                  🧴 BÌNH THỬ NGHIỆM NHỎ, PHUY LỚN & TÙY CHỈNH:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(74px, 1fr))', gap: 6 }}>
                  {[
                    { cap: 2, label: 'Bình 2L', icon: '🧴', sub: 'Thử nghiệm' },
                    { cap: 5, label: 'Bình 5L', icon: '🪣', sub: 'Xách tay' },
                    { cap: 8, label: 'Bình 8L', icon: '🎒', sub: 'Mini' },
                    { cap: 200, label: 'Phuy 200L', icon: '🛢️', sub: 'Bồn lớn' },
                    { cap: 'custom', label: 'Tùy chỉnh', icon: '⚙️', sub: 'Nhập lít' }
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

              {/* 3. NHẬP DIỆN TÍCH VƯỜN / RUỘNG (Chỉ hiển thị khi chọn chế độ by_area) */}
              {calcMode === 'by_area' && (
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#a7f3d0' }}>
                    3. Diện tích vườn / ruộng cần phun:
                  </label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={areaValue}
                      onChange={(e) => setAreaValue(e.target.value)}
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

                  {/* Pills chọn đơn vị diện tích 1 chạm */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
                    {[
                      { id: 'm2', label: 'm²', sub: 'Ô nhỏ' },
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

                  {/* Chọn loại cây trồng để tự động điều chỉnh định mức nước/ha */}
                  <div style={{ display: 'flex', gap: 6, marginTop: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                    {[
                      { id: 'Lúa', label: '🌾 Lúa (450L/ha)' },
                      { id: 'Ngô', label: '🌽 Ngô (500L/ha)' },
                      { id: 'Cà chua', label: '🍅 Cà chua (600L/ha)' },
                      { id: 'Táo', label: '🍎 Táo (600L/ha)' },
                      { id: 'Nho', label: '🍇 Nho (600L/ha)' }
                    ].map((c) => {
                      const isSel = selectedCrop === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCrop(c.id)}
                          style={{
                            flex: 1,
                            padding: '6px 4px',
                            borderRadius: 8,
                            background: isSel ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255,255,255,0.03)',
                            border: isSel ? '1.5px solid #38bdf8' : '1px solid rgba(255,255,255,0.08)',
                            color: isSel ? '#7dd3fc' : '#9ca3af',
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>

                  {calculation && (
                    <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 6 }}>
                      Quy đổi: <strong>{calculation.areaM2.toLocaleString('vi-VN')} m²</strong> (~{(calculation.areaHa).toFixed(3)} ha · Định mức {calculation.waterRateLitersPerHa}L nước/ha cho cây {selectedCrop})
                    </div>
                  )}
                </div>
              )}

            </div>

            {/* ── CỘT PHẢI: KẾT QUẢ ĐONG THUỐC CHI TIẾT ── */}
            <div style={{
              background: 'rgba(0, 0, 0, 0.35)',
              border: isResultStale ? '1.5px solid rgba(245, 158, 11, 0.55)' : '1.5px solid rgba(52, 211, 153, 0.4)',
              borderRadius: 14,
              padding: '18px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}>
              
              {!selectedPestName ? (
                /* Trạng thái 1: Chưa chọn thuốc */
                <div style={{ textAlign: 'center', padding: '50px 16px', color: '#9ca3af' }}>
                  <div style={{ fontSize: 44, marginBottom: 12 }}>🧪</div>
                  <h3 style={{ color: '#fff', fontSize: 15, fontWeight: 800, marginBottom: 8 }}>
                    Chưa Chọn Loại Thuốc BVTV
                  </h3>
                  <p style={{ fontSize: 12.5, lineHeight: 1.5, maxWidth: 280, margin: '0 auto 16px', color: '#d1d5db' }}>
                    👈 Bấm vào nút màu vàng bên trái để mở <strong>Bảng chọn thuốc BVTV</strong>, chọn bình phun rồi bấm <strong>Tính Liều Lượng</strong>:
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
              ) : !submittedSnapshot ? (
                /* Trạng thái 2: Đã chọn thuốc nhưng chưa bấm nút Tính -> Phiếu tóm tắt thông số */
                <div style={{ padding: '20px 10px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 36, marginBottom: 8 }}>📋</div>
                    <h3 style={{ color: '#fff', fontSize: 15, fontWeight: 800, margin: '0 0 6px' }}>
                      {lang === 'en' ? 'Ready to Calculate Dosage' : 'Sẵn Sàng Tính Liều Lượng'}
                    </h3>
                    <p style={{ fontSize: 12, color: '#9ca3af', margin: 0, lineHeight: 1.5 }}>
                      {lang === 'en'
                        ? 'Review your selected parameters below, then press Calculate to lock in exact dosing.'
                        : 'Kiểm tra lại các thông số bạn vừa chọn bên dưới rồi bấm nút Tính để chốt công thức đong an toàn:'}
                    </p>
                  </div>

                  <div style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    borderRadius: 12,
                    padding: '12px 14px',
                    fontSize: 12.5,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ color: '#9ca3af' }}>Thuốc đã chọn:</span>
                      <strong style={{ color: '#34d399', textAlign: 'right' }}>{activePesticide?.name}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ color: '#9ca3af' }}>Định mức pha:</span>
                      <strong style={{ color: '#fff' }}>{customDosage} {customUnit}/Lít</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ color: '#9ca3af' }}>Dung tích bình:</span>
                      <strong style={{ color: '#fff' }}>{effectiveTankCapacity} Lít</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ color: '#9ca3af' }}>Chế độ tính:</span>
                      <strong style={{ color: '#fbbf24' }}>
                        {calcMode === 'single_tank' ? 'Pha đúng 1 bình' : `Theo diện tích (${areaValue} ${areaUnit})`}
                      </strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn-neon"
                    onClick={handleComputeDosing}
                    style={{ width: '100%', padding: '12px 16px', borderRadius: 10, fontWeight: 900, fontSize: 13.5 }}
                  >
                    🧮 {lang === 'en' ? 'Calculate Dosage Now' : 'Tính Liều Lượng Pha Thuốc Ngay'}
                  </button>
                </div>
              ) : resCalc && resPest ? (
                /* Trạng thái 3: Đã bấm Tính -> hiển thị kết quả chốt theo snapshot */
                <>
                  {isResultStale && (
                    <div style={{
                      background: 'rgba(245, 158, 11, 0.14)',
                      border: '1px solid rgba(245, 158, 11, 0.45)',
                      borderRadius: 10,
                      padding: '8px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      fontSize: 12,
                      color: '#fde68a',
                    }}>
                      <span>⚠️ Thông số bên trái vừa thay đổi — bấm <strong>Tính lại</strong> để cập nhật!</span>
                      <button
                        type="button"
                        onClick={handleComputeDosing}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 7,
                          border: 'none',
                          background: '#f59e0b',
                          color: '#07110d',
                          fontWeight: 800,
                          fontSize: 11.5,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Tính lại
                      </button>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, opacity: isResultStale ? 0.58 : 1, transition: 'opacity 0.2s ease' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 10 }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--neon)', textTransform: 'uppercase' }}>
                      🎯 KẾT QUẢ PHA BÌNH {resTank}L:
                    </span>
                    <span style={{ fontSize: 11, background: 'rgba(16,185,129,0.15)', color: '#34d399', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>
                      PHI: {resPest.isolationDays} ngày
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
                      LƯỢNG THUỐC ĐONG CHO BÌNH {resTank} LÍT ({resPest.name}):
                    </div>
                    <div style={{ fontSize: 34, fontWeight: 900, color: '#34d399', margin: '4px 0' }}>
                      {resCalc.dosePerTank} <span style={{ fontSize: 20 }}>{resPest.unit}</span>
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
                      👉 {resCalc.householdMeasure}
                    </div>
                    {resCalc.isDrone && (
                      <div style={{ fontSize: 11, color: '#93c5fd', marginTop: 6, fontWeight: 700 }}>
                        🛸 Chế độ Drone ULV (25 L/ha): Đã tự động quy đổi nồng độ đậm đặc x18 lần theo diện tích bay.
                      </div>
                    )}
                  </div>

                  {/* THÔNG SỐ TOÀN VƯỜN (HOẶC PHA 1 BÌNH) */}
                  {resMode === 'by_area' ? (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
                      <div style={{ background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
                        <div style={{ color: '#9ca3af', fontSize: 11 }}>Số bình cần phun:</div>
                        <strong style={{ fontSize: 16, color: '#fff' }}>{resCalc.totalTanks} bình</strong>
                      </div>
                      <div style={{ background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
                        <div style={{ color: '#9ca3af', fontSize: 11 }}>Tổng lượng nước:</div>
                        <strong style={{ fontSize: 16, color: '#fff' }}>{resCalc.totalWaterLiters} Lít</strong>
                      </div>
                      <div style={{ background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
                        <div style={{ color: '#9ca3af', fontSize: 11 }}>Tổng thuốc cả ruộng:</div>
                        <strong style={{ fontSize: 16, color: '#f59e0b' }}>{resCalc.totalChemical} {resPest.unit}</strong>
                      </div>
                      <div style={{ background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
                        <div style={{ color: '#9ca3af', fontSize: 11 }}>Cần mua ở đại lý:</div>
                        <strong style={{ fontSize: 13, color: '#a7f3d0' }}>
                          {resCalc.packsNeeded} gói/chai ({resCalc.packSize}{resPest.unit})
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)', fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ color: '#9ca3af' }}>Dung tích bình:</span>
                        <strong style={{ color: '#fff' }}>{resTank} Lít nước sạch</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ color: '#9ca3af' }}>Nồng độ khuyến cáo:</span>
                        <strong style={{ color: '#34d399' }}>{resCalc.effectiveDosagePerL} {resPest.unit}/Lít</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#9ca3af' }}>Cách ly thu hoạch (PHI):</span>
                        <strong style={{ color: '#f59e0b' }}>{resPest.isolationDays} ngày</strong>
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
                    <strong style={{ color: '#60a5fa' }}>💡 Quy tắc pha chuẩn:</strong> Đổ khoảng 1/3 lượng nước sạch vào bình → Đong <strong>{resCalc.dosePerTank}{resPest.unit}</strong> thuốc vào một ca nhỏ khuấy tan trước → Đổ vào bình và bổ sung nước cho đủ <strong>{resTank}L</strong> → Đóng nắp lắc đều trước khi xịt.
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
                placeholder="🔍 Tìm theo tên thuốc (Beam, Nativo, Tilt Super, Amistar Top, Ridomil...), hoạt chất, hoặc bệnh lá cây trồng..."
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

            {/* Lọc theo cây trồng (Lúa · Ngô · Cà chua · Táo · Nho) */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: `Tất cả (${POPULAR_PESTICIDES_PRESETS.length - 1})` },
                { id: 'Lúa', label: '🌾 Lúa' },
                { id: 'Ngô', label: '🌽 Ngô' },
                { id: 'Cà chua', label: '🍅 Cà chua' },
                { id: 'Táo', label: '🍎 Táo' },
                { id: 'Nho', label: '🍇 Nho' }
              ].map((cp) => {
                const isSel = pickerCrop === cp.id;
                return (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => setPickerCrop(cp.id)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 999,
                      background: isSel ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255,255,255,0.03)',
                      border: isSel ? '1.5px solid #38bdf8' : '1px solid rgba(255,255,255,0.08)',
                      color: isSel ? '#7dd3fc' : '#9ca3af',
                      fontWeight: 800,
                      fontSize: 12,
                      cursor: 'pointer'
                    }}
                  >
                    {cp.label}
                  </button>
                );
              })}
            </div>

            {/* Tabs phân loại nhóm thuốc */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: 'Tất cả nhóm', icon: '🧪' },
                { id: 'fungus', label: 'Trừ nấm', icon: '🍄' },
                { id: 'bacteria', label: 'Trừ vi khuẩn', icon: '🦠' },
                { id: 'pest', label: 'Trừ sâu / Nhện', icon: '🐛' },
                { id: 'bio', label: 'Sinh học', icon: '🌿' },
                { id: 'custom', label: 'Tự nhập khác', icon: '⚙️' }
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

            {/* Danh sách thẻ thuốc dạng Grid Responsive */}
            <div style={{
              overflowY: 'auto',
              maxHeight: '52vh',
              paddingRight: 4,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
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

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px 0 6px' }}>
                        <PesticideThumb name={p.name} type={p.type || ''} size={44} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <h4 style={{ fontSize: 15.5, fontWeight: 900, color: '#fff', margin: '0 0 2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {p.name}
                          </h4>
                          <div style={{ fontSize: 11.5, color: '#10b981', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {p.active_ingredient}
                          </div>
                        </div>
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
