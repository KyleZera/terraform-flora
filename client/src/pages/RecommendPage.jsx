import React, { useState, useMemo, useEffect } from 'react';
import { API_BASE_URL } from '../constants/config';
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

const getCropCode = (key = '') => {
  if (key.startsWith('Grape__')) return 'Grape';
  if (key.startsWith('Apple__')) return 'Apple';
  if (key.startsWith('Corn__')) return 'Corn';
  if (key.startsWith('Tomato__')) return 'Tomato';
  return 'Rice';
};

const getCropNameVi = (key = '') => {
  const c = getCropCode(key);
  if (c === 'Grape') return 'Nho';
  if (c === 'Apple') return 'Táo';
  if (c === 'Corn') return 'Ngô';
  if (c === 'Tomato') return 'Cà chua';
  return 'Lúa';
};

const getPathogenGroup = (key = '', entry = {}) => {
  const txt = `${key} ${entry.pathogen || ''} ${entry.disease_name || ''}`.toLowerCase();
  if (key.endsWith('__Healthy') || txt.includes('healthy') || txt.includes('khỏe') || txt.includes('không có')) return 'HEALTHY';
  if (txt.includes('virus') || txt.includes('khảm') || txt.includes('xoăn vàng')) return 'VIRUS';
  if (txt.includes('bacterial') || txt.includes('xanthomonas') || txt.includes('bạc lá') || txt.includes('vi khuẩn')) return 'BACTERIA';
  if (txt.includes('hispa') || txt.includes('sâu gai') || txt.includes('bọ cánh cứng') || txt.includes('spider') || txt.includes('nhện đỏ') || txt.includes('tetranychus')) return 'PEST';
  return 'FUNGAL';
};

const SYMPTOM_PRESETS = [
  { id: 'mat_en', crop: 'Rice', vi: 'Vết hình mắt én, tâm xám tro', en: 'Spindle-shaped lesions, gray center', keyword: 'hình mắt én' },
  { id: 'co_bong', crop: 'Rice', vi: 'Cổ bông thâm nâu đen, gãy gục', en: 'Dark brown neck rot, empty panicle', keyword: 'thâm cổ bông' },
  { id: 'chay_bia', crop: 'Rice', vi: 'Mép lá cháy vàng cam, gợn sóng', en: 'Wavy yellow-orange leaf margin blight', keyword: 'cháy bìa lá' },
  { id: 'hat_me', crop: 'Rice', vi: 'Đốm tròn nâu sẫm giống hạt mè', en: 'Sesame-like dark brown oval spots', keyword: 'đốm nâu hạt mè' },
  { id: 'vet_trang', crop: 'Rice', vi: 'Vệt trắng song song dọc gân lá', en: 'Parallel white scraped streaks', keyword: 'vệt trắng song song' },
  { id: 'bong_nuoc', crop: 'Rice', vi: 'Vòng đồng tâm như vết bỏng nước', en: 'Concentric water-scald rings at tip', keyword: 'vòng đồng tâm' },
  { id: 'soc_nau', crop: 'Rice', vi: 'Vết sọc nâu đỏ hẹp chạy dọc gân', en: 'Narrow reddish-brown linear stripes', keyword: 'vết sọc nâu hẹp' },
  { id: 'dom_den', crop: 'Rice', vi: 'Đốm đen nhánh nổi gồ rải rác', en: 'Raised glossy black smut dots', keyword: 'đốm đen nhánh' },
  { id: 'gi_sat_ngo', crop: 'Corn', vi: 'Ổ bào tử nâu đỏ nổi gồ hai mặt lá ngô', en: 'Reddish-brown raised rust pustules on corn leaf', keyword: 'gỉ sắt ngô' },
  { id: 'dom_xam_ngo', crop: 'Corn', vi: 'Vết chữ nhật xám tro song song gân lá ngô', en: 'Rectangular gray lesions between corn veins', keyword: 'đốm lá xám ngô' },
  { id: 'chay_la_ngo', crop: 'Corn', vi: 'Vết cháy lớn hình điếu xì gà trên lá ngô', en: 'Large cigar-shaped blight lesions on corn leaf', keyword: 'cháy lá lớn ngô' },
  { id: 'moc_suong_ca_chua', crop: 'Tomato', vi: 'Vết úng nước xanh xám, mốc trắng mặt dưới lá cà chua', en: 'Water-soaked gray-green blight with white mold on tomato leaf', keyword: 'mốc sương cà chua' },
  { id: 'dom_vong_ca_chua', crop: 'Tomato', vi: 'Đốm tròn nâu có vòng đồng tâm như bia bắn trên cà chua', en: 'Concentric target-ring brown spots on tomato leaf', keyword: 'đốm vòng cà chua' },
  { id: 'dom_vi_khuan_ca_chua', crop: 'Tomato', vi: 'Đốm đen nhỏ úng nước có quầng vàng trên lá cà chua', en: 'Small water-soaked dark bacterial spots with yellow halo on tomato', keyword: 'đốm vi khuẩn cà chua' },
  { id: 'moc_la_ca_chua', crop: 'Tomato', vi: 'Mặt trên vàng nhạt, mặt dưới có lớp mốc nhung màu ô liu', en: 'Pale yellow upper spots with olive-brown velvety mold underneath', keyword: 'mốc lá cà chua' },
  { id: 'septoria_ca_chua', crop: 'Tomato', vi: 'Nhiều đốm tròn nhỏ tâm xám trắng chấm đen trên lá già cà chua', en: 'Numerous tiny gray-center spots with black specks on lower tomato leaves', keyword: 'đốm lá septoria cà chua' },
  { id: 'dom_dich_ca_chua', crop: 'Tomato', vi: 'Đốm nâu sẫm đồng tâm giống mắt bò dễ rách thủng trên cà chua', en: 'Bullseye dark brown target spots prone to tearing on tomato', keyword: 'đốm đích cà chua' },
  { id: 'kham_virus_ca_chua', crop: 'Tomato', vi: 'Lá cà chua loang lổ khảm xanh đậm nhạt, biến dạng hình dương xỉ', en: 'Mottled light/dark green mosaic pattern and fern-like distortion', keyword: 'khảm virus cà chua' },
  { id: 'xoan_vang_ca_chua', crop: 'Tomato', vi: 'Lá ngọn cà chua cuốn hình thìa, xoăn vàng rực', en: 'Upward curled yellow tomato top leaves', keyword: 'xoăn vàng lá cà chua' },
  { id: 'nhen_do_ca_chua', crop: 'Tomato', vi: 'Chấm vàng li ti kim châm, mạng tơ mặt dưới lá cà chua', en: 'Tiny yellow stippling and webbing under tomato leaf', keyword: 'nhện đỏ cà chua' },
  { id: 'ghe_la_tao', crop: 'Apple', vi: 'Đốm tròn ô-liu đến nâu đen có lớp phấn mịn trên lá táo', en: 'Olive-green to dark brown velvety scab spots on apple leaf', keyword: 'ghẻ lá táo' },
  { id: 'thoi_den_tao', crop: 'Apple', vi: 'Đốm tròn nâu có viền tím sẫm dạng mắt ếch trên lá táo', en: 'Frogeye brown spots with purple border on apple leaf', keyword: 'thối đen lá táo' },
  { id: 'gi_sat_tao', crop: 'Apple', vi: 'Đốm tròn màu vàng cam sáng nổi rõ trên mặt lá táo', en: 'Bright orange-yellow cedar rust spots on apple leaf', keyword: 'gỉ sắt lá táo' },
  { id: 'thoi_den_nho', crop: 'Grape', vi: 'Đốm nâu đỏ viền sẫm có chấm đen li ti trên lá nho', en: 'Reddish-brown black rot spots with tiny black pycnidia on grape leaf', keyword: 'thối đen lá nho' },
  { id: 'esca_nho', crop: 'Grape', vi: 'Dải sọc vàng xen nâu đỏ dạng sọc hổ giữa gân lá nho', en: 'Tiger-stripe yellow and reddish-brown bands on grape leaf', keyword: 'esca lá nho' },
  { id: 'chay_la_nho', crop: 'Grape', vi: 'Đốm đa giác nâu sẫm liên kết thành mảng cháy trên lá nho', en: 'Irregular dark brown blight patches on grape leaf', keyword: 'cháy lá nho' },
  { id: 'la_khoe', crop: 'ALL', vi: 'Lá xanh tươi, không có đốm lạ', en: 'Lush green leaf, no lesions', keyword: 'lá xanh tươi' },
];

