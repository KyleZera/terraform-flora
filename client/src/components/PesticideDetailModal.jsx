import React, { useEffect } from 'react';
import { resolvePesticideImage, handleProductImageError } from '../constants/productImages';

/**
 * Modal hiển thị thông tin giới thiệu chi tiết về loại thuốc BVTV
 * Bao gồm thành phần hoạt chất, công dụng, liều lượng, cây trồng, thời gian cách ly và khuyến cáo an toàn
 */
export default function PesticideDetailModal({
  isOpen,
  onClose,
  pesticide,
  lang = 'vi',
  onAskAI,
  onOpenDosing
}) {
  // Lắng nghe phím ESC để đóng modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !pesticide) return null;

  const isEn = lang === 'en';
  const imgUrl = resolvePesticideImage(pesticide.name, pesticide.image_url);

  // Xác định màu sắc theo phân loại thuốc
  const typeStr = (pesticide.type || '').toUpperCase();
  let typeColor = '#059669';
  let typeBg = '#ecfdf5';
  let typeLabel = isEn ? 'FUNGICIDE' : 'THUỐC TRỪ NẤM';

  if (typeStr.includes('SÂU') || typeStr.includes('RẦY') || typeStr.includes('INSECT')) {
    typeColor = '#dc2626';
    typeBg = '#fef2f2';
    typeLabel = isEn ? 'INSECTICIDE' : 'THUỐC TRỪ SÂU & RẦY';
  } else if (typeStr.includes('CỎ') || typeStr.includes('HERB')) {
    typeColor = '#d97706';
    typeBg = '#fffbeb';
    typeLabel = isEn ? 'HERBICIDE' : 'THUỐC TRỪ CỎ';
  } else if (typeStr.includes('KHUẨN') || typeStr.includes('BACTER')) {
    typeColor = '#7c3aed';
    typeBg = '#f5f3ff';
    typeLabel = isEn ? 'BACTERICIDE' : 'THUỐC TRỪ VI KHUẨN';
  } else if (pesticide.type) {
    typeLabel = pesticide.type;
  }

  // Nhà sản xuất mặc định nếu chưa có (theo danh mục Cục BVTV)
  const manufacturer = pesticide.manufacturer || (
    pesticide.name.includes('Amistar') || pesticide.name.includes('Tilt') || pesticide.name.includes('Anvil') || pesticide.name.includes('Filia') || pesticide.name.includes('Bion') || pesticide.name.includes('Nevo')
      ? 'Syngenta Vietnam Ltd'
      : (pesticide.name.includes('Beam')
        ? 'Dow AgroSciences B.V'
        : (pesticide.name.includes('Antracol') || pesticide.name.includes('Vectra')
          ? 'Bayer Vietnam Ltd'
          : (pesticide.name.includes('Starner') || pesticide.name.includes('Sasumi') || pesticide.name.includes('Validacin')
            ? 'Sumitomo Chemical Co., Ltd'
            : (isEn ? 'Authorized Agrochemical Provider' : 'Đơn vị đăng ký chính thức (Danh mục)'))))
  );

  // Liều lượng chuẩn
  const dosageText = pesticide.dosage || (
    isEn
      ? '15 - 20ml (or 15 - 20g) per 25L tank (Spray 400 - 500 L/ha water volume)'
      : '15 - 20ml (hoặc 15 - 20g) cho bình 25L nước (Phun 400 - 500 lít nước/ha)'
  );

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 1100 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-box wide"
        style={{
          background: '#ffffff',
          color: 'var(--text-dark)',
          borderRadius: 20,
          border: '1px solid rgba(0,0,0,0.1)',
          boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
          maxWidth: 780,
          width: '95%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden'
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '20px 24px 16px',
            borderBottom: '1px solid rgba(0,0,0,0.08)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 16,
            background: 'linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1, minWidth: 0 }}>
            {imgUrl && (
              <div
                style={{
                  width: 82,
                  height: 82,
                  borderRadius: 14,
                  background: '#ffffff',
                  border: '1px solid #d1fae5',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 6,
                  flexShrink: 0,
                  boxShadow: '0 4px 12px rgba(6, 78, 59, 0.08)',
                }}
              >
                <img
                  src={imgUrl}
                  alt={pesticide.name}
                  onError={(e) => handleProductImageError(e, pesticide.name)}
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
                />
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 800,
                    padding: '3px 9px',
                    borderRadius: 6,
                    background: typeBg,
                    color: typeColor,
                    border: `1px solid ${typeColor}30`,
                    letterSpacing: '0.04em'
                  }}
                >
                  {typeLabel}
                </span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 6,
                    background: '#f1f5f9',
                    color: '#475569'
                  }}
                >
                  🛡️ {isEn ? 'Official Registered' : 'Danh Mục Cục BVTV'}
                </span>
              </div>

              <h2 style={{ fontSize: 24, fontWeight: 900, color: '#064e3b', margin: '0 0 4px', letterSpacing: '-0.02em' }}>
                {pesticide.name}
              </h2>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#059669', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span>🧪 {pesticide.ingredient || pesticide.active_ingredient || (isEn ? 'Specialized Active Ingredients' : 'Hoạt chất đặc hiệu')}</span>
                <span>•</span>
                <span style={{ color: '#64748b', fontWeight: 500 }}>🏭 {manufacturer}</span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="btn-dark"
            style={{
              padding: '6px 12px',
              fontSize: 13,
              borderRadius: 8,
              background: '#f1f5f9',
              color: '#334155',
              border: '1px solid #cbd5e1'
            }}
            title={isEn ? "Close" : "Đóng"}
          >
            ✕
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Giới thiệu & Cơ chế tác động */}
          <div
            style={{
              padding: '14px 18px',
              borderRadius: 14,
              background: 'rgba(16, 185, 129, 0.05)',
              border: '1px solid rgba(16, 185, 129, 0.2)'
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 800, color: '#065f46', textTransform: 'uppercase', marginBottom: 6, letterSpacing: '0.04em' }}>
              💡 {isEn ? 'General Introduction & Mechanism of Action' : 'Giới Thiệu Chung & Cơ Chế Tác Động'}
            </div>
            <p style={{ fontSize: 13.5, lineHeight: 1.65, color: '#1e293b', margin: 0 }}>
              {pesticide.desc || pesticide.description || (
                isEn
                  ? 'Highly potent formulated pesticide with systemic, deep-penetrating action designed to protect crop foliage and control pathogens effectively.'
                  : 'Chế phẩm thuốc bảo vệ thực vật thế hệ mới có tính nội hấp, lưu dẫn và thấm sâu nhanh. Thuốc bảo vệ hữu hiệu các mô cây trồng, ức chế triệt để nguồn mầm bệnh và sâu hại ngay từ giai đoạn khởi phát.'
              )}
            </p>
          </div>

          {/* 4 Khối thông số kỹ thuật cốt lõi */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
            {/* Cây trồng đăng ký */}
            <div style={{ padding: '12px 16px', borderRadius: 12, border: '1px solid #e2e8f0', background: '#fafafa' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>
                🌾 {isEn ? 'Registered Crops' : 'Cây Trồng Đăng Ký'}
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>
                {pesticide.crops || (isEn ? 'Rice, Vegetables, Fruit Trees' : 'Lúa, Rau màu, Cây ăn trái')}
              </div>
            </div>

            {/* Dịch hại đặc trị */}
            <div style={{ padding: '12px 16px', borderRadius: 12, border: '1px solid #e2e8f0', background: '#fafafa' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>
                🎯 {isEn ? 'Target Pests / Pathogens' : 'Đối Tượng Phòng Trừ / Đặc Trị'}
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#b91c1c' }}>
                {pesticide.target || (isEn ? 'Fungal & Bacterial Pathogens' : 'Nấm bệnh hại tán lá và sâu rầy')}
              </div>
            </div>

            {/* Liều lượng pha */}
            <div style={{ padding: '12px 16px', borderRadius: 12, border: '1px solid #fed7aa', background: '#fffbeb' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#c2410c', textTransform: 'uppercase', marginBottom: 4 }}>
                🧴 {isEn ? 'Standard Tank Dilution' : 'Liều Lượng Pha Bình Khuyến Cáo'}
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#9a3412', lineHeight: 1.5 }}>
                {dosageText}
              </div>
            </div>

            {/* Thời gian cách ly (PHI) */}
            <div style={{ padding: '12px 16px', borderRadius: 12, border: '1px solid #bbf7d0', background: '#f0fdf4' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#15803d', textTransform: 'uppercase', marginBottom: 4 }}>
                ⏱️ {isEn ? 'Pre-Harvest Interval (PHI)' : 'Thời Gian Cách Ly An Toàn (PHI)'}
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: '#166534' }}>
                {pesticide.isolation || (isEn ? '7 - 14 Days' : '7 - 14 ngày trước khi thu hoạch')}
              </div>
            </div>
          </div>

          {/* Quy trình canh tác & Nguyên tắc 4 Đúng */}
          <div style={{ padding: '14px 18px', borderRadius: 14, border: '1px solid #e2e8f0', background: '#ffffff' }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#047857', textTransform: 'uppercase', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>📋</span>
              <span>{isEn ? 'Application Guidelines & Safe Use Principles (4 Rights)' : 'Hướng Dẫn Kỹ Thuật Phun Xịt & Nguyên Tắc 4 Đúng'}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5, color: '#334155', lineHeight: 1.55 }}>
              <div>
                <strong>1. {isEn ? 'Right Timing:' : 'Đúng lúc:'}</strong> {isEn
                  ? 'Apply at the onset of initial disease lesions or when young pest instars emerge. Spray early morning or late afternoon, avoid midday sun or before rain.'
                  : 'Phun khi vết bệnh chớm phát sinh hoặc sâu non mới nở tuổi 1-2. Phun lúc sáng sớm (khi lá khô sương) hoặc chiều mát; tránh phun lúc nắng gắt.'}
              </div>
              <div>
                <strong>2. {isEn ? 'Right Method:' : 'Đúng cách:'}</strong> {isEn
                  ? 'Ensure thorough coverage of both upper and lower leaf surfaces. Maintain correct nozzle distance to create uniform fine mist droplets.'
                  : 'Phun ướt đều 2 mặt lá và thân cành. Chỉnh béc phun sương mịn để thuốc trải đều bề mặt biểu bì lá cây.'}
              </div>
              <div>
                <strong>3. {isEn ? 'Fungicide Rotation:' : 'Luân phiên hoạt chất:'}</strong> {isEn
                  ? 'Alternate formulations with different modes of action (FRAC/IRAC groups) every 2 consecutive applications to avoid developing pesticide resistance.'
                  : 'Luân phiên với các nhóm hoạt chất có cơ chế tác động khác nhau, tránh phun liên tục cùng một hoạt chất quá 2 lần/vụ để ngăn ngừa nấm và sâu kháng thuốc.'}
              </div>
              <div>
                <strong>4. {isEn ? 'Tank Mix Compatibility:' : 'Khả năng phối trộn:'}</strong> {isEn
                  ? 'Compatible with most standard insecticides, fungicides and foliar fertilizers. Do not mix with strongly alkaline products (Bordeaux mixture/lime) unless verified.'
                  : 'Có thể pha chung với hầu hết các loại thuốc trừ sâu, trừ bệnh thông thường và phân bón lá (không phối trộn với thuốc có tính kiềm cao như thuốc gốc đồng nếu chưa thử tính tương hợp).'}
              </div>
            </div>
          </div>

          {/* Khuyến cáo an toàn lao động & bảo vệ môi trường */}
          <div style={{ padding: '12px 16px', borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12, color: '#64748b' }}>
            <div style={{ fontWeight: 700, color: '#475569', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>⚠️</span>
              <span>{isEn ? 'Occupational Safety & Environmental Protection' : 'An Toàn Lao Động & Bảo Vệ Môi Trường'}</span>
            </div>
            <div>
              {isEn
                ? 'Wear protective gear (gloves, mask, goggles) during preparation and application. Do not wash sprayers or dump residue near waterways, aquaculture ponds, or domestic water sources.'
                : 'Trang bị bảo hộ lao động (khẩu trang, găng tay, kính chắn) khi pha chế và phun xịt. Tuyệt đối không súc rửa bình bơm hay xả nước thải thuốc xuống nguồn nước sinh hoạt và ao nuôi thủy sản.'}
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid rgba(0,0,0,0.08)',
            background: '#f8fafc',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onAskAI && (
              <button
                className="btn-dark"
                style={{
                  fontSize: 12,
                  padding: '8px 14px',
                  background: '#047857',
                  color: '#ffffff',
                  borderColor: '#10b981',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
                onClick={() => {
                  onClose();
                  onAskAI(
                    isEn
                      ? `I would like detailed agronomic advice regarding ${pesticide.name} (Active: ${pesticide.ingredient || pesticide.active_ingredient || ''}): optimal dosage, application interval, tank-mix compatibility, and pre-harvest safety.`
                      : `Tôi muốn tìm hiểu kỹ hơn về thuốc ${pesticide.name} (Hoạt chất: ${pesticide.ingredient || pesticide.active_ingredient || ''}): liều lượng pha chuẩn, thời điểm phun tốt nhất và cách phối trộn an toàn cho cây trồng.`,
                    `Thuốc BVTV: ${pesticide.name} - Hoạt chất: ${pesticide.ingredient || ''} - Cây trồng: ${pesticide.crops || ''}`
                  );
                }}
              >
                <span>✨</span> {isEn ? 'Consult AI Advisor About This' : 'Hỏi Cố Vấn AI Về Thuốc Này'}
              </button>
            )}

            {onOpenDosing && (
              <button
                className="btn-dark"
                style={{
                  fontSize: 12,
                  padding: '8px 14px',
                  background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                  color: '#ffffff',
                  borderColor: '#92400e',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontWeight: 700
                }}
                onClick={() => {
                  onClose();
                  onOpenDosing({
                    crop_name: (pesticide.crops || '').split(',')[0] || (isEn ? 'Crop' : 'Cây trồng'),
                    disease_name: (pesticide.target || '').split(',')[0] || (isEn ? 'Disease' : 'Bệnh hại'),
                    recommended_pesticide: pesticide.name,
                    pesticide_obj: pesticide
                  });
                }}
              >
                <span>🧮</span> {isEn ? 'Calculate Tank Dosing' : 'Tính Liều Pha Bình'}
              </button>
            )}
          </div>

          <button
            className="btn-neon"
            style={{ fontSize: 12, padding: '8px 20px' }}
            onClick={onClose}
          >
            {isEn ? 'Close Details' : 'Đóng Chi Tiết'}
          </button>
        </div>
      </div>
    </div>
  );
}
