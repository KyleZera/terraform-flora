import React, { useEffect, useRef, useState } from 'react';

// Công thức tính khoảng cách Haversine giữa 2 tọa độ GPS (km)
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export default function DigitalPestMap({
  zones = [],
  selectedRegion = 'Toàn quốc',
  focusedZone = null,
  onSelectZone,
  onLookupPesticide,
  lang = 'vi',
  onAskAI = null
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersGroupRef = useRef(null);
  const markerMapRef = useRef(new Map());
  const userMarkerRef = useRef(null);
  const userAccuracyCircleRef = useRef(null);
  const onSelectZoneRef = useRef(onSelectZone);
  useEffect(() => {
    onSelectZoneRef.current = onSelectZone;
  }, [onSelectZone]);

  const [selectedZone, setSelectedZone] = useState(null);
  const [prevFocusedZone, setPrevFocusedZone] = useState(focusedZone);
  if (focusedZone !== prevFocusedZone) {
    setPrevFocusedZone(focusedZone);
    if (focusedZone) {
      setSelectedZone(focusedZone);
    }
  }
  const activeZone = selectedZone || (
    zones && zones.length > 0
      ? (zones.find(z => (z.severity || '').toLowerCase().includes('cảnh báo')) || zones[0])
      : null
  );

  const [weatherData, setWeatherData] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [leafletReady, setLeafletReady] = useState(false);
  const [protocolModalOpen, setProtocolModalOpen] = useState(false);
  const [copiedProtocol, setCopiedProtocol] = useState(false);

  // Trạng thái định vị GPS
  const [isLocating, setIsLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState(null);

  // Khi có một ổ dịch vừa được báo cáo từ Chẩn đoán AI (focusedZone), tự động bay tới điểm đó
  useEffect(() => {
    if (!focusedZone) return;
    if (mapInstanceRef.current && focusedZone.lat && focusedZone.lng) {
      mapInstanceRef.current.flyTo([focusedZone.lat, focusedZone.lng], 10, { duration: 1.2 });
      const key = focusedZone.id || `${focusedZone.province}-${focusedZone.lat}-${focusedZone.lng}`;
      const targetMarker = markerMapRef.current.get(key) || markerMapRef.current.get(focusedZone.province);
      if (targetMarker && targetMarker.openPopup) {
        setTimeout(() => targetMarker.openPopup(), 400);
      }
    }
  }, [focusedZone]);

  // Check if Leaflet is loaded
  useEffect(() => {
    const checkL = () => {
      if (typeof window !== 'undefined' && window.L) {
        setLeafletReady(true);
      }
    };
    checkL();
    const interval = setInterval(checkL, 500);
    return () => clearInterval(interval);
  }, []);

  // 1. Khởi tạo bản đồ Leaflet CHỈ 1 LẦN DUY NHẤT khi mount (Tránh hủy/tải lại tile khi lọc vùng)
  useEffect(() => {
    if (!leafletReady || !mapContainerRef.current || mapInstanceRef.current) return;

    try {
      const L = window.L;
      const map = L.map(mapContainerRef.current, {
        center: [15.8, 107.5],
        zoom: 6,
        minZoom: 4,
        maxZoom: 18,
        zoomControl: true,
        scrollWheelZoom: true,
        doubleClickZoom: true,
        touchZoom: true
      });
      mapInstanceRef.current = map;

      // High Quality, 100% Free Open Layers (NO API Key required)
      const osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      });

      const satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
      });

      const esriStreetLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC, NRCAN, METI, TomTom'
      });

      osmLayer.addTo(map);

      const baseMaps = {
        "🗺️ Bản Đồ Địa Lý (OpenStreetMap)": osmLayer,
        "🛰️ Vệ Tinh Nông Nghiệp (Esri Satellite)": satelliteLayer,
        "🌱 Bản Đồ Địa Hình (Esri Street)": esriStreetLayer
      };
      L.control.layers(baseMaps, null, { position: 'topright' }).addTo(map);

      markersGroupRef.current = L.featureGroup().addTo(map);
    } catch (err) {
      console.warn("Leaflet map init warning:", err);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markersGroupRef.current = null;
      }
    };
  }, [leafletReady]);

  // 2. Chỉ cập nhật lớp Markers (clearLayers & vẽ lại) khi danh sách zones hoặc vùng lọc thay đổi
  useEffect(() => {
    if (!leafletReady || !mapInstanceRef.current || !markersGroupRef.current) return;

    try {
      const L = window.L;
      const map = mapInstanceRef.current;
      const markersGroup = markersGroupRef.current;

      markersGroup.clearLayers();
      markerMapRef.current.clear();

      const displayZones = zones.filter(z => {
        if (!selectedRegion || selectedRegion === 'Toàn quốc') return true;
        return (z.region || '').toLowerCase().includes(selectedRegion.toLowerCase()) ||
               (z.province || '').toLowerCase().includes(selectedRegion.toLowerCase());
      });

      displayZones.forEach(zone => {
        if (!zone.lat || !zone.lng) return;

        const sevLower = (zone.severity || '').toLowerCase();
        const isAiReported = (zone.status || '').toLowerCase().includes('ai scanner');
        let color = '#10b981'; // green low
        let pulseClass = 'low';
        let radius = Math.max((zone.affected_area_ha || 100) * 80, 18000);

        if (sevLower.includes('cảnh báo')) {
          color = '#ef4444'; // red
          pulseClass = 'alert';
          radius = Math.max((zone.affected_area_ha || 200) * 120, 32000);
        } else if (sevLower.includes('cao')) {
          color = '#f97316'; // orange
          pulseClass = 'high';
          radius = Math.max((zone.affected_area_ha || 150) * 100, 25000);
        } else if (sevLower.includes('trung bình')) {
          color = '#eab308'; // yellow
          pulseClass = 'medium';
          radius = Math.max((zone.affected_area_ha || 100) * 80, 20000);
        }

        // 1. Draw Disease Outbreak Spread Radius Circle
        const circle = L.circle([zone.lat, zone.lng], {
          radius: radius,
          color: color,
          fillColor: color,
          fillOpacity: 0.22,
          weight: 1.5
        }).addTo(markersGroup);

        // 2. Custom Pulsing HTML Pin
        const pulseIcon = L.divIcon({
          className: 'custom-leaflet-marker',
          html: `<div class="pest-marker-pulse pulse-${pulseClass}" style="background-color: ${color};"><span class="pest-marker-core"></span></div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        });

        const marker = L.marker([zone.lat, zone.lng], { icon: pulseIcon }).addTo(markersGroup);
        const key = zone.id || `${zone.province}-${zone.lat}-${zone.lng}`;
        markerMapRef.current.set(key, marker);
        if (zone.province) {
          markerMapRef.current.set(zone.province, marker);
        }

        const aiBadgeHtml = isAiReported
          ? `<div style="margin-bottom: 5px; display: inline-block; background: #dbeafe; color: #1e40af; border: 1px solid #93c5fd; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 4px;">🤖 ${zone.status}</div>`
          : '';

        // Popup Content
        const popupContent = `
          <div style="font-family: Inter, sans-serif; min-width: 220px; padding: 2px;">
            <div style="font-size: 10px; font-weight: 700; color: #556b5f; text-transform: uppercase;">${zone.region || 'Việt Nam'}</div>
            <div style="font-size: 16px; font-weight: 800; color: #10241a; margin-bottom: 4px;">📍 ${zone.province}</div>
            ${aiBadgeHtml}
            <div style="margin-bottom: 3px; font-size: 12px; color: #333;"><strong>🌾 Cây trồng:</strong> ${zone.crop}</div>
            <div style="margin-bottom: 3px; font-size: 12px; color: #b91c1c;"><strong>🐛 Dịch hại:</strong> ${zone.disease}</div>
            <div style="margin-bottom: 6px; font-size: 12px; color: #333;"><strong>📐 Diện tích nhiễm:</strong> ${zone.affected_area_ha} ha</div>
            <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; padding: 5px 8px; font-size: 11px; color: #047857; font-weight: 700;">
              🧪 Thuốc: ${zone.recommended_pesticide || 'Đang cập nhật'}
            </div>
          </div>
        `;

        marker.bindPopup(popupContent);
        circle.bindPopup(popupContent);

        const handleClick = () => {
          setSelectedZone(zone);
          if (onSelectZoneRef.current) onSelectZoneRef.current(zone);
          map.flyTo([zone.lat, zone.lng], 9, { duration: 1.0 });
        };

        marker.on('click', handleClick);
        circle.on('click', handleClick);
      });

      // Điều chỉnh khung nhìn mượt mà mà không cần tạo lại bản đồ
      if (focusedZone && focusedZone.lat && focusedZone.lng) {
        map.flyTo([focusedZone.lat, focusedZone.lng], 10, { duration: 1.2 });
      } else if (displayZones.length > 0 && selectedRegion !== 'Toàn quốc') {
        map.fitBounds(markersGroup.getBounds(), { padding: [50, 50], maxZoom: 10 });
      } else if (selectedRegion === 'Toàn quốc' && !userMarkerRef.current) {
        map.flyTo([15.8, 107.5], 6, { duration: 0.8 });
      }
    } catch (err) {
      console.warn("Leaflet marker update warning:", err);
    }
  }, [leafletReady, zones, selectedRegion, focusedZone]);

  // Fetch Open-Meteo real-time Agro Weather whenever activeZone changes
  useEffect(() => {
    if (!activeZone || !activeZone.lat || !activeZone.lng) return;

    let isMounted = true;

    const fetchAgroWeather = async () => {
      await Promise.resolve();
      if (!isMounted) return;
      setWeatherLoading(true);
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${activeZone.lat}&longitude=${activeZone.lng}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=5&timezone=Asia%2FBangkok`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            const current = data.current || {};
            const temp = current.temperature_2m ?? 28;
            const humidity = current.relative_humidity_2m ?? 80;
            const rain = current.precipitation ?? 0;
            const wind = current.wind_speed_10m ?? 8;

            // Biological Outbreak Risk Calculation (Nông học & Mô hình dịch tễ)
            let riskPercent = 35;
            let riskLabel = lang === 'en' ? 'Low Risk' : 'Nguy cơ thấp';
            let riskBadgeClass = 'low';
            let aiAdvice = '';

            // Humidity > 80% strongly favors fungal sporulation
            if (humidity >= 85) riskPercent += 30;
            else if (humidity >= 75) riskPercent += 20;

            // Temp 22-29C is ideal incubation window for Pyricularia / Phytophthora
            if (temp >= 22 && temp <= 29) riskPercent += 25;
            else if (temp > 29 && temp <= 34) riskPercent += 15;

            // Rain spreads conidia spores through splash droplets
            if (rain > 1.0) riskPercent += 20;
            else if (rain > 0.1) riskPercent += 10;

            // Wind spreads airborne spores & hopper migration
            if (wind > 10) riskPercent += 10;

            riskPercent = Math.min(riskPercent, 98);

            // Fungal & Bacterial Epidemic Biological Indices (Mô hình dịch tễ học nông nghiệp)
            const isFungalDanger = humidity >= 80 && temp >= 19 && temp <= 27;
            const isBacterialDanger = humidity >= 80 && temp > 27 && rain > 0.2;
            const isInsectMigration = temp >= 28 && humidity < 75 && wind >= 10;

            const zoneCropTxt = `${activeZone.crop || ''} ${activeZone.disease || ''}`.toLowerCase();
            const isTomatoZone = zoneCropTxt.includes('cà chua') || zoneCropTxt.includes('tomato');
            const isCornZone = !isTomatoZone && (zoneCropTxt.includes('ngô') || zoneCropTxt.includes('bắp') || zoneCropTxt.includes('corn'));

            const favorablePathogens = [];
            if (isFungalDanger) {
              if (isTomatoZone) {
                favorablePathogens.push(lang === 'en' ? 'Tomato Late Blight (Phytophthora infestans)' : 'Bệnh Mốc sương cà chua (Phytophthora)');
                favorablePathogens.push(lang === 'en' ? 'Tomato Early Blight (Alternaria)' : 'Bệnh Đốm vòng cà chua (Alternaria)');
                favorablePathogens.push(lang === 'en' ? 'Tomato Leaf Mold (Passalora fulva)' : 'Bệnh Mốc lá cà chua (Passalora)');
              } else if (isCornZone) {
                favorablePathogens.push(lang === 'en' ? 'Corn Common Rust (Puccinia sorghi)' : 'Bệnh Gỉ sắt ngô (Puccinia sorghi)');
                favorablePathogens.push(lang === 'en' ? 'Northern Corn Leaf Blight (Exserohilum)' : 'Bệnh Cháy lá lớn ngô (Exserohilum)');
                favorablePathogens.push(lang === 'en' ? 'Corn Gray Leaf Spot (Cercospora)' : 'Bệnh Đốm lá xám ngô (Cercospora)');
              } else {
                favorablePathogens.push(lang === 'en' ? 'Rice Leaf & Neck Blast (Pyricularia)' : 'Bệnh Đạo ôn lá & cổ bông (Pyricularia)');
                favorablePathogens.push(lang === 'en' ? 'Rice Brown Spot (Bipolaris)' : 'Đốm nâu hại lúa (Bipolaris)');
                favorablePathogens.push(lang === 'en' ? 'Rice Leaf Scald (Microdochium)' : 'Cháy lá lúa (Microdochium)');
              }
            }
            if (isBacterialDanger) {
              if (isTomatoZone) {
                favorablePathogens.push(lang === 'en' ? 'Tomato Bacterial Spot (Xanthomonas)' : 'Đốm vi khuẩn cà chua (Xanthomonas)');
              } else if (isCornZone) {
                favorablePathogens.push(lang === 'en' ? 'Corn Stalk Rot / Bacterial Blight' : 'Thối thân & Cháy lá vi khuẩn ngô');
              } else {
                favorablePathogens.push(lang === 'en' ? 'Bacterial Leaf Blight' : 'Bạc lá vi khuẩn (Xanthomonas)');
              }
            }
            if (isInsectMigration) {
              if (isTomatoZone) {
                favorablePathogens.push(lang === 'en' ? 'Whiteflies (TYLCV Vector) & Spider Mites' : 'Bọ phấn trắng (truyền xoăn vàng) & Nhện đỏ');
              } else if (isCornZone) {
                favorablePathogens.push(lang === 'en' ? 'Fall Armyworm & Aphids' : 'Sâu keo mùa thu & Rệp cờ ngô');
              } else {
                favorablePathogens.push(lang === 'en' ? 'Brown Planthopper & Thrips' : 'Rầy nâu & Bọ trĩ di trú');
              }
            }

            // Spray Golden Window (Khung giờ vàng phun thuốc BVTV)
            let sprayRecommendation = '';
            if (rain > 1.0) {
              sprayRecommendation = lang === 'en'
                ? '🌧️ Rain detected (>1mm). Postpone spraying to prevent chemical wash-off.'
                : '🌧️ Đang có mưa (>1mm). Tạm hoãn phun thuốc để tránh bị nước mưa rửa trôi hoạt chất.';
            } else if (wind > 15) {
              sprayRecommendation = lang === 'en'
                ? '💨 High wind (>15km/h). Delay spraying to avoid chemical drift.'
                : '💨 Gió giật mạnh (>15km/h). Nên chờ gió lặng để thuốc không bị bay tản xa.';
            } else {
              sprayRecommendation = lang === 'en'
                ? '☀️ Ideal Spray Window: Early morning (06:00 - 09:00) or cool late afternoon (16:00 - 18:00).'
                : '☀️ Khung giờ vàng phun thuốc: Sáng sớm (06:00 - 09:00) hoặc chiều mát (16:00 - 18:00).';
            }

            if (riskPercent >= 80) {
              riskLabel = lang === 'en' ? 'Critical Outbreak Risk' : 'Rủi ro bùng phát dịch rất cao (Báo động đỏ)';
              riskBadgeClass = 'alert';
              aiAdvice = lang === 'en'
                ? `Current humidity (${humidity}%) and temperature (${temp}°C) create optimal conditions for rapid pathogen sporulation. Recommended immediate preventive spraying with ${activeZone.recommended_pesticide || 'fungicide'}.`
                : `Độ ẩm không khí (${humidity}%) và nền nhiệt (${temp}°C) đang ở ngưỡng lý tưởng cho bào tử nấm lây lan mạnh qua giọt bắn. Khuyến cáo khẩn cấp: Phun thuốc đặc trị (${activeZone.recommended_pesticide || 'thuốc BVTV'}) trước 9h sáng hoặc sau 16h chiều.`;
            } else if (riskPercent >= 60) {
              riskLabel = lang === 'en' ? 'Moderate to High Risk' : 'Nguy cơ lây lan trung bình - cao';
              riskBadgeClass = 'high';
              aiAdvice = lang === 'en'
                ? `Weather conditions moderately favor pest incubation. Inspect field foliage regularly and monitor pest thresholds.`
                : `Thời tiết đang ủng hộ sâu bệnh phát triển. Cần thường xuyên thăm đồng, kiểm tra mặt dưới lá và sẵn sàng phác đồ xử lý khi vượt ngưỡng phòng trừ.`;
            } else {
              riskLabel = lang === 'en' ? 'Safe / Controlled' : 'Thời tiết an toàn, nguy cơ thấp';
              riskBadgeClass = 'low';
              aiAdvice = lang === 'en'
                ? `Current agro-meteorological parameters do not indicate imminent pest outbreak. Maintain standard cultivation routine.`
                : `Điều kiện khí hậu hiện tại không thuận lợi cho dịch bệnh bùng phát. Duy trì chế độ bón phân cân đối và kiểm tra định kỳ.`;
            }

            const dailyRaw = data.daily || {};
            const dailyTimes = Array.isArray(dailyRaw.time) ? dailyRaw.time : [];
            const dailyForecast = dailyTimes.slice(0, 5).map((dateStr, idx) => {
              const tMax = Math.round(Number(dailyRaw.temperature_2m_max?.[idx] ?? temp));
              const tMin = Math.round(Number(dailyRaw.temperature_2m_min?.[idx] ?? temp - 4));
              const rainSum = Number(Number(dailyRaw.precipitation_sum?.[idx] ?? 0).toFixed(1));
              const avgT = (tMax + tMin) / 2;
              const isHighRiskDay = avgT >= 22 && avgT <= 29 && rainSum >= 2;
              const isDrySprayDay = rainSum < 1.0;
              const parts = String(dateStr).split('-');
              const shortDate = idx === 0
                ? (lang === 'en' ? 'Today' : 'Hôm nay')
                : (parts.length === 3 ? `${parts[2]}/${parts[1]}` : dateStr);
              return {
                dateStr,
                shortDate,
                tMin,
                tMax,
                rainSum,
                isHighRiskDay,
                isDrySprayDay,
              };
            });

            setWeatherData({
              temp,
              humidity,
              rain,
              wind,
              riskPercent,
              riskLabel,
              riskBadgeClass,
              aiAdvice,
              isFungalDanger,
              isBacterialDanger,
              isInsectMigration,
              favorablePathogens,
              sprayRecommendation,
              dailyForecast,
              time: current.time ? new Date(current.time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : 'Vừa xong'
            });
          }
        }
      } catch (err) {
        console.warn("Could not fetch Open-Meteo weather:", err);
      } finally {
        if (isMounted) setWeatherLoading(false);
      }
    };

    fetchAgroWeather();

    return () => {
      isMounted = false;
    };
  }, [activeZone, lang]);

  // ── Xử lý Định vị GPS Ruộng/Vườn của Người dùng ──
  const handleLocateUser = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setLocationNotice(lang === 'en' ? 'Geolocation is not supported by your browser.' : 'Trình duyệt không hỗ trợ định vị GPS.');
      return;
    }

    setIsLocating(true);
    setLocationNotice(lang === 'en' ? '📡 Connecting to GPS satellites & locating your field...' : '📡 Đang kết nối GPS vệ tinh xác định vị trí ruộng/vườn của bạn...');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const { latitude, longitude, accuracy } = pos.coords;

        if (mapInstanceRef.current && window.L) {
          const L = window.L;
          const map = mapInstanceRef.current;

          if (userMarkerRef.current) {
            map.removeLayer(userMarkerRef.current);
          }
          if (userAccuracyCircleRef.current) {
            map.removeLayer(userAccuracyCircleRef.current);
          }

          const userIcon = L.divIcon({
            className: 'custom-leaflet-user-marker',
            html: `
              <div style="position: relative; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center;">
                <span style="position: absolute; width: 100%; height: 100%; border-radius: 50%; background: rgba(37, 99, 235, 0.45); box-shadow: 0 0 14px #2563eb;"></span>
                <span style="position: relative; width: 14px; height: 14px; background: #ffffff; border: 3px solid #1d4ed8; border-radius: 50%; box-shadow: 0 2px 6px rgba(0,0,0,0.3);"></span>
              </div>
            `,
            iconSize: [30, 30],
            iconAnchor: [15, 15]
          });

          userMarkerRef.current = L.marker([latitude, longitude], { icon: userIcon }).addTo(map);
          userMarkerRef.current.bindPopup(`
            <div style="font-family: Inter, sans-serif; padding: 4px; min-width: 180px;">
              <strong style="color: #1d4ed8; font-size: 13px;">📍 Vị Trí Của Bạn (GPS)</strong>
              <div style="font-size: 11px; color: #444; margin-top: 3px;">Tọa độ: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}</div>
              <div style="font-size: 10.5px; color: #666;">Độ chính xác: ±${Math.round(accuracy)}m</div>
            </div>
          `).openPopup();

          userAccuracyCircleRef.current = L.circle([latitude, longitude], {
            radius: Math.max(accuracy, 250),
            color: '#1d4ed8',
            fillColor: '#60a5fa',
            fillOpacity: 0.16,
            weight: 1.5
          }).addTo(map);

          map.flyTo([latitude, longitude], 10, { duration: 1.4 });

          // Tìm trạm dịch tễ gần nhất
          if (zones && zones.length > 0) {
            let closest = null;
            let minDist = Infinity;

            zones.forEach(z => {
              if (z.lat && z.lng) {
                const dist = calculateDistanceKm(latitude, longitude, z.lat, z.lng);
                if (dist < minDist) {
                  minDist = dist;
                  closest = { ...z, distanceKm: dist };
                }
              }
            });

            if (closest) {
              setLocationNotice(
                lang === 'en'
                  ? `📍 Located! Nearest station: ${closest.province} (${closest.distanceKm} km away) — Monitoring: ${closest.disease}`
                  : `📍 Đã định vị thành công! Trạm dịch tễ gần nhất: ${closest.province} (cách ${closest.distanceKm} km) — Đang cảnh báo: ${closest.disease}`
              );
              setSelectedZone(closest);
              if (onSelectZone) onSelectZone(closest);
            }
          }
        }
      },
      (err) => {
        setIsLocating(false);
        console.warn("GPS error:", err);
        setLocationNotice(
          lang === 'en'
            ? 'Could not retrieve GPS position. Please allow location permissions in your browser.'
            : 'Không thể truy cập tọa độ GPS. Vui lòng cho phép quyền vị trí trên trình duyệt.'
        );
      },
      { enableHighAccuracy: true, timeout: 9000 }
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Map Statistics Summary */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, background: '#fff', padding: '14px 18px', borderRadius: 14, border: '1px solid var(--border-light)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(16,185,129,0.12)', color: '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
            🛰️
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-dark-muted)', textTransform: 'uppercase' }}>
              {lang === 'en' ? 'HYBRID GIS MONITORING' : 'BẢN ĐỒ GIÁM SÁT DỊCH TỄ SỐ & THỜI TIẾT AI'}
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-dark)' }}>
              {selectedRegion === 'Toàn quốc' ? (lang === 'en' ? 'Vietnam 7 Key Agro-Regions' : 'Toàn Quốc (7 Vùng Nông Nghiệp Trọng Điểm)') : selectedRegion}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="btn-neon"
            style={{
              padding: '7px 14px',
              fontSize: 12,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              borderRadius: 8,
              boxShadow: '0 2px 8px rgba(16, 185, 129, 0.2)'
            }}
            onClick={handleLocateUser}
            disabled={isLocating}
            title={lang === 'en' ? 'Locate your current farm via GPS' : 'Định vị GPS vị trí ruộng/vườn của bạn'}
          >
            <span>{isLocating ? '⏳' : '📍'}</span>
            <span>{isLocating ? (lang === 'en' ? 'Locating...' : 'Đang định vị...') : (lang === 'en' ? 'My Location (GPS)' : 'Vị trí của tôi (GPS)')}</span>
          </button>

          <div style={{ background: '#fbfbf7', padding: '6px 12px', borderRadius: 8, border: '1px solid var(--border-light)', fontSize: 12 }}>
            <span style={{ color: 'var(--text-dark-muted)' }}>{lang === 'en' ? 'Total Stations:' : 'Trạm quan trắc:'} </span>
            <strong style={{ color: '#10241a' }}>{zones.length}</strong>
          </div>
          <div style={{ background: '#fee2e2', padding: '6px 12px', borderRadius: 8, border: '1px solid #fca5a5', fontSize: 12, color: '#b91c1c' }}>
            <span>🔴 {lang === 'en' ? 'Alert Outbreaks:' : 'Báo động đỏ:'} </span>
            <strong>{zones.filter(z => (z.severity || '').toLowerCase().includes('cảnh báo')).length}</strong>
          </div>
          <div style={{ background: '#ffedd5', padding: '6px 12px', borderRadius: 8, border: '1px solid #fdba74', fontSize: 12, color: '#c2410c' }}>
            <span>🟠 {lang === 'en' ? 'High Risk:' : 'Nguy cơ cao:'} </span>
            <strong>{zones.filter(z => (z.severity || '').toLowerCase().includes('cao')).length}</strong>
          </div>
        </div>
      </div>

      {/* GPS Location Notification Banner */}
      {locationNotice && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
          border: '1px solid #93c5fd',
          borderRadius: 10,
          padding: '10px 14px',
          fontSize: 12.5,
          color: '#1e40af',
          fontWeight: 600,
          boxShadow: '0 2px 8px rgba(59, 130, 246, 0.1)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>📡</span>
            <span>{locationNotice}</span>
          </div>
          <button
            onClick={() => setLocationNotice(null)}
            style={{ background: 'transparent', border: 'none', color: '#1e40af', cursor: 'pointer', fontSize: 14, fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Grid: Leaflet Map (Left) + Real-time AI Weather Outbreak Widget (Right) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1.2fr', gap: 18, alignItems: 'start' }}>
        {/* Leaflet Map Card */}
        <div className="leaflet-map-wrapper">
          <div id="leaflet-pest-map" ref={mapContainerRef}></div>

          {/* Quick Map Legend Overlay */}
          <div style={{ position: 'absolute', bottom: 14, left: 14, zIndex: 500, background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(8px)', padding: '8px 12px', borderRadius: 10, border: '1px solid rgba(0,0,0,0.1)', fontSize: 11, display: 'flex', gap: 10, alignItems: 'center', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
            <span style={{ fontWeight: 700, color: '#333' }}>Mức độ:</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#b91c1c', fontWeight: 600 }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#ef4444' }}></span> Cảnh báo
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#c2410c', fontWeight: 600 }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#f97316' }}></span> Mức cao
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#854d0e', fontWeight: 600 }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#eab308' }}></span> Trung bình
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#15803d', fontWeight: 600 }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#10b981' }}></span> Thấp
            </span>
          </div>
        </div>

        {/* Real-time AI Weather & Pest Risk Panel (Powered by Open-Meteo) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {activeZone ? (
            <div className="cream-card" style={{ padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div>
                  <span className="pill-badge" style={{ background: '#f0f0eb', color: '#10241a', fontWeight: 700, marginBottom: 4 }}>
                    {activeZone.region}
                  </span>
                  <h3 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-dark)' }}>
                    📍 {activeZone.province}
                  </h3>
                </div>
                <span className={`severity-pill ${(activeZone.severity || '').toLowerCase().includes('cảnh báo') ? 'alert' : ((activeZone.severity || '').toLowerCase().includes('cao') ? 'high' : 'medium')}`}>
                  {activeZone.severity}
                </span>
              </div>

              {/* Station Field Details */}
              <div style={{ background: '#fbfbf7', padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border-light)', marginBottom: 14, fontSize: 13, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div><strong>🌾 {lang === 'en' ? 'Current Crop:' : 'Cây trồng hiện tại:'}</strong> {activeZone.crop}</div>
                <div><strong>🐛 {lang === 'en' ? 'Disease Identified:' : 'Dịch bệnh ghi nhận:'}</strong> <span style={{ color: '#b91c1c', fontWeight: 700 }}>{activeZone.disease}</span></div>
                <div><strong>📐 {lang === 'en' ? 'Affected Area:' : 'Diện tích nhiễm bệnh:'}</strong> {activeZone.affected_area_ha} ha</div>
                <div><strong>🧪 {lang === 'en' ? 'Prescribed Treatment:' : 'Thuốc BVTV khuyến cáo:'}</strong> <span style={{ color: '#047857', fontWeight: 700 }}>{activeZone.recommended_pesticide || 'Đang cập nhật'}</span></div>
                <div><strong>⏱️ {lang === 'en' ? 'Control Status:' : 'Trạng thái kiểm soát:'}</strong> {activeZone.status || 'Đang theo dõi'}</div>
              </div>

              {/* Open-Meteo Real-Time Weather Section */}
              <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 14, marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#047857', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>🌦️ THỜI TIẾT THỜI GIAN THỰC (OPEN-METEO)</span>
                  </div>
                  {weatherLoading && <span style={{ fontSize: 11, color: '#059669' }}>Đang tải...</span>}
                </div>

                {weatherData ? (
                  <>
                    <div className="weather-metric-grid" style={{ marginBottom: 14 }}>
                      <div className="weather-metric-box">
                        <span className="lbl">🌡️ Nhiệt độ</span>
                        <div className="val">{weatherData.temp}°C</div>
                      </div>
                      <div className="weather-metric-box">
                        <span className="lbl">💧 Độ ẩm</span>
                        <div className="val">{weatherData.humidity}%</div>
                      </div>
                      <div className="weather-metric-box">
                        <span className="lbl">🌧️ Lượng mưa</span>
                        <div className="val">{weatherData.rain} <span style={{ fontSize: 12, fontWeight: 500 }}>mm</span></div>
                      </div>
                      <div className="weather-metric-box">
                        <span className="lbl">🍃 Gió</span>
                        <div className="val">{weatherData.wind} <span style={{ fontSize: 12, fontWeight: 500 }}>km/h</span></div>
                      </div>
                    </div>

                    {/* 5-Day Temperature & Rainfall Forecast */}
                    {weatherData.dailyForecast && weatherData.dailyForecast.length > 0 && (
                      <div style={{ background: '#fbfbf7', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-light)', marginBottom: 12 }}>
                        <div style={{ fontSize: 11, fontWeight: 800, color: '#047857', textTransform: 'uppercase', marginBottom: 8 }}>
                          📅 {lang === 'en' ? '5-Day Temp & Spray Window Forecast' : 'Dự Báo Nhiệt Độ & Khung Phun 5 Ngày Tới'}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
                          {weatherData.dailyForecast.map((day, idx) => (
                            <div
                              key={day.dateStr || idx}
                              style={{
                                background: day.isHighRiskDay ? '#fef2f2' : (day.isDrySprayDay ? '#ecfdf5' : '#fffbeb'),
                                border: `1px solid ${day.isHighRiskDay ? '#fecaca' : (day.isDrySprayDay ? '#a7f3d0' : '#fde68a')}`,
                                borderRadius: 8,
                                padding: '6px 4px',
                                textAlign: 'center'
                              }}
                            >
                              <div style={{ fontSize: 10.5, fontWeight: 800, color: '#1f2937' }}>{day.shortDate}</div>
                              <div style={{ fontSize: 11.5, fontWeight: 800, color: '#065f46', margin: '2px 0' }}>
                                {day.tMin}°–{day.tMax}°
                              </div>
                              <div style={{ fontSize: 10, color: '#4b5563' }}>
                                {day.rainSum > 0 ? `🌧️ ${day.rainSum}mm` : '☀️ 0mm'}
                              </div>
                              <div style={{ fontSize: 9.5, fontWeight: 700, marginTop: 2, color: day.isHighRiskDay ? '#b91c1c' : (day.isDrySprayDay ? '#047857' : '#b45309') }}>
                                {day.isHighRiskDay
                                  ? (lang === 'en' ? '⚠️ Risk' : '⚠️ Dịch')
                                  : (day.isDrySprayDay ? (lang === 'en' ? '✓ Spray' : '✓ Phun') : (lang === 'en' ? 'Rain' : 'Mưa nhẹ'))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* AI Disease Outbreak Risk Score Bar */}
                    <div style={{ background: '#fbfbf7', padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border-light)', marginBottom: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-dark)' }}>
                          🤖 AI Đánh Giá Rủi Ro Bùng Phát:
                        </span>
                        <strong style={{ color: weatherData.riskPercent >= 75 ? '#b91c1c' : (weatherData.riskPercent >= 50 ? '#c2410c' : '#15803d'), fontSize: 14 }}>
                          {weatherData.riskPercent}%
                        </strong>
                      </div>

                      {/* Progress Bar */}
                      <div style={{ width: '100%', height: 8, background: '#e5e7eb', borderRadius: 999, overflow: 'hidden', marginBottom: 8 }}>
                        <div style={{
                          width: `${weatherData.riskPercent}%`,
                          height: '100%',
                          background: weatherData.riskPercent >= 75 ? 'linear-gradient(90deg, #f97316, #ef4444)' : (weatherData.riskPercent >= 50 ? 'linear-gradient(90deg, #eab308, #f97316)' : '#10b981'),
                          borderRadius: 999,
                          transition: 'width 0.8s ease'
                        }}></div>
                      </div>

                      <div style={{ fontSize: 12, color: '#4b5563', lineHeight: 1.5, marginBottom: 8 }}>
                        {weatherData.aiAdvice}
                      </div>

                      {/* 🚨 Fungal Epidemic Early Warning Biological Alert */}
                      {weatherData.isFungalDanger && (
                        <div style={{
                          background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.12) 0%, rgba(185, 28, 28, 0.2) 100%)',
                          border: '1px solid rgba(239, 68, 68, 0.45)',
                          borderRadius: 8,
                          padding: '10px 12px',
                          marginTop: 8,
                          marginBottom: 8
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#dc2626', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', marginBottom: 4 }}>
                            <span>🚨</span>
                            <span>{lang === 'en' ? 'FUNGAL EPIDEMIC EARLY WARNING' : 'CẢNH BÁO SỚM NGUY CƠ BỆNH NẤM BÙNG PHÁT'}</span>
                          </div>
                          <div style={{ fontSize: 11.5, color: '#991b1b', lineHeight: 1.4, marginBottom: 6 }}>
                            {lang === 'en'
                              ? `Continuous humidity (${weatherData.humidity}%) and temperature (${weatherData.temp}°C) create optimal incubation for fungal spore germination and rapid splash dispersal.`
                              : `Độ ẩm kéo dài (${weatherData.humidity}%) kết hợp nền nhiệt (${weatherData.temp}°C) tạo điều kiện vàng cho bào tử nấm nảy mầm và phát tán dịch tễ nhanh chóng.`}
                          </div>
                          {weatherData.favorablePathogens && weatherData.favorablePathogens.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                              {weatherData.favorablePathogens.map((p, idx) => (
                                <span key={idx} style={{ fontSize: 10, padding: '2px 7px', borderRadius: 4, background: '#fee2e2', color: '#991b1b', fontWeight: 700, border: '1px solid #fca5a5' }}>
                                  ⚠️ {p}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Spray Golden Window */}
                      {weatherData.sprayRecommendation && (
                        <div style={{
                          background: '#ecfdf5',
                          border: '1px solid #a7f3d0',
                          borderRadius: 8,
                          padding: '8px 10px',
                          fontSize: 11.5,
                          color: '#065f46',
                          fontWeight: 600,
                          marginTop: 8
                        }}>
                          {weatherData.sprayRecommendation}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text-dark-muted)', padding: '12px 0' }}>
                    Đang kết nối API trạm khí tượng thủy văn Open-Meteo...
                  </div>
                )}
              </div>

              {/* Consult AI Advisor about this Weather Alert */}
              {onAskAI && weatherData && (
                <button
                  className="btn-dark"
                  style={{
                    width: '100%',
                    padding: '10px 0',
                    fontSize: 12,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    marginBottom: 10,
                    background: 'rgba(16, 185, 129, 0.12)',
                    borderColor: 'rgba(52, 211, 153, 0.35)',
                    color: '#047857'
                  }}
                  onClick={() => onAskAI(weatherData, activeZone)}
                  title={lang === 'en' ? 'Consult AI Advisor for preventative advice based on current weather' : 'Hỏi Cố Vấn AI cách phòng trừ theo tình hình thời tiết này'}
                >
                  <span>💬</span>
                  <span>{lang === 'en' ? 'Ask AI Advisor About Weather Protection' : 'Hỏi Cố Vấn AI cách phòng trừ theo thời tiết này'}</span>
                </button>
              )}

              {/* Action Button */}
              <button
                className="btn-neon"
                style={{ width: '100%', padding: '12px 0', fontSize: 13, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                onClick={() => setProtocolModalOpen(true)}
              >
                <span>📋</span> {lang === 'en' ? `View Full Treatment Protocol for ${activeZone.province} →` : `Xem Phác Đồ Điều Trị Cho ${activeZone.province} →`}
              </button>
            </div>
          ) : (
            <div className="cream-card" style={{ padding: 30, textAlign: 'center' }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🗺️</div>
              <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>Chọn một trạm quan trắc</div>
              <p style={{ fontSize: 12, color: 'var(--text-dark-muted)' }}>
                Bấm vào một điểm ghim trên bản đồ để xem tình hình dịch bệnh và thời tiết thực tế từ trạm khí tượng.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Treatment Protocol Modal (Phác Đồ Điều Trị Chuyên Sâu) ── */}
      {protocolModalOpen && activeZone && (
        <div className="modal-backdrop" onClick={() => setProtocolModalOpen(false)}>
          <div
            className="modal-content"
            onClick={e => e.stopPropagation()}
            style={{ maxWidth: 740, width: '92%', maxHeight: '90vh', overflowY: 'auto' }}
          >
            <button className="close-x" onClick={() => setProtocolModalOpen(false)}>✕</button>

            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-light)', paddingBottom: 14, marginBottom: 16 }}>
              <div>
                <div className="tag-eyebrow" style={{ color: '#047857' }}>
                  {lang === 'en' ? 'OFFICIAL CLINICAL AGRONOMY PROTOCOL' : 'PHÁC ĐỒ ĐIỀU TRỊ BỆNH HỌC NÔNG NGHIỆP'}
                </div>
                <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-dark)', marginTop: 2, marginBottom: 4 }}>
                  📋 {activeZone.disease}
                </h2>
                <div style={{ fontSize: 13, color: 'var(--text-dark-muted)' }}>
                  📍 <strong>{activeZone.province}</strong> ({activeZone.region}) · Diện tích nhiễm: <strong>{activeZone.affected_area_ha} ha</strong>
                </div>
              </div>
              <span className={`severity-pill ${(activeZone.severity || '').toLowerCase().includes('cảnh báo') ? 'alert' : ((activeZone.severity || '').toLowerCase().includes('cao') ? 'high' : 'medium')}`}>
                {activeZone.severity}
              </span>
            </div>

            {/* Section 1: Overview */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 16 }}>
              <div style={{ background: '#fbfbf7', padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border-light)' }}>
                <div style={{ fontSize: 11, color: '#556b5f', fontWeight: 700, textTransform: 'uppercase' }}>🌾 Cây trồng mục tiêu</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#10241a', marginTop: 2 }}>{activeZone.crop}</div>
              </div>
              <div style={{ background: '#fbfbf7', padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border-light)' }}>
                <div style={{ fontSize: 11, color: '#556b5f', fontWeight: 700, textTransform: 'uppercase' }}>⏱️ Tình trạng kiểm soát</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#047857', marginTop: 2 }}>{activeZone.status || 'Đang theo dõi'}</div>
              </div>
              <div style={{ background: '#fbfbf7', padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border-light)' }}>
                <div style={{ fontSize: 11, color: '#556b5f', fontWeight: 700, textTransform: 'uppercase' }}>📍 Tọa độ trạm GPS</div>
                <div style={{ fontSize: 14, fontWeight: 800, fontFamily: 'monospace', color: '#10241a', marginTop: 2 }}>
                  {activeZone.lat?.toFixed ? activeZone.lat.toFixed(4) : activeZone.lat}, {activeZone.lng?.toFixed ? activeZone.lng.toFixed(4) : activeZone.lng}
                </div>
              </div>
            </div>

            {/* Section 2: Chemical & Dosage Guidelines */}
            <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 12, padding: 16, marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span style={{ fontSize: 20 }}>🧪</span>
                <span style={{ fontSize: 16, fontWeight: 800, color: '#065f46' }}>
                  Thuốc BVTV Đặc Trị: {activeZone.recommended_pesticide || 'Thuốc đặc trị theo danh mục Cục BVTV'}
                </span>
              </div>
              <div style={{ fontSize: 13, color: '#047857', lineHeight: 1.6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div>• <strong>Liều lượng pha bình:</strong> Pha 15 - 20ml thuốc (hoặc 15 - 20g dạng bột) cho bình 25L nước. Với vườn cây ăn trái, pha 1 chai/gói cho 1 phuy 200 - 400L nước phun đều ướt đẫm tán lá.</div>
                <div>• <strong>Thời điểm phun tối ưu:</strong> Phun vào lúc sáng sớm (trước 9h) khi sương vừa ráo hoặc chiều mát (sau 16h), tránh phun lúc trưa nắng gắt làm phân hủy hoạt chất.</div>
                <div>• <strong>Thời gian cách ly (PHI):</strong> Tuân thủ ngưng phun thuốc từ 7 - 14 ngày trước khi thu hoạch để đảm bảo an toàn nông sản.</div>
              </div>
            </div>

            {/* Section 3: 3-Stage Treatment Regimen */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-dark)', textTransform: 'uppercase', marginBottom: 10 }}>
                📑 QUY TRÌNH CANH TÁC 3 GIAI ĐOẠN DẬP DỊCH DỨT ĐIỂM
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 12, background: '#fff', border: '1px solid var(--border-light)', padding: 12, borderRadius: 10 }}>
                  <div style={{ minWidth: 28, height: 28, borderRadius: '50%', background: '#fee2e2', color: '#b91c1c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 13 }}>
                    1
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-dark)' }}>
                    <strong>Giai đoạn 1 (Ngay lập tức): Cô lập nguồn bệnh</strong>
                    <div style={{ color: 'var(--text-dark-muted)', fontSize: 12, marginTop: 2 }}>
                      Tuyệt đối dừng bón thừa phân đạm (N) và không phun phân bón lá kích thích sinh trưởng khi vết bệnh đang ướt mép. Rút bớt nước trên ruộng hoặc cắt tỉa cành thông thoáng để giảm độ ẩm ổ dịch.
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12, background: '#fff', border: '1px solid var(--border-light)', padding: 12, borderRadius: 10 }}>
                  <div style={{ minWidth: 28, height: 28, borderRadius: '50%', background: '#ffedd5', color: '#c2410c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 13 }}>
                    2
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-dark)' }}>
                    <strong>Giai đoạn 2 (Ngày 1 - Ngày 3): Phun thuốc dập dịch theo nguyên tắc 4 đúng</strong>
                    <div style={{ color: 'var(--text-dark-muted)', fontSize: 12, marginTop: 2 }}>
                      Phun ướt đều cả mặt trên và mặt dưới lá. Đối với nấm đạo ôn / mốc sương, nếu thời tiết mưa ẩm kéo dài, phun nhắc lại lần 2 sau 5 - 7 ngày bằng thuốc có cơ chế tác động khác để tránh kháng thuốc.
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12, background: '#fff', border: '1px solid var(--border-light)', padding: 12, borderRadius: 10 }}>
                  <div style={{ minWidth: 28, height: 28, borderRadius: '50%', background: '#ecfdf5', color: '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 13 }}>
                    3
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-dark)' }}>
                    <strong>Giai đoạn 3 (Sau 7 ngày): Phục hồi sinh trưởng & tăng miễn dịch</strong>
                    <div style={{ color: 'var(--text-dark-muted)', fontSize: 12, marginTop: 2 }}>
                      Khi vết bệnh đã khô miệng chuyển sang màu xám tro, bổ sung phân bón Silic, Kẽm (Zn) và Kali để làm dày vách tế bào lá, giúp cây phục hồi nhanh và đề kháng tái nhiễm.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 4: Live Agro-Weather Advisory */}
            {weatherData && (
              <div style={{ background: '#fbfbf7', border: '1px solid var(--border-light)', borderRadius: 10, padding: 12, marginBottom: 18, fontSize: 12 }}>
                <div style={{ fontWeight: 700, color: '#047857', marginBottom: 4 }}>
                  🌦️ Ghi nhận khí tượng trạm {activeZone.province}:
                </div>
                <div style={{ color: 'var(--text-dark-muted)' }}>
                  Nhiệt độ hiện tại: <strong>{weatherData.temp}°C</strong> · Độ ẩm: <strong>{weatherData.humidity}%</strong> · Gió: <strong>{weatherData.wind} km/h</strong>. {weatherData.aiAdvice}
                </div>
              </div>
            )}

            {/* Footer Buttons */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderTop: '1px solid var(--border-light)', paddingTop: 14 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  className="btn-dark"
                  style={{ fontSize: 12, padding: '8px 14px' }}
                  onClick={() => {
                    const text = `PHÁC ĐỒ ĐIỀU TRỊ: ${activeZone.disease}\nĐịa bàn: ${activeZone.province} (${activeZone.region})\nCây trồng: ${activeZone.crop}\nThuốc khuyến cáo: ${activeZone.recommended_pesticide}\nLiều lượng: Pha 15-20ml / bình 25L nước.\nNguyên tắc: Phun lúc râm mát, tránh trưa nắng, luân phiên hoạt chất.`;
                    navigator.clipboard.writeText(text);
                    setCopiedProtocol(true);
                    setTimeout(() => setCopiedProtocol(false), 2500);
                  }}
                >
                  {copiedProtocol ? '✓ Đã Sao Chép!' : '📋 Sao Chép Phác Đồ'}
                </button>
                {onLookupPesticide && activeZone.recommended_pesticide && (
                  <button
                    className="btn-dark"
                    style={{ fontSize: 12, padding: '8px 14px', background: '#047857', color: '#fff', border: '1px solid #10b981' }}
                    onClick={() => {
                      setProtocolModalOpen(false);
                      onLookupPesticide(activeZone.recommended_pesticide);
                    }}
                  >
                    🧪 Tra Cứu Thuốc ({activeZone.recommended_pesticide.split(' ')[0]})
                  </button>
                )}
              </div>

              <button
                className="btn-neon"
                style={{ fontSize: 12, padding: '8px 22px' }}
                onClick={() => setProtocolModalOpen(false)}
              >
                Đã Hiểu & Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