const CLINICAL_CONFIRM_QUESTIONS = {
  Rice__BacterialLeafBlight: [
    { vi: 'Vết bệnh có bắt đầu từ mép lá hoặc chóp lá rồi lan dọc theo gân không?', en: 'Does the lesion start from the leaf margin or tip and spread along the veins?' },
    { vi: 'Ranh giới giữa phần cháy vàng/trắng xám và phần lá xanh có dạng gợn sóng không?', en: 'Is the boundary between the yellow/gray blight and green tissue wavy?' },
    { vi: 'Sáng sớm khi có sương có thấy giọt dịch vi khuẩn đục/vàng nhạt trên vết bệnh không?', en: 'In early morning dew, are cloudy/yellowish bacterial ooze droplets visible?' },
  ],
  Rice__LeafBlast: [
    { vi: 'Vết bệnh có hình thoi (hình mắt én) nhọn ở hai đầu không?', en: 'Are the lesions spindle-shaped (eye-shaped) with pointed ends?' },
    { vi: 'Tâm vết bệnh có màu xám tro và viền ngoài màu nâu đỏ không?', en: 'Do lesions have a gray center with a reddish-brown border?' },
    { vi: 'Ruộng có đang gặp thời tiết âm u, nhiều sương mù hoặc vừa bón thừa đạm không?', en: 'Has the field experienced overcast/foggy weather or excess nitrogen fertilizer?' },
  ],
  Rice__NeckBlast: [
    { vi: 'Cổ bông lúa có vết thâm nâu đen và bị teo thắt lại không?', en: 'Does the panicle neck show dark brown rot and constriction?' },
    { vi: 'Bông lúa có bị lép trắng toàn bộ hoặc gãy gục tại vị trí cổ bông không?', en: 'Are panicles completely empty/white or breaking at the neck?' },
  ],
  Rice__BrownSpot: [
    { vi: 'Trên phiến lá có nhiều đốm tròn hoặc bầu dục màu nâu sẫm giống hạt mè không?', en: 'Are there multiple round/oval dark brown spots resembling sesame seeds?' },
    { vi: 'Xung quanh các đốm nâu có quầng vàng nhạt bao bọc không?', en: 'Is each brown spot surrounded by a pale yellow halo?' },
  ],
  Rice__LeafScald: [
    { vi: 'Vết cháy ở chóp hoặc mép lá có các vòng đồng tâm nâu xen xám như vết bỏng nước không?', en: 'Do tip/margin lesions show concentric brown-gray rings like scalded tissue?' },
    { vi: 'Ruộng lúa có tán rậm rạp, ẩm độ cao hoặc bị ngập úng gần đây không?', en: 'Is the canopy dense/humid or recently waterlogged?' },
  ],
  Rice__NarrowBrownLeafSpot: [
    { vi: 'Vết bệnh có dạng sọc hẹp, dài, màu nâu đỏ chạy dọc theo gân lá không?', en: 'Are lesions narrow, elongated reddish-brown linear stripes along the veins?' },
    { vi: 'Lúa có đang ở giai đoạn làm đòng đến trỗ bông không?', en: 'Is the rice crop currently in booting to heading stage?' },
  ],
  Rice__LeafSmut: [
    { vi: 'Trên lá có các chấm nhỏ màu đen nhánh hơi nổi gồ rải rác giữa các gân không?', en: 'Are there small glossy black slightly raised dots scattered between veins?' },
    { vi: 'Vết bệnh có kích thước nhỏ và không gây cháy lan thành mảng lớn không?', en: 'Are the spots small without merging into large blighted patches?' },
  ],
  Rice__Hispa: [
    { vi: 'Trên mặt lá có các vệt trắng mờ song song dọc gân do bị cạo biểu bì không?', en: 'Are there parallel pale white scraped streaks along the leaf veins?' },
    { vi: 'Có quan sát thấy bọ cánh cứng nhỏ màu đen có gai trên lá vào sáng sớm không?', en: 'Are small spiny black beetles observed on the leaves in the morning?' },
  ],
  Corn__CommonRust: [
    { vi: 'Trên cả hai mặt lá ngô có các ổ bào tử nhỏ màu nâu đỏ hơi gồ lên như gỉ sắt không?', en: 'Are small reddish-brown raised rust pustules visible on both sides of the corn leaf?' },
    { vi: 'Khi chạm vào ổ bệnh có thấy lớp bụi phấn màu nâu dính lên tay không?', en: 'Do the pustules release rusty brown powdery spores when touched?' },
  ],
  Corn__GrayLeafSpot: [
    { vi: 'Vết bệnh trên lá ngô có hình chữ nhật hẹp, chạy song song và bị chặn bởi các gân lá không?', en: 'Are the corn leaf lesions narrow rectangles running parallel between the veins?' },
    { vi: 'Màu vết bệnh có chuyển dần từ vàng nâu sang xám tro không?', en: 'Do the lesions turn from tan/brown to ash-gray?' },
  ],
  Corn__NorthernLeafBlight: [
    { vi: 'Trên lá ngô có các vết cháy lớn hình điếu xì gà (thuôn dài 3–15 cm, hai đầu nhọn) không?', en: 'Are there large cigar-shaped lesions (3–15 cm long, tapered ends) on the corn leaf?' },
    { vi: 'Khi trời ẩm có thấy lớp mốc bào tử màu xám đen phủ trên vết bệnh không?', en: 'In humid weather, is a dark gray spore mold layer visible on the lesion?' },
  ],
  Tomato__LateBlight: [
    { vi: 'Lá cà chua có vết úng nước màu xanh xám như bị nước sôi và mốc trắng mịn ở mặt dưới không?', en: 'Are there water-soaked gray-green lesions with fine white mold underneath?' },
    { vi: 'Thời tiết gần đây có mát ẩm, nhiều sương mù hoặc mưa phùn kéo dài không?', en: 'Has recent weather been cool, foggy, or persistently drizzly?' },
  ],
  Tomato__EarlyBlight: [
    { vi: 'Vết đốm nâu trên lá già cà chua có các vòng tròn đồng tâm giống bia bắn không?', en: 'Do brown lesions on older tomato leaves show concentric target-like rings?' },
  ],
  Tomato__YellowLeafCurlVirus: [
    { vi: 'Lá ngọn cà chua có nhỏ lại, cong cuốn lên hình thìa và vàng rực không?', en: 'Are top tomato leaves small, curled upward like a spoon, and bright yellow?' },
    { vi: 'Trong vườn có xuất hiện bọ phấn trắng nhỏ bay lên khi rung tán cây không?', en: 'Do tiny whiteflies flutter up when shaking the canopy?' },
  ],
  Tomato__SpiderMites: [
    { vi: 'Mặt trên lá cà chua có vô số chấm vàng li ti như kim châm và mạng tơ mỏng mặt dưới không?', en: 'Are there tiny yellow stipples on top and fine webbing underneath?' },
  ],
  Tomato__BacterialSpot: [
    { vi: 'Trên lá cà chua có nhiều đốm nhỏ màu nâu đen, hơi úng nước và có quầng vàng bao quanh không?', en: 'Are there many small dark brown water-soaked spots with yellow halos?' },
  ],
  Tomato__LeafMold: [
    { vi: 'Mặt trên lá có đốm vàng nhạt còn mặt dưới phủ lớp mốc nhung màu xanh ô liu hoặc nâu tím không?', en: 'Are there pale yellow upper spots with olive-green/brown velvety mold underneath?' },
  ],
  Tomato__SeptoriaLeafSpot: [
    { vi: 'Trên lá già gần gốc có hàng loạt đốm tròn nhỏ (1–3 mm) tâm xám trắng có chấm đen li ti không?', en: 'Are there numerous tiny round spots (1–3 mm) with gray centers and black specks on lower leaves?' },
  ],
  Tomato__TargetSpot: [
    { vi: 'Vết đốm nâu sẫm có vòng đồng tâm rõ như mắt bò và dễ khô rách thủng phần tâm không?', en: 'Do dark brown spots show distinct bullseye rings and tear easily at the center?' },
  ],
  Tomato__MosaicVirus: [
    { vi: 'Phiến lá cà chua có bị loang lổ xanh đậm xen vàng nhạt và biến dạng xoắn hẹp như lá dương xỉ không?', en: 'Are leaves mottled dark/light green and narrowed into fern-like shapes?' },
  ],
};

const buildFallbackStagePlans = (disInfo = {}, isHealthy = false, isEn = false) => {
  if (isHealthy) {
    return [
      {
        phase: isEn ? 'Current Care' : 'Duy trì hiện tại',
        title: isEn ? 'Standard agronomic maintenance' : 'Chăm sóc chuẩn nông học',
        action: isEn
          ? 'No pesticide needed; maintain balanced N-P-K fertilization and AWD water management.'
          : 'Không phun thuốc BVTV; giữ chế độ nước và phân bón cân đối N-P-K.',
      },
      {
        phase: isEn ? 'Routine Check (Every 3–5 days)' : 'Theo dõi định kỳ (3–5 ngày/lần)',
        title: isEn ? 'Early preventive monitoring' : 'Giám sát phòng ngừa sớm',
        action: isEn
          ? 'Inspect rice fields regularly and use AI Diagnosis immediately if new spots appear.'
          : 'Thăm đồng thường xuyên và quét AI ngay khi thấy dấu hiệu bất thường.',
      },
    ];
  }
  return [
    {
      phase: isEn ? 'Immediate (Day 1–2)' : 'Xử lý ngay (Ngày 1–2)',
      title: isEn ? 'Contain outbreak & first spray' : 'Khoanh vùng & phun dập dịch đợt 1',
      action: disInfo.treatment?.[0] || (isEn ? 'Stop nitrogen fertilizer, stabilize water level, and spray registered pesticide.' : 'Ngưng bón đạm, giữ mực nước ổn định và phun thuốc đặc trị theo danh mục Cục BVTV.'),
    },
    {
      phase: isEn ? 'Control Spread (Day 5–7)' : 'Kiểm soát lây lan (Ngày 5–7)',
      title: isEn ? 'Inspect lesions & rotate active ingredient' : 'Đánh giá vết bệnh & phun nhắc nếu cần',
      action: disInfo.treatment?.[1] || (isEn ? 'Check if lesion margins have dried; rotate to another mode of action if still spreading.' : 'Kiểm tra viền vết bệnh đã khô hay chưa; luân phiên hoạt chất khác nhóm nếu còn lan rộng.'),
    },
    {
      phase: isEn ? 'Recovery (Day 10–14)' : 'Theo dõi phục hồi (Ngày 10–14)',
      title: isEn ? 'Canopy recovery & relapse prevention' : 'Phục hồi tán lá & phòng ngừa tái phát',
      action: disInfo.prevention || (isEn ? 'Supplement Potassium & Silicon to strengthen leaves and respect PHI before harvest.' : 'Bổ sung Kali, Silic giúp cứng cây và tuân thủ thời gian cách ly PHI trước thu hoạch.'),
    },
  ];
};

const renderFormattedMarkdown = (text = '') => {
  return text.split('\n').map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={idx} style={{ height: 6 }} />;
    const parts = trimmed.split(/(\*\*.*?\*\*)/g);
    return (
      <div key={idx} style={{ marginBottom: 4, lineHeight: 1.6 }}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={pIdx} style={{ color: '#fff' }}>{part.slice(2, -2)}</strong>;
          }
          return <span key={pIdx}>{part}</span>;
        })}
      </div>
    );
  });
};

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export default function RecommendPage({
  activeDiseaseKey,
  diseases,
  handleAskAdvisorFromDiagnosis,
  lang,
  navigate,
  pesticides,
  scanResult,
  setActiveDiseaseKey,
  setPesticideFilterContext,
  setPesticideSearch,
  setPesticideSubTab,
  setPesticideTypeFilter,
  showToast,
}) {
  const isEn = lang === 'en';
  const [viewMode, setViewMode] = useState('library'); // 'library' | 'scorer'
  const [cropFilter, setCropFilter] = useState('ALL'); // 'ALL' | 'Rice' | 'Corn' | 'Tomato'
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [backendProfiles, setBackendProfiles] = useState({});
  const [showExtraDetails, setShowExtraDetails] = useState(false);
  const [showAllDiseases, setShowAllDiseases] = useState(false);
  const [confirmedScanKey, setConfirmedScanKey] = useState(null);
  const [checkedConfirmItems, setCheckedConfirmItems] = useState({});

  // Rule-Based Scoring states
  const [scorerCrop, setScorerCrop] = useState('ALL'); // 'ALL' | 'Rice' | 'Corn' | 'Tomato'
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);
  const [customSymptom, setCustomSymptom] = useState('');
  const [scoringLoading, setScoringLoading] = useState(false);
  const [scoreResult, setScoreResult] = useState(null);

  // AI Protocol Tool states
  const [aiToolLoading, setAiToolLoading] = useState(null);
  const [aiToolOutput, setAiToolOutput] = useState(null);

  useEffect(() => {
    let mounted = true;
    fetch(`${API_BASE_URL}/api/recommendations`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        const list = data.recommendations || data.profiles || [];
        const map = {};
        list.forEach((item) => {
          const key = item.raw_label || item.disease_code;
          if (key) map[key] = item;
        });
        setBackendProfiles(map);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const diseaseKeys = useMemo(() => Object.keys(diseases || {}), [diseases]);

  const filteredKeys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return diseaseKeys.filter((k) => {
      const entry = diseases[k] || {};
      if (cropFilter !== 'ALL' && getCropCode(k) !== cropFilter) return false;
      if (groupFilter !== 'ALL' && getPathogenGroup(k, entry) !== groupFilter) return false;
      if (!q) return true;
      const hay = `${k} ${entry.disease_name || ''} ${entry.pathogen || ''} ${entry.symptoms || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [diseaseKeys, diseases, cropFilter, groupFilter, searchQuery]);

  const selectedKey = (activeDiseaseKey && diseases[activeDiseaseKey])
    ? activeDiseaseKey
    : (filteredKeys[0] || diseaseKeys[0] || null);

  const disInfo = selectedKey ? diseases[selectedKey] : null;
  const enriched = selectedKey ? (backendProfiles[selectedKey] || {}) : {};
  const isHealthy = Boolean(selectedKey && selectedKey.endsWith('__Healthy'));
  const sevMeta = getSeverityMeta(disInfo?.severity);

  // Phát hiện ca chẩn đoán AI có độ tin cậy thấp (< 50%) khớp với bệnh đang xem -> bật hộp Xác nhận triệu chứng
  const scanConfNum = Number(scanResult?.confidence ?? 100);
  const scanMatchesCurrent = Boolean(
    scanResult &&
    selectedKey &&
    !isHealthy &&
    ((scanResult.raw_label && scanResult.raw_label === selectedKey) ||
      (scanResult.disease_name && disInfo?.disease_name && scanResult.disease_name.toLowerCase().includes(disInfo.disease_name.split('(')[0].trim().toLowerCase())))
  );
  const currentScanSig = scanResult ? `${scanResult.record_id || scanResult.timestamp || 'scan'}_${selectedKey}` : null;
  const needsLowConfConfirm = Boolean(
    scanMatchesCurrent &&
    scanConfNum > 0 &&
    scanConfNum < 50 &&
    confirmedScanKey !== currentScanSig
  );
  const confirmQuestions = CLINICAL_CONFIRM_QUESTIONS[selectedKey] || [
    { vi: 'Triệu chứng thực tế trên lá có khớp với mô tả bên dưới không?', en: 'Do actual leaf symptoms match the description below?' },
    { vi: 'Vết bệnh có xuất hiện rải rác trên nhiều khóm lúa trong cùng khu vực không?', en: 'Are symptoms appearing across multiple rice hills in the same area?' },
  ];

  const matchedPesticides = useMemo(() => {
    if (!selectedKey || !disInfo || isHealthy) return [];
    return matchPesticidesForDisease(selectedKey, disInfo, pesticides || []);
  }, [selectedKey, disInfo, isHealthy, pesticides]);

  const treatmentSteps = useMemo(() => {
    if (Array.isArray(enriched.protocols) && enriched.protocols.length > 0) return enriched.protocols;
    return disInfo?.treatment || [];
  }, [enriched.protocols, disInfo]);

  const immediateActions = useMemo(() => {
    if (Array.isArray(enriched.immediate_actions) && enriched.immediate_actions.length > 0) {
      return enriched.immediate_actions;
    }
    if (isHealthy) {
      return [
        isEn
          ? 'No pesticide required; continue routine field inspection every 3–5 days.'
          : 'Không cần phun thuốc BVTV; tiếp tục theo dõi định kỳ 3–5 ngày/lần.',
      ];
    }
    return [
      isEn
        ? 'Stop nitrogen (Urea) fertilization and stabilize paddy water level immediately.'
        : 'Ngưng bón phân đạm (Urê) và điều tiết mực nước ruộng ổn định.',
      disInfo?.treatment?.[0] || (isEn ? 'Contain outbreak and spray registered pesticide.' : 'Khoanh vùng và phun thuốc đặc trị theo danh mục Cục BVTV.'),
    ];
  }, [enriched.immediate_actions, disInfo, isHealthy, isEn]);

  const stagePlans = useMemo(() => {
    if (Array.isArray(enriched.stage_plans) && enriched.stage_plans.length > 0) {
      return enriched.stage_plans;
    }
    return buildFallbackStagePlans(disInfo || {}, isHealthy, isEn);
  }, [enriched.stage_plans, disInfo, isHealthy, isEn]);

  const toggleSymptom = (keyword) => {
    setSelectedSymptoms((prev) =>
      prev.includes(keyword) ? prev.filter((k) => k !== keyword) : [...prev, keyword]
    );
  };

  const handleRunRuleScoring = async () => {
    const allSymptoms = [...selectedSymptoms];
    if (customSymptom.trim()) {
      customSymptom.split(',').forEach((s) => {
        if (s.trim()) allSymptoms.push(s.trim());
      });
    }
    if (allSymptoms.length === 0) {
      showToast(isEn ? 'Please select at least 1 field symptom!' : 'Vui lòng chọn ít nhất 1 triệu chứng quan sát ngoài đồng!');
      return;
    }
    setScoringLoading(true);
    const cropPayloadName =
      scorerCrop === 'Rice' ? 'Lúa'
      : scorerCrop === 'Corn' ? 'Ngô'
      : scorerCrop === 'Tomato' ? 'Cà chua'
      : scorerCrop === 'Apple' ? 'Táo'
      : scorerCrop === 'Grape' ? 'Nho'
      : '';
    try {
      const res = await fetch(`${API_BASE_URL}/api/recommendations/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ crop_name: cropPayloadName, symptoms: allSymptoms }),
      });
      if (res.ok) {
        const data = await res.json();
        setScoreResult(data);
        showToast(
          isEn
            ? `Top match: ${data?.best_match?.disease_name} (${data?.match_score}%)`
            : `Phát hiện khớp nhất: ${data?.best_match?.disease_name} (${data?.match_score}%)`
        );
      } else {
        throw new Error('Score endpoint error');
      }
    } catch {
      const healthyKeys = ['lá xanh tươi', 'không đốm', 'không có đốm', 'khỏe mạnh', 'healthy'];
      const stopWords = new Set(['lá', 'lúa', 'ngô', 'cà', 'chua', 'vết', 'bệnh', 'có', 'không', 'của', 'trên', 'màu', 'dọc', 'hình', 'từ', 'bị', 'nhỏ', 'các', 'hay', 'và', 'như', 'gân']);
      const hasDiseaseSym = allSymptoms.some((s) => !healthyKeys.some((hk) => s.toLowerCase().includes(hk)));

      const scored = diseaseKeys
        .map((k) => {
          const entry = diseases[k] || {};
          if (k.endsWith('__Healthy') && hasDiseaseSym) {
            return {
              profile: { raw_label: k, disease_name: entry.disease_name || k, severity: entry.severity, symptoms: entry.symptoms },
              match_score: 0,
            };
          }
          const hay = `${entry.disease_name || ''} ${entry.symptoms || ''} ${entry.pathogen || ''}`.toLowerCase();
          let hits = 0;
          allSymptoms.forEach((sym) => {
            const symLower = sym.toLowerCase();
            const words = symLower.split(/\s+/).filter((w) => w.length >= 2 && !stopWords.has(w));
            if (hay.includes(symLower) || (words.length > 0 && words.every((w) => hay.includes(w)))) hits += 1;
          });
          const pct = Math.min(98, Math.round((hits / allSymptoms.length) * 90) + (hits > 0 ? 8 : 0));
          return {
            profile: { raw_label: k, disease_name: entry.disease_name || k, severity: entry.severity, symptoms: entry.symptoms },
            match_score: pct,
          };
        })
        .sort((a, b) => b.match_score - a.match_score);

      setScoreResult({
        best_match: scored[0]?.profile,
        match_score: scored[0]?.match_score || 0,
        ranked_candidates: scored.slice(0, 4),
      });
    } finally {
      setScoringLoading(false);
    }
  };

  const handleRunAiTool = async (toolType) => {
    if (!disInfo) return;
    setAiToolLoading(toolType);
    try {
      const res = await fetch(`${API_BASE_URL}/api/recommendations/ai-tool`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool_type: toolType,
          disease_name: disInfo.disease_name || selectedKey,
          crop_name: getCropNameVi(selectedKey || ''),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiToolOutput({
          tool_type: toolType,
          disease_name: disInfo.disease_name,
          content: data.content,
        });
      } else {
        throw new Error('AI tool error');
      }
    } catch {
      const fallbackMap = {
        priority_summary: `📋 **TÓM TẮT ƯU TIÊN 24H — ${disInfo.disease_name}**\n1. **Xử lý ngay**: ${immediateActions[0]}\n2. **Phác đồ ưu tiên**: ${treatmentSteps[0] || ''}`,
        safety_check: `🛡️ **KIỂM TRA AN TOÀN & PHI — ${disInfo.disease_name}**\n• Tuân thủ thời gian cách ly PHI 7–14 ngày trước thu hoạch.\n• Không phối trộn thuốc gốc đồng với phân bón lá giàu đạm; phun theo nguyên tắc 4 đúng.`,
        schedule_monitor: `📅 **LỊCH THEO DÕI — ${disInfo.disease_name}**\n• **Ngày 1–2**: Phun dập dịch đợt 1.\n• **Ngày 5–7**: Kiểm tra viền vết bệnh, phun nhắc luân phiên hoạt chất nếu cần.\n• **Ngày 10–14**: Đánh giá lá non phục hồi và bổ sung Kali.`,
      };
      setAiToolOutput({
        tool_type: toolType,
        disease_name: disInfo.disease_name,
        content: fallbackMap[toolType] || fallbackMap.priority_summary,
      });
    } finally {
      setAiToolLoading(null);
    }
  };

  const handleSelectDisease = (key, switchToLibrary = false) => {
    setActiveDiseaseKey(key);
    setAiToolOutput(null);
    if (switchToLibrary) {
      setViewMode('library');
    }
  };

  const handleAskAiCurrentProfile = () => {
    if (!disInfo) {
      navigate('chatbot');
      return;
    }
    if (typeof handleAskAdvisorFromDiagnosis === 'function') {
      handleAskAdvisorFromDiagnosis({
        crop_name: 'Lúa',
        disease_name_vi: disInfo.disease_name,
        disease_name: disInfo.disease_name,
        severity: disInfo.severity,
        pathogen: disInfo.pathogen,
        box_count: 1,
      });
    } else {
      navigate('chatbot');
    }
  };

  const handleOpenPesticides = () => {
    const currentKey = selectedKey || diseaseKeys[0];
    const matched = matchPesticidesForDisease(currentKey, disInfo, pesticides);
    setPesticideFilterContext({
      diseaseKey: currentKey,
      diseaseName: disInfo.disease_name,
      crop: 'Lúa',
      matchedIds: matched.map((m) => m.id || m.name),
    });
    setPesticideSubTab('catalog');
    setPesticideSearch('');
    setPesticideTypeFilter('ALL');
    navigate('pesticide');
    showToast(
      isEn
        ? `Displaying ${matched.length} suitable pesticides for ${disInfo.disease_name}`
        : `Đang hiển thị ${matched.length} thuốc đặc trị phù hợp cho ${disInfo.disease_name}`
    );
  };

  const handleCopyProtocol = () => {
    if (!disInfo) return;
    const regimenText = [
      `PHÁC ĐỒ ĐIỀU TRỊ: ${disInfo.disease_name}`,
      `Mức độ: ${disInfo.severity} | Tác nhân: ${disInfo.pathogen}`,
      `Triệu chứng: ${disInfo.symptoms}`,
      '--- CÁC BƯỚC XỬ LÝ ---',
      ...treatmentSteps.map((t, idx) => `${idx + 1}. ${t}`),
      `Phòng ngừa: ${disInfo.prevention}`,
    ].join('\n');
    navigator.clipboard?.writeText(regimenText).catch(() => {});
    showToast(isEn ? 'Protocol copied to clipboard!' : 'Đã sao chép phác đồ vào bộ nhớ tạm!');
  };

  const handlePrintCleanA4 = () => {
    if (!disInfo) return;
    const printWin = window.open('', '_blank', 'width=850,height=980');
    if (!printWin) {
      window.print();
      return;
    }
    const pestHtml = isHealthy
      ? '<p>Không cần sử dụng thuốc bảo vệ thực vật.</p>'
      : matchedPesticides.length > 0
        ? `<ul>${matchedPesticides.slice(0, 5).map((p) => `<li><strong>${escapeHtml(p.name)}</strong> (${escapeHtml(p.ingredient || p.active_ingredient || '')}) — PHI: ${escapeHtml(p.isolation || p.quarantine_period || '14 ngày')}</li>`).join('')}</ul>`
        : `<p>${escapeHtml(enriched.recommended_pesticide || 'Theo danh mục')}</p>`;

    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Phác đồ điều trị - ${escapeHtml(disInfo.disease_name)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111827; padding: 32px 38px; line-height: 1.55; max-width: 820px; margin: 0 auto; }
    .hdr { border-bottom: 2px solid #16a34a; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
    .brand { font-size: 13px; font-weight: 800; color: #15803d; letter-spacing: 0.6px; }
    h1 { font-size: 22px; margin: 4px 0 6px; color: #0f172a; }
    .meta { font-size: 12.5px; color: #475569; }
    .sec { margin-bottom: 16px; }
    .sec h2 { font-size: 14px; text-transform: uppercase; color: #15803d; border-left: 3px solid #16a34a; padding-left: 8px; margin: 0 0 8px; }
    ul, ol { margin: 4px 0 0; padding-left: 20px; font-size: 13.5px; }
    li { margin-bottom: 5px; }
    .stage { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 12px; margin-bottom: 8px; font-size: 13px; }
    .foot { margin-top: 24px; padding-top: 10px; border-top: 1px dashed #cbd5e1; font-size: 11.5px; color: #64748b; display: flex; justify-content: space-between; }
    @media print { body { padding: 14px; } }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <div class="brand">AGRITECH OS — PHIẾU PHÁC ĐỒ ĐIỀU TRỊ BỆNH LÁ LÚA</div>
      <h1>${escapeHtml(disInfo.disease_name)}</h1>
      <div class="meta">Mã lớp: <strong>${escapeHtml(selectedKey)}</strong> • Mức độ: <strong>${escapeHtml(disInfo.severity)}</strong> • Lây lan: <strong>${escapeHtml(disInfo.spread_speed)}</strong></div>
    </div>
    <div class="meta">${new Date().toLocaleDateString('vi-VN')}</div>
  </div>
  <div class="sec"><h2>1. Phân tích nhanh</h2>
    <p style="font-size:13.5px;margin:0 0 6px;"><strong>Triệu chứng:</strong> ${escapeHtml(disInfo.symptoms)}</p>
    <p style="font-size:13.5px;margin:0 0 6px;"><strong>Tác nhân & Nguyên nhân:</strong> ${escapeHtml(disInfo.pathogen)}. ${escapeHtml(enriched.cause || '')}</p>
    <p style="font-size:13.5px;margin:0;"><strong>Xử lý ngay (24h đầu):</strong></p>
    <ul>${immediateActions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
  </div>
  <div class="sec"><h2>2. Phác đồ điều trị từng bước</h2>
    <ol>${treatmentSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
  </div>
  <div class="sec"><h2>3. Phác đồ theo giai đoạn</h2>
    ${stagePlans.map((sp) => `<div class="stage"><strong>${escapeHtml(sp.phase || sp.stage)}</strong>${sp.title ? ` — ${escapeHtml(sp.title)}` : ''}<br/>${escapeHtml(sp.action)}</div>`).join('')}
  </div>
  <div class="sec"><h2>4. Thuốc BVTV chuẩn Cục BVTV & Phòng ngừa</h2>
    ${pestHtml}
    <p style="font-size:13.5px;margin-top:8px;"><strong>Phòng ngừa lâu dài:</strong> ${escapeHtml(disInfo.prevention)}</p>
  </div>
  <div class="foot">
    <span>Tuân thủ nguyên tắc 4 đúng & thời gian cách ly PHI trước thu hoạch.</span>
    <span>AgriTech OS — Crop Pathology Protocol</span>
  </div>
</body>
</html>`;
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => printWin.print(), 250);
  };

  const cropPills = [
    { id: 'ALL', label: isEn ? `All (${diseaseKeys.length})` : `Tất cả (${diseaseKeys.length})` },
    { id: 'Rice', label: isEn ? '🌾 Rice' : '🌾 Lúa' },
    { id: 'Corn', label: isEn ? '🌽 Corn' : '🌽 Ngô' },
    { id: 'Tomato', label: isEn ? '🍅 Tomato' : '🍅 Cà chua' },
    { id: 'Apple', label: isEn ? '🍎 Apple' : '🍎 Táo' },
    { id: 'Grape', label: isEn ? '🍇 Grape' : '🍇 Nho' },
  ];

  const filterPills = [
    { id: 'ALL', label: isEn ? 'All' : 'Tất cả' },
    { id: 'FUNGAL', label: isEn ? 'Fungal' : 'Nấm' },
    { id: 'BACTERIA', label: isEn ? 'Bacteria' : 'Vi khuẩn' },
    { id: 'VIRUS', label: 'Virus' },
    { id: 'PEST', label: isEn ? 'Pest/Mite' : 'Sâu/Nhện' },
    { id: 'HEALTHY', label: isEn ? 'Healthy' : 'Lá khỏe' },
  ];

  const visibleSymptomPresets = useMemo(
    () => SYMPTOM_PRESETS.filter((p) => scorerCrop === 'ALL' || p.crop === 'ALL' || p.crop === scorerCrop),
    [scorerCrop]
  );

  const aiToolLabelMap = {
    priority_summary: isEn ? 'AI 24h Priority Summary' : 'AI Tóm tắt ưu tiên 24h',
    safety_check: isEn ? 'AI Safety & PHI Check' : 'AI Kiểm tra an toàn & PHI',
    schedule_monitor: isEn ? 'AI Monitoring Schedule' : 'AI Lập lịch theo dõi',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 1. COMPACT 1-ROW HEADER + MODE SWITCH */}
      <div
        className="dark-card"
        style={{
          padding: '18px 22px',
          background: 'linear-gradient(135deg, rgba(16, 42, 32, 0.96) 0%, rgba(12, 26, 22, 0.98) 100%)',
          border: '1px solid rgba(31, 214, 117, 0.28)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <div className="tag-eyebrow" style={{ marginBottom: 4 }}>
              {isEn ? 'RECOMMENDATION & PROTOCOL CENTER' : 'TRUNG TÂM KHUYẾN NGHỊ & PHÁC ĐỒ'}
            </div>
            <h2 style={{ fontSize: 24, fontWeight: 800, margin: 0, color: '#fff' }}>
              {isEn ? 'Crop Leaf Disease Protocols' : 'Phác đồ Điều trị Bệnh Lá Cây Trồng'}
            </h2>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Segmented Mode Switch */}
            <div
              style={{
                display: 'inline-flex',
                padding: 4,
                borderRadius: 12,
                background: 'rgba(0,0,0,0.34)',
                border: '1px solid rgba(255,255,255,0.1)',
                gap: 4,
              }}
            >
              <button
                onClick={() => setViewMode('library')}
                style={{
                  padding: '7px 13px',
                  borderRadius: 9,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 12.5,
                  fontWeight: 700,
                  background: viewMode === 'library' ? 'rgba(31, 214, 117, 0.22)' : 'transparent',
                  color: viewMode === 'library' ? 'var(--neon)' : 'var(--text-muted)',
                  transition: 'all 0.15s ease',
                }}
              >
                📋 {isEn ? `Protocol Library (${diseaseKeys.length})` : `Thư viện Phác đồ (${diseaseKeys.length})`}
              </button>
              <button
                onClick={() => setViewMode('scorer')}
                style={{
                  padding: '7px 13px',
                  borderRadius: 9,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 12.5,
                  fontWeight: 700,
                  background: viewMode === 'scorer' ? 'rgba(31, 214, 117, 0.22)' : 'transparent',
                  color: viewMode === 'scorer' ? 'var(--neon)' : 'var(--text-muted)',
                  transition: 'all 0.15s ease',
                }}
              >
                ⚡ {isEn ? 'Symptom Scoring' : 'Chẩn đoán theo Triệu chứng'}
              </button>
            </div>

            <button className="btn-neon" onClick={() => navigate('scanner')}>
              📷 {isEn ? 'AI Image Scan' : 'Chẩn đoán ảnh bệnh'}
            </button>
          </div>
        </div>
      </div>

      {/* 2A. MODE: RULE-BASED SYMPTOM SCORING */}
      {viewMode === 'scorer' && (
        <div className="dark-card">
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--neon)', letterSpacing: 1 }}>
              {isEn ? 'RULE-BASED SYMPTOM SCORING' : 'CHẤM ĐIỂM TRIỆU CHỨNG NGOÀI ĐỒNG (RULE-BASED SCORING)'}
            </div>
            <h3 style={{ fontSize: 19, fontWeight: 800, margin: '4px 0 4px', color: '#fff' }}>
              {isEn ? 'Select observed crop leaf symptoms to match the right protocol' : 'Chọn các dấu hiệu quan sát trên lá cây trồng để hệ thống xếp hạng phác đồ khớp nhất'}
            </h3>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
            {cropPills.map((cp) => {
              const isAct = scorerCrop === cp.id;
              return (
                <button
                  key={cp.id}
                  onClick={() => setScorerCrop(cp.id)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: isAct ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255,255,255,0.04)',
                    color: isAct ? '#7dd3fc' : 'var(--text-muted)',
                    border: `1px solid ${isAct ? '#38bdf8' : 'rgba(255,255,255,0.1)'}`,
                  }}
                >
                  {cp.label}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {visibleSymptomPresets.map((preset) => {
              const picked = selectedSymptoms.includes(preset.keyword);
              return (
                <button
                  key={preset.id}
                  onClick={() => toggleSymptom(preset.keyword)}
                  style={{
                    padding: '8px 13px',
                    borderRadius: 999,
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: picked ? 'rgba(31, 214, 117, 0.22)' : 'rgba(255,255,255,0.04)',
                    color: picked ? '#ffffff' : 'var(--text-light)',
                    border: `1px solid ${picked ? 'var(--neon)' : 'rgba(255,255,255,0.1)'}`,
                    transition: 'all 0.15s ease',
                  }}
                >
                  {picked ? '✓ ' : '+ '}
                  {isEn ? preset.en : preset.vi}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              value={customSymptom}
              onChange={(e) => setCustomSymptom(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleRunRuleScoring(); }}
              placeholder={isEn ? 'Add extra symptoms (comma-separated)...' : 'Nhập thêm triệu chứng khác (cách nhau bởi dấu phẩy)...'}
              style={{
                flex: '1 1 280px',
                padding: '10px 14px',
                borderRadius: 10,
                background: 'rgba(0,0,0,0.3)',
                border: '1px solid var(--border-dark)',
                color: '#fff',
                fontSize: 13,
              }}
            />
            <button className="btn-neon" disabled={scoringLoading} onClick={handleRunRuleScoring}>
              {scoringLoading
                ? (isEn ? 'Scoring...' : 'Đang chấm điểm...')
                : (isEn ? '⚡ Score & Match Protocol' : '⚡ Chấm điểm & Gợi ý Phác đồ')}
            </button>
            {(selectedSymptoms.length > 0 || customSymptom || scoreResult) && (
              <button
                className="btn-dark"
                onClick={() => {
                  setSelectedSymptoms([]);
                  setCustomSymptom('');
                  setScoreResult(null);
                }}
              >
                {isEn ? 'Reset' : 'Xóa chọn'}
              </button>
            )}
          </div>

          {scoreResult && Array.isArray(scoreResult.ranked_candidates) && (() => {
            const matchedCandidates = scoreResult.ranked_candidates.filter((c) => c.match_score > 0);
            return (
              <div
                style={{
                  marginTop: 18,
                  padding: 16,
                  borderRadius: 14,
                  background: matchedCandidates.length > 0 ? 'rgba(31, 214, 117, 0.06)' : 'rgba(245, 158, 11, 0.08)',
                  border: `1px solid ${matchedCandidates.length > 0 ? 'rgba(31, 214, 117, 0.25)' : 'rgba(245, 158, 11, 0.35)'}`,
                }}
              >
                {matchedCandidates.length === 0 ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ fontSize: 13, color: '#fde68a', lineHeight: 1.5 }}>
                      ⚠️{' '}
                      {isEn
                        ? 'No rice leaf disease matched your custom symptoms. Please select one of the preset chips above or run AI Image Scan for accurate diagnosis.'
                        : 'Chưa tìm thấy bệnh lá cây trồng khớp với triệu chứng vừa nhập. Vui lòng chọn thêm thẻ triệu chứng gợi ý ở trên hoặc dùng Chẩn đoán ảnh AI.'}
                    </div>
                    <button type="button" className="btn-neon" style={{ fontSize: 12, padding: '7px 12px' }} onClick={() => navigate('scanner')}>
                      📷 {isEn ? 'AI Image Scan' : 'Quét ảnh AI ngay'}
                    </button>
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--neon)', marginBottom: 12 }}>
                      {isEn ? 'TOP MATCHING PROTOCOLS (CLICK TO OPEN FULL PROTOCOL):' : 'KẾT QUẢ XẾP HẠNG PHÁC ĐỒ PHÙ HỢP (BẤM ĐỂ MỞ PHÁC ĐỒ CHI TIẾT):'}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
                      {matchedCandidates.map((cand, idx) => {
                        const prof = cand.profile || {};
                        const isTop = idx === 0;
                        const key = prof.raw_label;
                        const matchedTags = Array.isArray(cand.matched_symptoms) ? cand.matched_symptoms : [];
                        return (
                          <button
                            key={key || idx}
                            onClick={() => key && diseases[key] && handleSelectDisease(key, true)}
                            style={{
                              textAlign: 'left',
                              padding: '12px 14px',
                              borderRadius: 12,
                              cursor: 'pointer',
                              background: isTop ? 'rgba(31, 214, 117, 0.16)' : 'rgba(255,255,255,0.03)',
                              border: `1px solid ${isTop ? 'var(--neon)' : 'rgba(255,255,255,0.09)'}`,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                              <span style={{ fontSize: 13.5, fontWeight: 700, color: '#fff' }}>
                                #{idx + 1} {prof.disease_name}
                              </span>
                              <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--neon)', flexShrink: 0 }}>
                                {cand.match_score}%
                              </span>
                            </div>
                            <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', marginBottom: 8 }}>
                              <div style={{ width: `${cand.match_score}%`, height: '100%', background: isTop ? 'var(--neon)' : '#38bdf8', borderRadius: 999 }} />
                            </div>
                            {matchedTags.length > 0 && (
                              <div style={{ fontSize: 11, color: '#cbd5e1', marginBottom: 6, lineHeight: 1.4 }}>
                                ✓ {isEn ? 'Matched:' : 'Khớp:'} <strong style={{ color: '#e2e8f0' }}>{matchedTags.join(', ')}</strong>
                              </div>
                            )}
                            <div style={{ fontSize: 11.5, color: '#a7f3d0', fontWeight: 600 }}>
                              {isEn ? 'Open treatment protocol →' : 'Mở phác đồ điều trị →'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* 2B. MODE: 2-COLUMN MASTER-DETAIL PROTOCOL WORKSPACE */}
      {viewMode === 'library' && (
        <div className="recommend-workspace-grid">
          {/* CỘT TRÁI CỐ ĐỊNH: Tìm kiếm + Lọc + Danh sách 9 bệnh */}
          <div className="dark-card recommend-sidebar" style={{ padding: 14 }}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isEn ? `Search ${diseaseKeys.length} crop leaf diseases...` : `Tìm trong ${diseaseKeys.length} bệnh lá cây trồng...`}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '9px 12px',
                borderRadius: 10,
                background: 'rgba(0,0,0,0.32)',
                border: '1px solid var(--border-dark)',
                color: '#fff',
                fontSize: 12.5,
                marginBottom: 10,
              }}
            />

            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 8 }}>
              {cropPills.map((cp) => {
                const isAct = cropFilter === cp.id;
                return (
                  <button
                    key={cp.id}
                    onClick={() => setCropFilter(cp.id)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: isAct ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255,255,255,0.04)',
                      color: isAct ? '#7dd3fc' : 'var(--text-muted)',
                      border: `1px solid ${isAct ? '#38bdf8' : 'rgba(255,255,255,0.08)'}`,
                    }}
                  >
                    {cp.label}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 12 }}>
              {filterPills.map((pill) => {
                const isAct = groupFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    onClick={() => setGroupFilter(pill.id)}
                    style={{
                      padding: '4px 9px',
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

            {filteredKeys.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 10px', fontSize: 12.5, color: 'var(--text-muted)' }}>
                {isEn ? 'No matching rice disease found.' : 'Không tìm thấy hồ sơ bệnh phù hợp.'}
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {(() => {
                    const INITIAL_VISIBLE = 7;
                    let visibleKeys = showAllDiseases ? filteredKeys : filteredKeys.slice(0, INITIAL_VISIBLE);
                    if (!showAllDiseases && selectedKey && filteredKeys.includes(selectedKey) && !visibleKeys.includes(selectedKey)) {
                      visibleKeys = [selectedKey, ...visibleKeys.slice(0, INITIAL_VISIBLE - 1)];
                    }
                    return visibleKeys;
                  })().map((k) => {
                    const item = diseases[k] || {};
                    const isSelected = selectedKey === k;
                    const itemSev = getSeverityMeta(item.severity);
                    return (
                      <button
                        key={k}
                        onClick={() => handleSelectDisease(k)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 12,
                          cursor: 'pointer',
                          background: isSelected ? 'rgba(31, 214, 117, 0.16)' : 'rgba(255,255,255,0.025)',
                          border: `1px solid ${isSelected ? 'var(--neon)' : 'rgba(255,255,255,0.07)'}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 12.5, fontWeight: 700, color: isSelected ? '#fff' : 'var(--text-light)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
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
                            flexShrink: 0,
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
                {filteredKeys.length > 7 && (
                  <button
                    type="button"
                    onClick={() => setShowAllDiseases((prev) => !prev)}
                    style={{
                      width: '100%',
                      marginTop: 10,
                      padding: '8px 12px',
                      borderRadius: 10,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: 'rgba(31, 214, 117, 0.1)',
                      color: 'var(--neon)',
                      border: '1px solid rgba(31, 214, 117, 0.3)',
                    }}
                  >
                    {showAllDiseases
                      ? (isEn ? 'Collapse list ▴' : 'Thu gọn danh sách ▴')
                      : (isEn
                          ? `Show more (${filteredKeys.length - 7} more) ▾`
                          : `Xem thêm (còn ${filteredKeys.length - 7} bệnh) ▾`)}
                  </button>
                )}
              </>
            )}
          </div>

          {/* CỘT PHẢI: Chi tiết Phác đồ + Công cụ AI luôn hiện ngay */}
          {disInfo && (
            <div className="dark-card" style={{ border: '1px solid rgba(31, 214, 117, 0.28)', padding: 22 }}>
              {/* Header của bệnh đang xem */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
                <div>
                  <h3 style={{ fontSize: 22, fontWeight: 800, color: '#fff', margin: '0 0 8px' }}>
                    {disInfo.disease_name}
                  </h3>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span className="pill-badge" style={{ background: sevMeta.bg, color: sevMeta.text, border: `1px solid ${sevMeta.border}` }}>
                      {isEn ? 'Severity:' : 'Mức độ:'} {disInfo.severity}
                    </span>
                    <span className="pill-badge">
                      {isEn ? 'Spread:' : 'Lây lan:'} {disInfo.spread_speed}
                    </span>
                    <span className="pill-badge" style={{ fontFamily: 'monospace', fontSize: 11 }}>
                      {selectedKey}
                    </span>
                  </div>
                </div>

                <button
                  className="btn-dark"
                  style={{ borderColor: 'rgba(31, 214, 117, 0.45)', color: '#a7f3d0', flexShrink: 0 }}
                  onClick={handleAskAiCurrentProfile}
                >
                  🤖 {isEn ? 'Ask AI About This Disease' : 'Hỏi AI về bệnh này'}
                </button>
              </div>

              {/* Hộp Xác nhận triệu chứng lâm sàng tự động bật khi độ tin cậy AI < 50% */}
              {needsLowConfConfirm && (
                <div
                  style={{
                    marginBottom: 16,
                    padding: 16,
                    borderRadius: 14,
                    background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.14) 0%, rgba(120, 53, 15, 0.22) 100%)',
                    border: '1px solid rgba(251, 191, 36, 0.5)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: '#fde68a' }}>
                      🩺 {isEn
                        ? `Low AI Confidence (${scanConfNum.toFixed(1)}% < 50%) — Confirm Field Symptoms Before Prescribing`
                        : `Xác nhận triệu chứng lâm sàng (Độ tin cậy AI ${scanConfNum.toFixed(1)}% < 50%)`}
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'rgba(245, 158, 11, 0.25)', color: '#fef3c7' }}>
                      Human-in-the-Loop
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: '#fef3c7', marginBottom: 10, lineHeight: 1.5 }}>
                    {isEn
                      ? 'Please verify these quick field signs before applying pesticides:'
                      : 'Hãy đối chiếu nhanh các dấu hiệu thực tế trên ruộng lúa trước khi chốt đơn thuốc BVTV:'}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 12 }}>
                    {confirmQuestions.map((q, qIdx) => {
                      const qKey = `${currentScanSig}_${qIdx}`;
                      const isChecked = Boolean(checkedConfirmItems[qKey]);
                      return (
                        <label
                          key={qKey}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 9,
                            padding: '8px 10px',
                            borderRadius: 10,
                            background: isChecked ? 'rgba(16, 185, 129, 0.18)' : 'rgba(0,0,0,0.22)',
                            border: `1px solid ${isChecked ? 'rgba(52, 211, 153, 0.5)' : 'rgba(255,255,255,0.1)'}`,
                            cursor: 'pointer',
                            fontSize: 12.8,
                            color: '#fff',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() =>
                              setCheckedConfirmItems((prev) => ({ ...prev, [qKey]: !prev[qKey] }))
                            }
                            style={{ marginTop: 3, accentColor: '#10b981', cursor: 'pointer' }}
                          />
                          <span>{isEn ? q.en : q.vi}</span>
                        </label>
                      );
                    })}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-neon"
                      style={{ fontSize: 12.5, padding: '8px 14px' }}
                      onClick={() => {
                        setConfirmedScanKey(currentScanSig);
                        setShowExtraDetails(true);
                        showToast(
                          isEn
                            ? 'Symptoms confirmed! Treatment protocol & rice pesticides unlocked.'
                            : 'Đã xác nhận triệu chứng! Mở khóa phác đồ và danh mục thuốc BVTV chuẩn Cục BVTV.'
                        );
                      }}
                    >
                      ✅ {isEn ? 'Confirm Symptoms & Unlock Pesticides' : 'Xác nhận đúng triệu chứng & Mở đơn thuốc'}
                    </button>
                    <button
                      type="button"
                      className="btn-dark"
                      style={{ fontSize: 12.5, padding: '8px 14px', borderColor: 'rgba(251, 191, 36, 0.45)', color: '#fde68a' }}
                      onClick={() => setViewMode('scorer')}
                    >
                      ⚡ {isEn ? 'Does Not Match — Open Symptom Scorer' : 'Không khớp — Chấm điểm lại triệu chứng'}
                    </button>
                  </div>
                </div>
              )}

              {/* Hàng 1 (2 cột): Phân tích nhanh | Phác đồ điều trị theo bước */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, marginBottom: 14 }}>
                <div style={{ background: 'rgba(0,0,0,0.24)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--neon)', marginBottom: 10 }}>
                    🔍 {isEn ? 'Quick Clinical Analysis' : 'Phân tích nhanh'}
                  </div>

                  <div style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#93c5fd', textTransform: 'uppercase', marginBottom: 3 }}>
                      {isEn ? 'Symptoms' : 'Triệu chứng nhận biết'}
                    </div>
                    <div style={{ fontSize: 12.8, color: 'var(--text-light)', lineHeight: 1.55 }}>
                      {disInfo.symptoms}
                    </div>
                  </div>

                  <div style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#fcd34d', textTransform: 'uppercase', marginBottom: 3 }}>
                      {isEn ? 'Pathogen & Cause' : 'Tác nhân & Nguyên nhân'}
                    </div>
                    <div style={{ fontSize: 12.8, color: 'var(--text-light)', lineHeight: 1.55 }}>
                      <strong>{disInfo.pathogen}.</strong> {enriched.cause || ''}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#fca5a5', textTransform: 'uppercase', marginBottom: 5 }}>
                      {isEn ? 'Immediate Actions (First 24h)' : 'Xử lý ngay (Trong 24h đầu)'}
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.8, color: 'var(--text-light)', lineHeight: 1.55 }}>
                      {immediateActions.map((act, idx) => (
                        <li key={idx} style={{ marginBottom: 4 }}>{act}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div style={{ background: 'rgba(0,0,0,0.24)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--neon)', marginBottom: 10 }}>
                    📋 {isEn ? 'Step-by-Step Treatment Protocol' : 'Phác đồ điều trị theo bước'}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {treatmentSteps.map((stepText, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          gap: 10,
                          alignItems: 'flex-start',
                          padding: '9px 11px',
                          borderRadius: 11,
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid rgba(255,255,255,0.06)',
                        }}
                      >
                        <div
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            background: 'rgba(31, 214, 117, 0.2)',
                            border: '1px solid var(--neon)',
                            color: 'var(--neon)',
                            fontWeight: 800,
                            fontSize: 12,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {idx + 1}
                        </div>
                        <div style={{ fontSize: 12.8, color: 'var(--text-light)', lineHeight: 1.5 }}>
                          {stepText}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: 10, fontSize: 12.3, color: 'var(--text-muted)', lineHeight: 1.5, borderTop: '1px dashed rgba(255,255,255,0.1)', paddingTop: 9 }}>
                    <strong style={{ color: '#a7f3d0' }}>{isEn ? 'Prevention:' : 'Phòng ngừa lâu dài:'}</strong> {disInfo.prevention}
                  </div>
                </div>
              </div>

              {/* Hàng 2 (Thu gọn bằng nút mũi tên): Phác đồ theo giai đoạn | Thuốc BVTV */}
              <div style={{ marginBottom: 16 }}>
                <button
                  type="button"
                  onClick={() => setShowExtraDetails((prev) => !prev)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '11px 16px',
                    borderRadius: 12,
                    cursor: 'pointer',
                    background: showExtraDetails ? 'rgba(31, 214, 117, 0.12)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${showExtraDetails ? 'rgba(31, 214, 117, 0.4)' : 'rgba(255,255,255,0.1)'}`,
                    color: '#fff',
                    fontSize: 13,
                    fontWeight: 700,
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span>
                    🗓️ {isEn ? 'Staged Action Plan' : 'Phác đồ theo giai đoạn'} &nbsp;·&nbsp; 🧪{' '}
                    {isEn
                      ? `Crop Pesticides${!isHealthy && matchedPesticides.length ? ` (${matchedPesticides.length})` : ''}`
                      : `Thuốc BVTV chuẩn Cục BVTV${!isHealthy && matchedPesticides.length ? ` (${matchedPesticides.length})` : ''}`}
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      color: 'var(--neon)',
                      fontWeight: 800,
                    }}
                  >
                    <span>{showExtraDetails ? (isEn ? 'Hide' : 'Thu gọn') : (isEn ? 'Expand' : 'Xem chi tiết')}</span>
                    <span
                      style={{
                        display: 'inline-block',
                        transform: showExtraDetails ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                        fontSize: 11,
                      }}
                    >
                      ▼
                    </span>
                  </span>
                </button>

                {showExtraDetails && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, marginTop: 12 }}>
                    <div style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#38bdf8', marginBottom: 10 }}>
                        🗓️ {isEn ? 'Staged Action Plan' : 'Phác đồ theo giai đoạn'}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {stagePlans.map((sp, idx) => (
                          <div
                            key={idx}
                            style={{
                              padding: '9px 11px',
                              borderRadius: 10,
                              background: 'rgba(0,0,0,0.22)',
                              borderLeft: `3px solid ${idx === 0 ? '#ef4444' : idx === 1 ? '#f59e0b' : '#10b981'}`,
                            }}
                          >
                            <div style={{ fontSize: 10.5, fontWeight: 800, color: idx === 0 ? '#fca5a5' : idx === 1 ? '#fcd34d' : '#6ee7b7', textTransform: 'uppercase' }}>
                              {sp.phase || sp.stage}
                            </div>
                            {sp.title && <div style={{ fontSize: 12.8, fontWeight: 700, color: '#fff', margin: '2px 0' }}>{sp.title}</div>}
                            <div style={{ fontSize: 12.3, color: 'var(--text-light)', lineHeight: 1.48 }}>{sp.action}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#a7f3d0', marginBottom: 10 }}>
                          🧪 {isEn ? 'Crop Pesticides & Usage' : 'Thuốc BVTV chuẩn Cục BVTV'}
                        </div>

                        {isHealthy ? (
                          <div style={{ padding: 12, borderRadius: 10, background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.28)', fontSize: 12.8, color: '#a7f3d0' }}>
                            {isEn
                              ? 'Healthy crop leaf — no chemical pesticide needed.'
                              : 'Lá cây trồng khỏe mạnh — không cần sử dụng thuốc BVTV.'}
                          </div>
                        ) : matchedPesticides.length > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 10 }}>
                            {matchedPesticides.slice(0, 4).map((p, idx) => (
                              <div
                                key={p.id || idx}
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: 10,
                                  background: 'rgba(0,0,0,0.24)',
                                  border: '1px solid rgba(255,255,255,0.07)',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                  <strong style={{ fontSize: 12.8, color: '#fff' }}>{p.name}</strong>
                                  <span style={{ fontSize: 10.5, color: '#fde047', fontWeight: 700 }}>
                                    PHI: {p.isolation || p.quarantine_period || (isEn ? '14 days' : '14 ngày')}
                                  </span>
                                </div>
                                <div style={{ fontSize: 11.3, color: 'var(--text-muted)', marginTop: 2 }}>
                                  {p.ingredient || p.active_ingredient}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div style={{ fontSize: 12.8, color: 'var(--text-light)', marginBottom: 10 }}>
                            {isEn ? 'Recommended:' : 'Khuyến cáo chính:'}{' '}
                            <strong style={{ color: 'var(--neon)' }}>{enriched.recommended_pesticide || 'Danh mục BVTV'}</strong>
                          </div>
                        )}
                      </div>

                      {!isHealthy && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                          <button
                            className="btn-dark"
                            style={{ background: '#047857', color: '#fff', borderColor: '#10b981', flex: '1 1 130px', fontSize: 12.5 }}
                            onClick={handleOpenPesticides}
                          >
                            🧪 {isEn ? `Library (${matchedPesticides.length})` : `Thư viện (${matchedPesticides.length})`}
                          </button>
                          <button
                            className="btn-neon"
                            style={{ flex: '1 1 130px', fontSize: 12.5 }}
                            onClick={() => navigate('store')}
                          >
                            🛒 {isEn ? 'Buy in Store' : 'Mua ở Cửa hàng'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Hàng 3: Thanh Công cụ Phác đồ AI */}
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--neon)', letterSpacing: 0.8, marginBottom: 9 }}>
                  ✦ {isEn ? 'AI PROTOCOL TOOLS' : 'CÔNG CỤ PHÁC ĐỒ AI'}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    className="btn-neon"
                    disabled={aiToolLoading !== null}
                    onClick={() => handleRunAiTool('priority_summary')}
                  >
                    {aiToolLoading === 'priority_summary'
                      ? (isEn ? '⏳ Analyzing...' : '⏳ Đang phân tích...')
                      : (isEn ? '✦ Priority Summary' : '✦ AI Tóm tắt ưu tiên')}
                  </button>
                  <button
                    className="btn-dark"
                    style={{ borderColor: 'rgba(56, 189, 248, 0.45)', color: '#bae6fd' }}
                    disabled={aiToolLoading !== null}
                    onClick={() => handleRunAiTool('safety_check')}
                  >
                    {aiToolLoading === 'safety_check'
                      ? (isEn ? '⏳ Checking...' : '⏳ Đang kiểm tra...')
                      : (isEn ? '🛡️ Safety & PHI' : '🛡️ AI Kiểm tra an toàn')}
                  </button>
                  <button
                    className="btn-dark"
                    style={{ borderColor: 'rgba(250, 204, 21, 0.45)', color: '#fef08a' }}
                    disabled={aiToolLoading !== null}
                    onClick={() => handleRunAiTool('schedule_monitor')}
                  >
                    {aiToolLoading === 'schedule_monitor'
                      ? (isEn ? '⏳ Planning...' : '⏳ Đang lập lịch...')
                      : (isEn ? '📅 Follow-up Schedule' : '📅 AI Lập lịch theo dõi')}
                  </button>
                  <button className="btn-dark" onClick={handleCopyProtocol}>
                    📋 {isEn ? 'Copy' : 'Sao chép'}
                  </button>
                  <button className="btn-dark" onClick={handlePrintCleanA4}>
                    🖨️ {isEn ? 'Print A4' : 'In phiếu A4'}
                  </button>
                </div>

                {aiToolOutput && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: 15,
                      borderRadius: 12,
                      background: 'rgba(15, 36, 28, 0.92)',
                      border: '1px solid rgba(31, 214, 117, 0.4)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                      <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--neon)' }}>
                        🤖 {aiToolLabelMap[aiToolOutput.tool_type] || (isEn ? 'AI Protocol Tool' : 'Công cụ Phác đồ AI')} — {aiToolOutput.disease_name}
                      </div>
                      <button
                        onClick={() => setAiToolOutput(null)}
                        style={{
                          background: 'rgba(255,255,255,0.08)',
                          border: 'none',
                          color: '#fff',
                          borderRadius: 8,
                          padding: '3px 9px',
                          cursor: 'pointer',
                          fontSize: 12,
                        }}
                      >
                        ✕
                      </button>
                    </div>
                    <div style={{ fontSize: 13.2, color: 'var(--text-light)' }}>
                      {renderFormattedMarkdown(aiToolOutput.content)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
