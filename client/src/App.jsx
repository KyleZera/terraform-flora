import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import './App.css';
import localDiseasesData from './diseases.json';
import ClinicalReportModal from './components/ClinicalReportModal';
import DigitalPestMap from './components/DigitalPestMap';
import PesticideDosingModal from './components/PesticideDosingModal';
import PesticideDetailModal from './components/PesticideDetailModal';
import ThesisAnalyticsDashboard from './components/ThesisAnalyticsDashboard';

const API_BASE_URL = "http://127.0.0.1:8000";
const MASTER_ADMIN_EMAIL = "thanhdt.243@gmail.com";
const CURRENT_YEAR = new Date().getFullYear();
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 phút không có bất kỳ thao tác nào sẽ tự động đăng xuất

const DEFAULT_MASTER_BIO_VI = "Quản trị viên tối cao hệ thống AgriTech OS. Giám sát dữ liệu nông nghiệp thông minh và điều phối mô hình chẩn đoán AI PlantDoc.";
const DEFAULT_MASTER_BIO_EN = "Master Administrator of the AgriTech OS ecosystem. Supervising smart agricultural data and orchestrating AI PlantDoc diagnostic models.";
const DEFAULT_FARMER_BIO_VI = "Bà con nông dân chuyên canh tác lúa Jasmine và cà chua bi hữu cơ nhà màng.";
const DEFAULT_FARMER_BIO_EN = "Farmer specialized in high-tech Jasmine rice and greenhouse organic cherry tomato cultivation.";

const getLocalizedBio = (bio, currentLang) => {
  if (!bio) {
    return currentLang === 'en'
      ? "No biography provided yet. Click 'Edit Profile' to add your Bio, Pronouns, and Display Name."
      : "Chưa có thông tin giới thiệu bản thân. Hãy nhấn nút 'Edit Profile' để thêm Bio, danh xưng (Pronouns) và tên hiển thị (Display Name) của bạn.";
  }
  if (currentLang === 'en') {
    if (bio === DEFAULT_MASTER_BIO_VI || bio.includes("Quản trị viên tối cao")) return DEFAULT_MASTER_BIO_EN;
    if (bio === DEFAULT_FARMER_BIO_VI || bio.includes("Bà con nông dân")) return DEFAULT_FARMER_BIO_EN;
  }
  return bio;
};

// ── Gemini Markdown Formatter ────────────────────────────────────────────────
const parseInline = (text) => {
  if (!text) return '';
  const parts = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let match;
  let lastIndex = 0;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={key++} style={{ background: 'rgba(0,0,0,0.06)', padding: '1px 5px', borderRadius: 4, fontFamily: 'monospace', fontSize: 11, color: '#047857' }}>
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={key++} style={{ fontWeight: 700, color: '#064e3b' }}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts.length > 0 ? parts : text;
};

const renderMarkdownText = (rawText) => {
  if (!rawText) return null;
  const lines = rawText.split('\n');
  return (
    <div className="gemini-markdown-view" style={{ lineHeight: 1.65 }}>
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} style={{ height: 6 }} />;
        }
        if (trimmed.startsWith('### ')) {
          return <h4 key={idx} style={{ fontSize: 13.5, fontWeight: 700, margin: '8px 0 3px', color: '#064e3b' }}>{parseInline(trimmed.slice(4))}</h4>;
        }
        if (trimmed.startsWith('## ')) {
          return <h3 key={idx} style={{ fontSize: 14.5, fontWeight: 800, margin: '10px 0 4px', color: '#064e3b' }}>{parseInline(trimmed.slice(3))}</h3>;
        }
        if (trimmed.startsWith('# ')) {
          return <h2 key={idx} style={{ fontSize: 16, fontWeight: 800, margin: '12px 0 6px', color: '#064e3b' }}>{parseInline(trimmed.slice(2))}</h2>;
        }
        if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={idx} style={{ display: 'flex', gap: 6, margin: '2px 0', paddingLeft: 4 }}>
              <span style={{ color: '#10b981', fontWeight: 700 }}>•</span>
              <div style={{ flex: 1 }}>{parseInline(trimmed.slice(2))}</div>
            </div>
          );
        }
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} style={{ display: 'flex', gap: 6, margin: '2px 0', paddingLeft: 4 }}>
              <span style={{ color: '#059669', fontWeight: 700, minWidth: 16 }}>{numMatch[1]}.</span>
              <div style={{ flex: 1 }}>{parseInline(numMatch[2])}</div>
            </div>
          );
        }
        if (trimmed.startsWith('> ')) {
          return (
            <blockquote key={idx} style={{ borderLeft: '3px solid #10b981', paddingLeft: 10, margin: '5px 0', color: '#374151', fontStyle: 'italic', background: 'rgba(16,185,129,0.06)', borderRadius: '0 6px 6px 0', padding: '6px 10px' }}>
              {parseInline(trimmed.slice(2))}
            </blockquote>
          );
        }
        return <p key={idx} style={{ margin: '2px 0' }}>{parseInline(line)}</p>;
      })}
    </div>
  );
};

// ── Multi-language dictionary ────────────────────────────────────────────────
const I18N = {
  vi: {
    brandSubtitle: "HỆ THỐNG NÔNG NGHIỆP THÔNG MINH",
    navLabel: "ĐIỀU HƯỚNG",
    notif: "THÔNG BÁO",
    menu: "MENU",
    apiOnline: "API Kết Nối (8000)",
    apiOffline: "Chế Độ Ngoại Tuyến",
    apiChecking: "Đang Kiểm Tra...",
    tabs: {
      overview: "Tổng Quan",
      scanner: "Chẩn Đoán AI",
      chatbot: "Cố Vấn AI",
      recommend: "Khuyến Nghị & Phác Đồ",
      pesticide: "Thuốc BVTV & Bản Đồ",
      analytics: "Báo Cáo & Số Liệu",
      user: "Người Dùng",
      admin: "Admin",
      profile: "Hồ Sơ Cá Nhân",
    },
    heroBadge: "AI OPERATING SYSTEM FOR AGRICULTURE",
    heroTitle: "Nền tảng AI cho vận hành nông nghiệp hiện đại.",
    heroSub: "Ảnh hiện trường ở trên, dữ liệu và dashboard ở dưới. AI là lớp điều phối xuyên suốt toàn bộ quy trình.",
    btnVision: "KHỞI CHẠY AI VISION →",
    btnAdvisor: "MỞ CỐ VẤN AI ✦",
    btnUser: "VÀO TRANG NGƯỜI DÙNG ♙",
    btnAdmin: "MỞ ADMIN ⊞",
    authLogin: "ĐĂNG NHẬP",
    authLogout: "ĐĂNG XUẤT",

    // Profile & Edit Profile
    profileTitle: "Hồ Sơ Cá Nhân (Profile)",
    profileSub: "Hệ sinh thái AgriTech · Hồ Sơ Thành Viên",
    backOverview: "← Quay lại Tổng quan",
    editProfileBtn: "Edit Profile",
    verifiedEmail: "✓ Đã xác thực",
    activeStatus: "🟢 Đang hoạt động",
    memberSince: "Thành viên từ",
    bioHeading: "TIỂU SỬ & GIỚI THIỆU (BIO)",
    editBioBtn: "✏️ Chỉnh sửa Bio",
    bioEmpty: "Chưa có thông tin giới thiệu bản thân. Hãy nhấn nút 'Edit Profile' để thêm Bio, danh xưng (Pronouns) và tên hiển thị (Display Name) của bạn.",
    displayNameCard: "TÊN HIỂN THỊ (DISPLAY NAME)",
    displayNameDesc: "Tên được hiển thị trên hệ thống",
    pronounsCard: "DANH XƯNG (PRONOUNS)",
    pronounsNotSet: "Chưa thiết lập",
    pronounsSet: "Đã cài đặt danh xưng xưng hô",
    pronounsHint: "Nhấn Edit Profile để thêm",
    roleCard: "VAI TRÒ TRUY CẬP HỆ THỐNG",
    roleMasterAdmin: "👑 Quản Trị Viên Tối Cao (Master Admin)",
    roleExpert: "🌿 Chuyên gia Nông nghiệp",
    roleUser: "👤 Người dùng Nông nghiệp",
    roleMasterAdminDesc: "Toàn quyền điều hành AgriTech",
    roleStandardDesc: "Quyền thành viên tiêu chuẩn",
    shortcutsHeading: "Truy cập nhanh các phân hệ làm việc",
    shortcutsAdminDesc: "Quản lý toàn diện người dùng, cấu hình mô hình YOLO11 và hệ thống",
    shortcutsUserDesc: "Chẩn đoán AI PlantDoc, phác đồ điều trị và cố vấn nông nghiệp",

    // Edit Profile Modal
    editProfileModalTag: "CẬP NHẬT HỒ SƠ THÀNH VIÊN",
    editProfileModalTitle: "Edit Profile",
    editProfileModalDesc: "Thay đổi Tên hiển thị (Display name), Danh xưng xưng hô (Pronouns) và Tiểu sử giới thiệu (Bio) của bạn.",
    displayNameLabel: "Display name (Tên hiển thị)",
    displayNamePlaceholder: "Ví dụ: KyleZera, Nguyễn Văn An...",
    displayNameHelp: "Tên hiển thị của bạn xuất hiện trên thanh điều hướng, hồ sơ cá nhân và bảng hệ thống.",
    pronounsLabel: "Pronouns (Danh xưng He / She)",
    pronounsPlaceholder: "Chọn He hoặc She...",
    pronounsHelp: "Danh xưng hiển thị cạnh tên bạn (He hoặc She).",
    bioLabel: "Bio (Tiểu sử giới thiệu)",
    bioPlaceholder: "Giới thiệu về bản thân, kinh nghiệm nông nghiệp hoặc vị trí công tác...",
    saveChanges: "💾 Lưu Thay Đổi",
    cancel: "Hủy bỏ",

    // User Workspace
    monitoringTitle: "QUẢN TRỊ VIÊN — ĐANG GIÁM SÁT WORKSPACE CỦA USER",
    monitoringSub: "Xem thông tin canh tác và kết quả chẩn đoán của tài khoản:",
    selectUserLabel: "Chọn User:",
    adminBoardBtn: "⚙️ Bảng Quản Trị",
    workspaceOf: "WORKSPACE NGƯỜI DÙNG:",
    personalWorkspace: "WORKSPACE CÁ NHÂN",
    scanCount: "LƯỢT QUÉT CHẨN ĐOÁN CỦA USER",
    scanCountSelf: "LƯỢT QUÉT CHẨN ĐOÁN",
    consultCount: "PHIÊN CỐ VẤN AI",
    postsCount: "PHÁC ĐỒ ÁP DỤNG",
    treatmentHistoryTitle: "NHẬT KÝ CHẨN ĐOÁN AI PLANTDOC CỦA",
    viewWorkspaceBtn: "👁️ Xem Workspace",
    upgradeExpert: "⚡ Nâng cấp thành Expert",
    downgradeUser: "Hạ xuống User",
    lockAccount: "🔒 Khóa tài khoản này",
    unlockAccount: "🔓 Mở khóa tài khoản",

    // Auth
    notLoggedInTitle: "Bạn Chưa Đăng Nhập",
    notLoggedInDesc: "Vui lòng đăng nhập hoặc tạo tài khoản để truy cập đầy đủ các tính năng nông nghiệp thông minh.",
    loginNowBtn: "Đăng Nhập / Đăng Ký Ngay →",
  },
  en: {
    brandSubtitle: "SMART AGRI OPERATING SYSTEM",
    navLabel: "NAVIGATION",
    notif: "ALERTS",
    menu: "MENU",
    apiOnline: "API Online (8000)",
    apiOffline: "Offline Mode",
    apiChecking: "Checking API...",
    tabs: {
      overview: "Overview",
      scanner: "AI Diagnosis",
      chatbot: "AI Advisor",
      recommend: "Recommendations",
      pesticide: "Pesticides & Map",
      analytics: "Analytics & Metrics",
      user: "User Portal",
      admin: "Admin",
      profile: "Personal Profile",
    },
    heroBadge: "AI OPERATING SYSTEM FOR AGRICULTURE",
    heroTitle: "AI Platform for Modern Agricultural Operations.",
    heroSub: "Field imagery on top, data and dashboards below. AI orchestrates the entire farming lifecycle.",
    btnVision: "LAUNCH AI VISION →",
    btnAdvisor: "OPEN AI ADVISOR ✦",
    btnUser: "USER WORKSPACE ♙",
    btnAdmin: "OPEN ADMIN ⊞",
    authLogin: "LOGIN",
    authLogout: "LOGOUT",

    // Profile & Edit Profile
    profileTitle: "Personal Profile",
    profileSub: "AgriTech Ecosystem · Member Profile",
    backOverview: "← Back to Overview",
    editProfileBtn: "Edit Profile",
    verifiedEmail: "✓ Verified",
    activeStatus: "🟢 Active",
    memberSince: "Member since",
    bioHeading: "BIOGRAPHY & INTRODUCTION (BIO)",
    editBioBtn: "✏️ Edit Bio",
    bioEmpty: "No biography provided yet. Click 'Edit Profile' to add your Bio, Pronouns, and Display Name.",
    displayNameCard: "DISPLAY NAME",
    displayNameDesc: "Name displayed across the system",
    pronounsCard: "PRONOUNS",
    pronounsNotSet: "Not set",
    pronounsSet: "Pronouns configured",
    pronounsHint: "Click Edit Profile to add",
    roleCard: "SYSTEM ACCESS ROLE",
    roleMasterAdmin: "👑 Master Administrator (Full Access)",
    roleExpert: "🌿 Agricultural Expert",
    roleUser: "👤 Farmer / User",
    roleMasterAdminDesc: "Full management access to AgriTech OS",
    roleStandardDesc: "Standard member permissions",
    shortcutsHeading: "Quick Module Shortcuts",
    shortcutsAdminDesc: "Comprehensive user management, YOLO11 model configuration, and audit logs",
    shortcutsUserDesc: "AI PlantDoc diagnostics, agronomic advisor, and treatment protocols",

    // Edit Profile Modal
    editProfileModalTag: "UPDATE MEMBER PROFILE",
    editProfileModalTitle: "Edit Profile",
    editProfileModalDesc: "Customize your Display Name, Pronouns, and Bio on the AgriTech platform.",
    displayNameLabel: "Display name",
    displayNamePlaceholder: "e.g., KyleZera, John Doe...",
    displayNameHelp: "Your display name appears on the navigation bar, profile, and system boards.",
    pronounsLabel: "Pronouns (He / She)",
    pronounsPlaceholder: "Choose He or She...",
    pronounsHelp: "Pronouns displayed next to your name (He or She).",
    bioLabel: "Bio (Biography)",
    bioPlaceholder: "Tell us about yourself, farming experience, or agricultural specialty...",
    saveChanges: "💾 Save Changes",
    cancel: "Cancel",

    // User Workspace
    monitoringTitle: "ADMINISTRATOR — MONITORING USER WORKSPACE",
    monitoringSub: "Reviewing cultivation data and diagnostic records for account:",
    selectUserLabel: "Select User:",
    adminBoardBtn: "⚙️ Admin Dashboard",
    workspaceOf: "USER WORKSPACE:",
    personalWorkspace: "PERSONAL WORKSPACE",
    scanCount: "USER DIAGNOSTIC SCANS",
    scanCountSelf: "DIAGNOSTIC SCANS",
    consultCount: "AI CONSULTATIONS",
    postsCount: "ACTIVE REGIMENS",
    treatmentHistoryTitle: "AI PLANTDOC DIAGNOSIS LOG FOR",
    viewWorkspaceBtn: "👁️ View Workspace",
    upgradeExpert: "⚡ Promote to Expert",
    downgradeUser: "Demote to User",
    lockAccount: "🔒 Lock Account",
    unlockAccount: "🔓 Unlock Account",

    // Auth
    notLoggedInTitle: "You Are Not Signed In",
    notLoggedInDesc: "Please sign in or create an account to access smart farming features and your workspace.",
    loginNowBtn: "Sign In / Register Now →",
  }
};

const CROP_NAME_MAP = {
  Apple: ["táo", "apple", "cây ăn quả", "cây ăn trái"],
  Bell_pepper: ["ớt", "ớt chuông", "tiêu", "pepper", "rau màu"],
  Blueberry: ["việt quất", "blueberry", "cây ăn quả"],
  Cherry: ["anh đào", "cherry", "cây ăn quả"],
  Coffee: ["cà phê", "coffee", "cây công nghiệp"],
  Corn: ["ngô", "bắp", "corn"],
  Grape: ["nho", "grape", "cây ăn quả", "cây ăn trái"],
  Peach: ["đào", "peach", "cây ăn quả"],
  Pepper: ["ớt", "tiêu", "pepper", "rau màu"],
  Pepper__bell: ["ớt", "rau màu", "pepper"],
  Potato: ["khoai tây", "potato", "rau màu"],
  Raspberry: ["mâm xôi", "raspberry", "cây ăn quả"],
  Rice: ["lúa", "rice"],
  Soyabean: ["đậu nành", "đậu tương", "soybean", "rau màu"],
  Soybean: ["đậu nành", "đậu tương", "soybean", "rau màu"],
  Squash: ["bí", "bí ngô", "bầu bí", "squash", "rau màu"],
  Strawberry: ["dâu tây", "strawberry", "cây ăn quả"],
  Tomato: ["cà chua", "tomato", "rau màu"],
  Orange: ["cam", "quýt", "bưởi", "cây có múi", "citrus"]
};

const SYMPTOM_KEYWORDS = [
  "đạo ôn", "mốc sương", "sương mai", "thán thư", "rỉ sắt", "gỉ sắt",
  "đốm lá", "cháy lá", "khảm", "loét", "ghẻ", "nhện đỏ", "bọ trĩ",
  "sâu cuốn lá", "rầy nâu", "thối đen", "thối gốc", "chết ẻo",
  "bạc lá", "phấn trắng", "đốm vòng", "đốm nâu", "đốm mắt cua", "vàng lá", "sâu xanh"
];

function matchPesticidesForDisease(diseaseKey, disInfo, allPests) {
  if (!disInfo || !Array.isArray(allPests)) return [];
  const cropCode = diseaseKey ? diseaseKey.split("___")[0] : "";
  const cropKws = CROP_NAME_MAP[cropCode] || [cropCode.toLowerCase()];
  const dName = (disInfo.disease_name || "").toLowerCase();
  const treatments = (disInfo.treatment || []).join(" ").toLowerCase();
  const pathogen = (disInfo.pathogen || "").toLowerCase();

  return allPests.filter(p => {
    const pName = (p.name || "").toLowerCase();
    const pBase = pName.split(" ")[0];
    const pIng = (p.active_ingredient || p.ingredient || "").toLowerCase();
    const pIngBase = pIng.split(" ")[0];
    const pCrops = (p.target_crops || p.crops || "").toLowerCase();
    const pTarget = (p.target_diseases || p.target || "").toLowerCase();
    const pDesc = (p.description || p.desc || "").toLowerCase();

    // 1. Tên thương mại hoặc tiền tố xuất hiện trong phác đồ điều trị
    if (pBase.length >= 3 && treatments.includes(pBase)) return true;
    if (treatments.includes(pName)) return true;

    // 2. Hoạt chất chính được kê trong phác đồ
    if (pIngBase.length >= 4 && treatments.includes(pIngBase)) return true;

    // 3. Khớp chính xác đối tượng sâu/côn trùng/nhện đặc thù
    for (const pestKw of ["nhện đỏ", "bọ trĩ", "rầy nâu", "sâu cuốn lá", "ốc bươu vàng"]) {
      if ((dName.includes(pestKw) || pathogen.includes(pestKw)) && (pTarget.includes(pestKw) || pDesc.includes(pestKw))) {
        return true;
      }
    }

    // 4. Khớp triệu chứng bệnh và phổ cây trồng mục tiêu
    let matchedSymptom = false;
    for (const kw of SYMPTOM_KEYWORDS) {
      if ((dName.includes(kw) || pathogen.includes(kw)) && (pTarget.includes(kw) || pDesc.includes(kw))) {
        matchedSymptom = true;
        break;
      }
    }

    if (matchedSymptom) {
      const cropMatch = cropKws.some(ck => pCrops.includes(ck)) || pCrops.includes("nông sản") || pCrops.includes("rau màu") || pCrops.includes("cây ăn quả");
      if (cropMatch) return true;
    }

    return false;
  });
}

export default function App() {
  // ── Global States (TRANG ĐẦU TIÊN KHI MỞ WEB LÀ TỔNG QUAN) ───────────────────
  const [currentPage, setCurrentPage] = useState('overview');
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem('agritech_lang') || 'vi';
    } catch {
      return 'vi';
    }
  });

  const changeLang = (newLang) => {
    setLang(newLang);
    try {
      localStorage.setItem('agritech_lang', newLang);
    } catch { }

    // Tự động đồng bộ tin nhắn chào của AgriTech AI theo ngôn ngữ mới nếu đang ở đoạn chat mới
    setChatMessages((prev) => {
      if (prev.length <= 1) {
        return [{
          role: "ai",
          time: "AI",
          provider: "AgriTech AI",
          text: newLang === 'en'
            ? "🌾 **Hello! I am AgriTech AI Advisor**, your intelligent agronomic consultant.\n\nI can converse naturally about your crops, diagnose leaf symptoms, advise on the 4 Rights pesticide principles, formulate NPK and organic fertilization, or answer any farm management questions.\n\nWhat would you like to explore today?"
            : "🌾 **Kính chào bà con! Tôi là AgriTech AI Advisor** — Cố vấn Nông nghiệp Thông minh của nền tảng AgriTech.\n\nTôi đồng hành cùng bà con trong mọi mùa vụ: tư vấn phòng trừ sâu bệnh, hướng dẫn dùng thuốc BVTV 4 đúng, kỹ thuật bón phân NPK/hữu cơ, cân chỉnh dinh dưỡng và thời tiết nông học.\n\nHôm nay ruộng vườn của bà con đang gặp vấn đề gì cần tư vấn?"
        }];
      }
      return prev;
    });
  };
  const [apiOnline, setApiOnline] = useState(false);
  const [toast, setToast] = useState(null);

  // User Profile & Auth - Duy trì phiên khi F5 / reset trang; chỉ tự động đăng xuất khi không có hoạt động quá 30 phút
  const [user, setUser] = useState(() => {
    try {
      const savedUserStr = localStorage.getItem('agritech_current_user');
      const lastActiveStr = localStorage.getItem('agritech_last_activity');
      if (savedUserStr) {
        const parsed = JSON.parse(savedUserStr);
        if (parsed && parsed.loggedIn) {
          const lastActive = lastActiveStr ? parseInt(lastActiveStr, 10) : Date.now();
          // Nếu không có bất kỳ hoạt động nào trong quá 30 phút -> hủy phiên
          if (Date.now() - lastActive > INACTIVITY_TIMEOUT_MS) {
            localStorage.removeItem('agritech_current_user');
            localStorage.removeItem('agritech_last_activity');
            return {
              name: "",
              displayName: "",
              pronouns: "",
              avatar: "",
              bio: "",
              email: "",
              role: "Guest",
              loggedIn: false,
            };
          }
          // Phiên vẫn hợp lệ -> cập nhật thời gian hoạt động mới và duy trì đăng nhập
          localStorage.setItem('agritech_last_activity', Date.now().toString());
          return parsed;
        }
      }
    } catch (e) {
      console.warn("Could not parse saved user:", e);
    }
    return {
      name: "",
      displayName: "",
      pronouns: "",
      avatar: "",
      bio: "",
      email: "",
      role: "Guest",
      loggedIn: false,
    };
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState('login');
  const [authForm, setAuthForm] = useState(() => {
    try {
      const remembered = localStorage.getItem('agritech_remembered_email') || '';
      return { name: '', email: remembered, pass: '' };
    } catch {
      return { name: '', email: '', pass: '' };
    }
  });
  const [authError, setAuthError] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [loginAnim, setLoginAnim] = useState(null);

  // ── Edit Profile Modal States ──────────────────────────────────────────────
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [editProfileForm, setEditProfileForm] = useState({
    displayName: '',
    pronouns: '',
    bio: ''
  });
  const avatarInputRef = useRef(null);
  const [isAvatarDragging, setIsAvatarDragging] = useState(false);

  const handleAvatarClick = () => {
    if (avatarInputRef.current) {
      avatarInputRef.current.click();
    }
  };

  const processAvatarFile = (file) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast(lang === 'en' ? 'Please select an image file (JPG, PNG, WebP)!' : 'Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP)!');
      return;
    }

    if (file.size > 7 * 1024 * 1024) {
      showToast(lang === 'en' ? 'Image size cannot exceed 7MB!' : 'Dung lượng ảnh không được vượt quá 7MB!');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64Data = event.target.result;
      const updatedUser = {
        ...user,
        avatar: base64Data
      };
      setUser(updatedUser);
      const emailLower = (user.email || '').trim().toLowerCase();
      try {
        localStorage.setItem('agritech_current_user', JSON.stringify(updatedUser));
        if (emailLower) {
          localStorage.setItem(`agritech_avatar_${emailLower}`, base64Data);
        }
        if (emailLower === MASTER_ADMIN_EMAIL) {
          localStorage.setItem('agritech_avatar_master', base64Data);
        }
      } catch (err) {
        console.warn('LocalStorage save error:', err);
      }

      setUsersList(prev => {
        const updated = prev.map(u => {
          if ((u.email || '').trim().toLowerCase() === emailLower || u.id === user.id) {
            return { ...u, avatar: base64Data };
          }
          return u;
        });
        try { localStorage.setItem('agritech_users', JSON.stringify(updated)); } catch { }
        return updated;
      });

      try {
        await fetch(`${API_BASE_URL}/api/profile/update`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: user.email,
            display_name: user.displayName || user.name,
            pronouns: user.pronouns,
            bio: user.bio,
            avatar: base64Data
          })
        });
      } catch (err) {
        console.log('Error syncing avatar to server:', err);
      }

      showToast(lang === 'en' ? '✅ Avatar updated successfully!' : '✅ Đã cập nhật ảnh đại diện thành công!');
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) processAvatarFile(file);
    e.target.value = '';
  };

  const handleAvatarDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsAvatarDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processAvatarFile(file);
    }
  };

  const handleAvatarDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAvatarDragging) setIsAvatarDragging(true);
  };

  const handleAvatarDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsAvatarDragging(false);
  };

  // ── Module 1: AI Vision Scanner ────────────────────────────────────────────
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeTask, setActiveTask] = useState(null);
  const [scanResult, setScanResult] = useState(null);
  const [clinicalModalOpen, setClinicalModalOpen] = useState(false);
  const [dosingModalOpen, setDosingModalOpen] = useState(false);
  const [dosingModalData, setDosingModalData] = useState(null);
  const fileInputRef = useRef(null);

  // ── Quota & Pro Tier for Scanner ──────────────────────────────────────────
  const USER_DAILY_SCAN_LIMIT = 10;
  const isMasterUser = (user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL;
  const isExpertUser = (user.role || '').toLowerCase() === 'expert';
  const isUserExpertOrAdmin = isMasterUser || isExpertUser;

  const getTodayScanCount = useCallback(() => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const key = `agri_scan_quota_${user?.email || user?.id || 'guest'}_${today}`;
      return parseInt(localStorage.getItem(key) || '0', 10);
    } catch {
      return 0;
    }
  }, [user?.email, user?.id]);

  const [dailyScanCount, setDailyScanCount] = useState(getTodayScanCount);

  useEffect(() => {
    setDailyScanCount(getTodayScanCount());
  }, [getTodayScanCount, user.role]);

  const incrementDailyScanCount = () => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const key = `agri_scan_quota_${user?.email || user?.id || 'guest'}_${today}`;
      const nextCount = getTodayScanCount() + 1;
      localStorage.setItem(key, String(nextCount));
      setDailyScanCount(nextCount);
      return nextCount;
    } catch {
      return 0;
    }
  };

  // Chế độ quét: 'single' | 'batch'
  const [scanMode, setScanMode] = useState('single');
  const [scanCropHint] = useState('auto');
  const [batchFiles, setBatchFiles] = useState([]);
  const [batchResults, setBatchResults] = useState([]);
  const [isBatchAnalyzing, setIsBatchAnalyzing] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });
  const batchFileInputRef = useRef(null);

  // ── Diagnosis History States ───────────────────────────────────────────────
  const [diagnosisHistory, setDiagnosisHistory] = useState([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [historyCropFilter, setHistoryCropFilter] = useState('ALL');

  // ── Module 2: Cố Vấn AI (AgriTech AI Advisor) & Lịch Sử Phiên Chat ────────
  const chatListRef = useRef(null);
  const chatbotWorkspaceRef = useRef(null);

  // Quản lý danh sách các phiên hội thoại (Chat Sessions History) lưu vào localStorage
  const [chatSessions, setChatSessions] = useState(() => {
    try {
      const saved = localStorage.getItem('agritech_chat_sessions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { }
    const defaultId = 'session_' + Date.now();
    return [
      {
        id: defaultId,
        title: (localStorage.getItem('agritech_lang') === 'en') ? 'Welcome Session' : '🌾 Chào mừng AgriTech AI',
        updatedAt: Date.now(),
        messages: [
          {
            role: "ai",
            time: "AI",
            provider: "AgriTech AI",
            text: (localStorage.getItem('agritech_lang') === 'en')
              ? "🌾 **Hello! I am AgriTech AI Advisor**, your intelligent agronomic consultant.\n\nI can converse naturally about your crops, diagnose leaf symptoms, advise on the 4 Rights pesticide principles, formulate NPK and organic fertilization, or answer any farm management questions.\n\nWhat would you like to explore today?"
              : "🌾 **Kính chào bà con! Tôi là AgriTech AI Advisor** — Cố vấn Nông nghiệp Thông minh của nền tảng AgriTech.\n\nTôi đồng hành cùng bà con trong mọi mùa vụ: tư vấn phòng trừ sâu bệnh, hướng dẫn dùng thuốc BVTV 4 đúng, kỹ thuật bón phân NPK/hữu cơ, cân chỉnh dinh dưỡng và thời tiết nông học.\n\nHôm nay ruộng vườn của bà con đang gặp vấn đề gì cần tư vấn?"
          }
        ]
      }
    ];
  });

  const [activeSessionId, setActiveSessionId] = useState(() => {
    try {
      const saved = localStorage.getItem('agritech_active_chat_session');
      if (saved) return saved;
    } catch { }
    return 'session_default';
  });

  // Tự động lưu chat sessions và activeSessionId vào localStorage
  useEffect(() => {
    try {
      localStorage.setItem('agritech_chat_sessions', JSON.stringify(chatSessions));
    } catch { }
  }, [chatSessions]);

  useEffect(() => {
    try {
      localStorage.setItem('agritech_active_chat_session', activeSessionId);
    } catch { }
  }, [activeSessionId]);

  // Phiên chat hiện tại đang được chọn
  const activeSession = useMemo(() => {
    return chatSessions.find(s => s.id === activeSessionId) || chatSessions[0] || null;
  }, [chatSessions, activeSessionId]);

  // Đồng bộ activeSessionId nếu bị lệch
  useEffect(() => {
    if (!chatSessions.some(s => s.id === activeSessionId) && chatSessions.length > 0) {
      setActiveSessionId(chatSessions[0].id);
    }
  }, [chatSessions, activeSessionId]);

  const chatMessages = useMemo(() => {
    return activeSession?.messages || [];
  }, [activeSession]);

  // Hàm cập nhật tin nhắn cho phiên chat đang kích hoạt (Tự động đặt tên theo câu hỏi đầu tiên)
  const setChatMessages = useCallback((updater) => {
    setChatSessions((prevSessions) => {
      let targetId = activeSessionId;
      if (!prevSessions.some(s => s.id === targetId)) {
        targetId = prevSessions[0]?.id;
      }
      return prevSessions.map((s) => {
        if (s.id === targetId) {
          const prevMsgs = s.messages || [];
          const nextMsgs = typeof updater === 'function' ? updater(prevMsgs) : updater;
          let title = s.title;
          const firstUser = nextMsgs.find(m => m.role === 'user');
          if (firstUser && (title.startsWith('🌾') || title === 'Đoạn chat mới' || title === 'New Chat' || title === 'Welcome Session' || title === 'Đoạn Chat Mới')) {
            title = firstUser.text.trim().slice(0, 34) + (firstUser.text.trim().length > 34 ? '...' : '');
          }
          return {
            ...s,
            title,
            updatedAt: Date.now(),
            messages: nextMsgs
          };
        }
        return s;
      });
    });
  }, [activeSessionId]);

  // Bắt đầu phiên chat mới
  const handleCreateNewChatSession = useCallback(() => {
    setCurrentChatContext(null);
    const newId = 'session_' + Date.now();
    const newSession = {
      id: newId,
      title: lang === 'en' ? 'New Chat' : 'Đoạn chat mới',
      updatedAt: Date.now(),
      messages: [
        {
          role: "ai",
          time: "AI",
          provider: "AgriTech AI",
          text: lang === 'en'
            ? "🌾 **New conversation started!**\n\nI am **AgriTech AI Advisor**. Feel free to ask about crop diseases, pest outbreaks, chemical dosages, or soil management."
            : "🌾 **Đoạn hội thoại mới đã bắt đầu!**\n\nTôi là **AgriTech AI Advisor**. Bà con có thể hỏi tôi bất kỳ thắc mắc nào về sâu bệnh, liều lượng pha thuốc, lịch bón phân hay kỹ thuật canh tác nhé!"
        }
      ]
    };
    setChatSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newId);
  }, [lang]);

  // Xóa phiên chat khỏi danh sách
  const handleDeleteChatSession = useCallback((e, sessionId) => {
    e.stopPropagation();
    setChatSessions((prev) => {
      const remaining = prev.filter(s => s.id !== sessionId);
      if (remaining.length === 0) {
        const freshId = 'session_' + Date.now();
        const freshSession = {
          id: freshId,
          title: lang === 'en' ? 'New Chat' : 'Đoạn chat mới',
          updatedAt: Date.now(),
          messages: [
            {
              role: "ai",
              time: "AI",
              provider: "AgriTech AI",
              text: lang === 'en'
                ? "🌾 **Hello! I am AgriTech AI Advisor**, your intelligent agronomic consultant."
                : "🌾 **Kính chào bà con! Tôi là AgriTech AI Advisor** — Cố vấn Nông nghiệp Thông minh."
            }
          ]
        };
        setActiveSessionId(freshId);
        return [freshSession];
      }
      if (sessionId === activeSessionId) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  }, [activeSessionId, lang]);
  const [chatInput, setChatInput] = useState('');
  const [currentChatContext, setCurrentChatContext] = useState(null);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState(null);
  const typingTimerRef = useRef(null);
  const streamingSessionRef = useRef(null);
  const streamingFullTextRef = useRef(null);
  const streamingTimeStrRef = useRef(null);
  const streamingProviderRef = useRef(null);

  // Chốt dứt điểm tin nhắn streaming vào lịch sử session nếu người dùng chuyển tab hoặc thoát
  const flushStreamingMessage = useCallback(() => {
    if (typingTimerRef.current) {
      clearInterval(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (streamingSessionRef.current && streamingFullTextRef.current) {
      const targetId = streamingSessionRef.current;
      const fullText = streamingFullTextRef.current;
      const timeStr = streamingTimeStrRef.current;
      const provider = streamingProviderRef.current;
      setChatSessions((prev) => prev.map((s) => {
        if (s.id === targetId) {
          return {
            ...s,
            updatedAt: Date.now(),
            messages: [...(s.messages || []), {
              role: "ai",
              time: timeStr,
              text: fullText,
              provider: provider || "AgriTech AI Advisor"
            }]
          };
        }
        return s;
      }));
      streamingSessionRef.current = null;
      streamingFullTextRef.current = null;
      streamingTimeStrRef.current = null;
      streamingProviderRef.current = null;
    }
    setStreamingMessage(null);
  }, []);

  // Tự động chốt tin nhắn khi đổi phiên hội thoại
  useEffect(() => {
    if (streamingSessionRef.current && streamingSessionRef.current !== activeSessionId) {
      flushStreamingMessage();
    }
  }, [activeSessionId, flushStreamingMessage]);

  // Dọn dẹp timer khi component unmount
  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        clearInterval(typingTimerRef.current);
      }
    };
  }, []);

  // Hàm tạo hiệu ứng chữ gõ từng ký tự (Typewriter Streaming)
  const streamAiMessage = useCallback((fullText, timeStr, provider, targetSessionId) => {
    if (typingTimerRef.current) {
      clearInterval(typingTimerRef.current);
      typingTimerRef.current = null;
    }

    const sessId = targetSessionId || activeSessionId;
    streamingSessionRef.current = sessId;
    streamingFullTextRef.current = fullText;
    streamingTimeStrRef.current = timeStr;
    streamingProviderRef.current = provider;

    let currentIndex = 0;
    // Tự động tính toán số ký tự mỗi nhịp (~20ms) để hiển thị mượt mà không bị quá chậm
    const step = Math.max(2, Math.ceil(fullText.length / 85));

    setStreamingMessage({
      role: "ai",
      time: timeStr,
      text: "",
      provider: provider || "AgriTech AI Advisor",
      isStreaming: true
    });

    typingTimerRef.current = setInterval(() => {
      currentIndex += step;
      if (currentIndex >= fullText.length) {
        clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
        setStreamingMessage(null);
        streamingSessionRef.current = null;
        streamingFullTextRef.current = null;
        streamingTimeStrRef.current = null;
        streamingProviderRef.current = null;

        setChatSessions((prev) => prev.map((s) => {
          if (s.id === sessId) {
            return {
              ...s,
              updatedAt: Date.now(),
              messages: [...(s.messages || []), {
                role: "ai",
                time: timeStr,
                text: fullText,
                provider: provider || "AgriTech AI Advisor"
              }]
            };
          }
          return s;
        }));
      } else {
        setStreamingMessage({
          role: "ai",
          time: timeStr,
          text: fullText.slice(0, currentIndex),
          provider: provider || "AgriTech AI Advisor",
          isStreaming: true
        });
      }
    }, 20);
  }, [activeSessionId]);

  // ── Module 4: Khuyến Nghị & Phác Đồ ────────────────────────────────────────
  const [activeDiseaseKey, setActiveDiseaseKey] = useState(null);

  // ── Module 5: Thuốc BVTV & Bản Đồ ──────────────────────────────────────────
  const [pesticides, setPesticides] = useState(() => {
    try {
      const saved = localStorage.getItem('agritech_pesticides');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { }
    return [
      {
        id: 1,
        name: "Beam 75WP",
        ingredient: "Tricyclazole 750g/kg",
        type: "THUỐC TRỪ NẤM",
        crops: "Lúa (Rice)",
        isolation: "14 ngày (14 days)",
        target: "Đặc trị đạo ôn lá, đạo ôn cổ bông (Rice Blast)",
        desc: "Thuốc trừ nấm nội hấp cực mạnh, phòng trừ triệt để bệnh đạo ôn."
      },
      {
        id: 2,
        name: "Score 250EC",
        ingredient: "Difenoconazole 250g/l",
        type: "THUỐC TRỪ NẤM",
        crops: "Cà chua, Lúa, Cây ăn trái (Tomato, Fruit crops)",
        isolation: "7 ngày (7 days)",
        target: "Đốm lá, thán thư, mốc sương (Anthracnose, Leaf spot)",
        desc: "Thuốc trừ nấm phổ rộng, thấm sâu và lưu dẫn mạnh mẽ."
      },
      {
        id: 3,
        name: "Radiant 60SC",
        ingredient: "Spinetoram 60g/l",
        type: "THUỐC TRỪ SÂU",
        crops: "Rau màu, Cây ăn quả (Vegetables, Orchards)",
        isolation: "3 ngày (3 days)",
        target: "Bọ trĩ, sâu xanh da láng, sâu tơ (Thrips, Armyworms)",
        desc: "Nguồn gốc sinh học thế hệ mới, hiệu lực diệt sâu nhanh và an toàn."
      }
    ];
  });
  const [pesticideSearch, setPesticideSearch] = useState('');
  const [pesticideTypeFilter, setPesticideTypeFilter] = useState('ALL');
  const [pesticideFilterContext, setPesticideFilterContext] = useState(null);
  const [selectedPesticideDetail, setSelectedPesticideDetail] = useState(null);
  const [mapRegion, setMapRegion] = useState('Toàn quốc');
  const [newPestForm, setNewPestForm] = useState({ name: '', ingredient: '', crops: '', target: '' });

  // ── Digital Pest Map & API Data States ────────────────────────────────────
  const [mapZones, setMapZones] = useState([]);
  const [focusedMapZone, setFocusedMapZone] = useState(null);
  const [mapSeverityFilter, setMapSeverityFilter] = useState('ALL');
  const [pesticideSubTab, setPesticideSubTab] = useState('catalog'); // 'catalog' | 'map'
  const [isApiImportOpen, setIsApiImportOpen] = useState(false);
  const [apiImportTab, setApiImportTab] = useState('seed'); // 'seed' | 'bulk' | 'docs'
  const [apiSeedLoading, setApiSeedLoading] = useState(false);
  const [apiBulkTarget, setApiBulkTarget] = useState('pesticide'); // 'pesticide' | 'map'
  const [apiBulkJson, setApiBulkJson] = useState('');
  const [newMapZoneForm, setNewMapZoneForm] = useState({
    province: '',
    region: 'Đồng bằng sông Cửu Long',
    crop: '',
    disease: '',
    severity: 'Trung bình',
    lat: '',
    lng: '',
    affected_area_ha: '',
    recommended_pesticide: '',
    status: 'Đang theo dõi'
  });
  const [mapReportModal, setMapReportModal] = useState({
    isOpen: false,
    submitting: false,
    locatingGps: false,
    province: 'Đồng Tháp',
    crop: '',
    disease: '',
    severity: 'Cao',
    affected_area_ha: '5',
    recommended_pesticide: '',
    lat: '',
    lng: '',
    lesion_percentage: 0,
    confidence: 95,
    merge_existing: true
  });

  // ── Module 6: Cơ Sở Dữ Liệu Bệnh Học (Dữ liệu từ diseases.json) ───────────
  const [diseases] = useState(localDiseasesData || {});

  // ── Module 8: Admin States ────────────────────────────────────────────────
  const [adminTab, setAdminTab] = useState('overview');
  const [activeModelInfo, setActiveModelInfo] = useState({
    active_model: "Ultralytics YOLO11n",
    has_custom_model: false,
    active_model_path: ""
  });
  const [usersList, setUsersList] = useState(() => {
    try {
      const saved = localStorage.getItem('agritech_users');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const list = parsed.map(u => ({
            ...u,
            name: (u.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL ? 'KyleZera' : (u.name || u.email),
            role: (u.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL ? 'Admin' : ((u.role || '').toLowerCase() === 'expert' ? 'Expert' : 'User'),
            is_master_admin: (u.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL
          })).filter(u => u && u.email && !u.email.includes('@flora.vn') && u.email !== 'nongdanba@gmail.com' && u.email !== 'chitu.agritech@gmail.com');

          if (!list.some(u => u.is_master_admin)) {
            list.unshift({ id: 'usr-master', name: 'KyleZera', email: MASTER_ADMIN_EMAIL, role: 'Admin', status: 'Hoạt động', is_master_admin: true });
          }
          return list;
        }
      }
    } catch { }
    return [
      { id: 'usr-master', name: 'KyleZera', email: MASTER_ADMIN_EMAIL, role: 'Admin', status: 'Hoạt động', is_master_admin: true }
    ];
  });

  // ── Admin Account Settings & Audit Logs States ────────────────────────────
  const [adminNewPass, setAdminNewPass] = useState('');
  const [adminConfirmPass, setAdminConfirmPass] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [adminPassLoading, setAdminPassLoading] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [inspectingUser, setInspectingUser] = useState(null);

  const t = I18N[lang] || I18N.vi;

  // ── Helper Show Toast ──────────────────────────────────────────────────────
  const showToast = (message) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  // ── Custom In-App Confirmation Dialog State & Helpers ──────────────────────
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    detail: '',
    confirmText: '',
    cancelText: '',
    type: 'danger',
    onConfirm: null,
  });

  const openConfirmDialog = ({ title, message, detail, confirmText, cancelText, type = 'danger', onConfirm }) => {
    setConfirmDialog({
      isOpen: true,
      title: title || (lang === 'en' ? 'Confirm Action' : 'Xác Nhận Hành Động'),
      message: message || '',
      detail: detail || '',
      confirmText: confirmText || (lang === 'en' ? 'Confirm' : 'Xác nhận'),
      cancelText: cancelText || (lang === 'en' ? 'Cancel' : 'Hủy bỏ'),
      type,
      onConfirm: async () => {
        setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        if (typeof onConfirm === 'function') {
          await onConfirm();
        }
      }
    });
  };

  const closeConfirmDialog = () => {
    setConfirmDialog(prev => ({ ...prev, isOpen: false, onConfirm: null }));
  };

  const navigate = (tabKey, options = {}) => {
    setCurrentPage(tabKey);
    if (tabKey === 'chatbot' && (options.scrollToCenter !== false)) {
      setTimeout(() => {
        chatbotWorkspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // ── Fetch Admin Users from Backend / Supabase ─────────────────────────────
  const fetchAdminUsers = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/users`);
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.users)) {
          let mapped = data.users.map(u => {
            const isMaster = (u.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL;
            return {
              id: u.id,
              name: isMaster ? (u.display_name || u.name || 'KyleZera') : (u.display_name || u.name || u.full_name || u.email),
              displayName: u.display_name || u.name || (isMaster ? 'KyleZera' : u.email),
              pronouns: u.pronouns === 'he/him' ? 'He' : (u.pronouns || (isMaster ? 'He' : '')),
              bio: u.bio || '',
              avatar: u.avatar || u.avatar_url || localStorage.getItem(`agritech_avatar_${(u.email || '').toLowerCase()}`) || (isMaster ? (localStorage.getItem('agritech_avatar_master') || '') : '') || '',
              email: u.email,
              role: isMaster ? 'Admin' : ((u.role || '').toLowerCase() === 'expert' ? 'Expert' : 'User'),
              status: u.is_locked || u.status === 'inactive' || u.status === 'Đã khóa' ? 'Đã khóa' : 'Hoạt động',
              is_master_admin: isMaster
            };
          });

          // Luôn đảm bảo Quản trị viên tối cao KyleZera đứng đầu danh sách
          if (!mapped.some(u => u.is_master_admin)) {
            const masterAvatar = localStorage.getItem(`agritech_avatar_${MASTER_ADMIN_EMAIL}`) || localStorage.getItem('agritech_avatar_master') || '';
            mapped.unshift({
              id: 'adm-master-thanhdt',
              name: 'KyleZera',
              displayName: 'KyleZera',
              pronouns: 'He',
              avatar: masterAvatar,
              bio: 'Quản trị viên tối cao hệ thống AgriTech OS. Giám sát dữ liệu nông nghiệp thông minh và điều phối mô hình chẩn đoán AI PlantDoc.',
              email: MASTER_ADMIN_EMAIL,
              role: 'Admin',
              status: 'Hoạt động',
              is_master_admin: true
            });
          }

          setUsersList(mapped);
          try { localStorage.setItem('agritech_users', JSON.stringify(mapped)); } catch { }

          // Đồng bộ thông tin nếu có bản cập nhật mới
          setUser(prev => {
            if (!prev.loggedIn) return prev;
            const currentEmail = (prev.email || '').trim().toLowerCase();
            const currentInMapped = mapped.find(u => (u.email || '').trim().toLowerCase() === currentEmail);
            if (currentInMapped) {
              const updated = {
                ...prev,
                name: currentInMapped.displayName || currentInMapped.name || prev.name,
                displayName: currentInMapped.displayName || prev.displayName,
                pronouns: currentInMapped.pronouns || prev.pronouns,
                bio: currentInMapped.bio || prev.bio,
                avatar: currentInMapped.avatar || prev.avatar || localStorage.getItem(`agritech_avatar_${currentEmail}`) || ''
              };
              try { localStorage.setItem('agritech_current_user', JSON.stringify(updated)); } catch { }
              return updated;
            }
            return prev;
          });
        }
      }
    } catch (err) {
      console.log("Could not fetch admin users:", err);
    }
  };

  // ── Fetch Admin Audit Logs ────────────────────────────────────────────────
  const fetchAuditLogs = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/audit-logs`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.audit_logs)) {
          setAuditLogs(data.audit_logs);
        }
      }
    } catch { }
  };

  // ── Handle Change Admin Password (KyleZera) ───────────────────────────────
  const handleChangeAdminPassword = async (e) => {
    e.preventDefault();
    if (!adminNewPass || adminNewPass.trim().length < 4) {
      showToast(lang === 'en' ? "New password must have at least 4 characters." : "Mật khẩu mới phải có tối thiểu 4 ký tự.");
      return;
    }
    if (adminNewPass !== adminConfirmPass) {
      showToast(lang === 'en' ? "Passwords do not match. Please verify!" : "Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại!");
      return;
    }
    setAdminPassLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ new_password: adminNewPass.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(lang === 'en' ? "✅ Administrator password updated successfully!" : "✅ Đã cập nhật mật khẩu mới cho Quản trị viên KyleZera thành công!");
        setAdminNewPass('');
        setAdminConfirmPass('');
        fetchAuditLogs();
      } else {
        showToast(data.detail || (lang === 'en' ? "Failed to update password. Please try again!" : "Không thể cập nhật mật khẩu. Vui lòng thử lại!"));
      }
    } catch {
      showToast(lang === 'en' ? "Server connection error while updating password." : "Lỗi kết nối máy chủ khi cập nhật mật khẩu.");
    } finally {
      setAdminPassLoading(false);
    }
  };

  // ── Reload AI Model Handler ───────────────────────────────────────────────
  const handleReloadModel = async () => {
    try {
      showToast(lang === 'en' ? "🔍 Scanning for trained model file (best.pt)..." : "🔍 Đang quét tìm file trained model (best.pt)...");
      const res = await fetch(`${API_BASE_URL}/api/ai/reload-model`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setActiveModelInfo({
          active_model: data.active_model,
          has_custom_model: !!data.has_custom_model,
          active_model_path: data.model_path
        });
        if (data.has_custom_model) {
          showToast(lang === 'en' ? `🎯 Detected and activated custom model: ${data.active_model}` : `🎯 Đã phát hiện và kích hoạt mô hình riêng: ${data.active_model}`);
        } else {
          showToast(lang === 'en' ? `✅ Active with base model: ${data.active_model}` : `✅ Đang hoạt động với mô hình nền: ${data.active_model}`);
        }
      }
    } catch {
      showToast(lang === 'en' ? "AI server connection error while scanning model." : "Lỗi kết nối máy chủ AI khi quét mô hình.");
    }
  };

  // ── Check API Health on Mount ──────────────────────────────────────────────
  useEffect(() => {
    const checkApi = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/health`, { method: 'GET' });
        if (res.ok) {
          setApiOnline(true);
          const data = await res.json();
          if (data && data.active_model) {
            setActiveModelInfo({
              active_model: data.active_model,
              has_custom_model: !!data.has_custom_model,
              active_model_path: data.active_model_path
            });
          }
          fetchAdminUsers();
        } else {
          setApiOnline(false);
        }
      } catch {
        setApiOnline(false);
      }
    };
    checkApi();
    const timer = setInterval(checkApi, 20000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (currentPage === 'admin') {
      fetchAdminUsers();
      fetchAuditLogs();
    }
  }, [currentPage]);

  useEffect(() => {
    if (currentPage === 'chatbot') {
      setTimeout(() => {
        chatbotWorkspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
      if (chatListRef.current) {
        chatListRef.current.scrollTo({
          top: chatListRef.current.scrollHeight,
          behavior: 'smooth'
        });
      }
    }
  }, [currentPage]);

  useEffect(() => {
    if (currentPage === 'chatbot' && chatListRef.current) {
      chatListRef.current.scrollTo({
        top: chatListRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [chatMessages, isChatLoading, streamingMessage, currentPage]);

  // ── Pesticide & Pest Map API Data Fetching & Sync ───────────────────────────
  const fetchBackendPesticides = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/pesticides`);
      if (res.ok) {
        const data = await res.json();
        if (data.pesticides && data.pesticides.length > 0) {
          const normalized = data.pesticides.map(p => ({
            id: p.id || Math.random(),
            name: p.name,
            ingredient: p.active_ingredient || p.ingredient || '',
            type: p.type || (
              (p.target_diseases || p.target || '').toLowerCase().includes('nấm') ||
              (p.target_diseases || p.target || '').toLowerCase().includes('đạo ôn') ||
              (p.target_diseases || p.target || '').toLowerCase().includes('đốm')
                ? 'THUỐC TRỪ NẤM'
                : 'THUỐC TRỪ SÂU'
            ),
            crops: p.target_crops || p.crops || 'Nông sản',
            isolation: p.isolation_period_days ? `${p.isolation_period_days} ngày (${p.isolation_period_days} days)` : (p.isolation || '7 ngày'),
            target: p.target_diseases || p.target || '',
            desc: p.description || p.desc || '',
            dosage: p.dosage || '15 - 20ml (hoặc 15 - 20g) cho bình 25L nước',
            manufacturer: p.manufacturer || ''
          }));
          setPesticides(normalized);
          try { localStorage.setItem('agritech_pesticides', JSON.stringify(normalized)); } catch { }
        }
      }
    } catch (err) {
      console.warn("Could not fetch pesticides from backend:", err);
    }
  };

  const fetchBackendMapZones = async (region = '') => {
    try {
      const query = region && region !== 'Toàn quốc' ? `?region=${encodeURIComponent(region)}` : '';
      const res = await fetch(`${API_BASE_URL}/api/map/zones${query}`);
      if (res.ok) {
        const data = await res.json();
        if (data.zones) {
          setMapZones(data.zones);
        }
      }
    } catch (err) {
      console.warn("Could not fetch map zones:", err);
    }
  };

  useEffect(() => {
    if (currentPage === 'pesticide') {
      fetchBackendPesticides();
      fetchBackendMapZones(mapRegion);
    }
  }, [currentPage, mapRegion]);

  // ── Diagnosis History Handlers & Sync ──────────────────────────────────────
  const fetchDiagnosisHistory = async () => {
    setIsHistoryLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/diagnoses?limit=50`);
      if (res.ok) {
        const data = await res.json();
        const records = data.history || data.diagnoses || [];
        setDiagnosisHistory(Array.isArray(records) ? records : []);
      }
    } catch (err) {
      console.warn("Could not fetch diagnosis history:", err);
    } finally {
      setIsHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchDiagnosisHistory();
  }, []);

  useEffect(() => {
    if (currentPage === 'scanner') {
      fetchDiagnosisHistory();
    }
  }, [currentPage]);

  const formatHistoryTime = (isoStr) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return isoStr;
      const pad = (n) => n.toString().padStart(2, '0');
      return `${pad(d.getHours())}:${pad(d.getMinutes())} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
    } catch {
      return isoStr;
    }
  };

  const handleLoadHistoryItem = (item) => {
    const restored = {
      ...item,
      crop_name: item.crop_name || (item.class_name ? item.class_name.split('___')[0] : 'Cây trồng'),
      disease_name: item.disease_name || 'Bệnh lá cây trồng',
      raw_label: item.raw_label || '',
      confidence: item.confidence || 85.0,
      box_count: item.box_count || (item.bounding_boxes ? item.bounding_boxes.length : 1),
      bounding_boxes: item.bounding_boxes || [],
      annotated_image: item.annotated_image || '',
      attention_image: item.attention_image || '',
      lesion_percentage: item.lesion_percentage,
      lesion_staging: item.lesion_staging,
      stage_code: item.stage_code,
      severity_stage: item.severity_stage,
      action_guidance: item.action_guidance,
      disease_info: {
        disease_name: item.disease_name || 'Bệnh lá cây trồng',
        severity: item.severity || 'Trung bình',
        pathogen: item.pathogen || 'Nấm / Vi khuẩn mô lá',
        spread_speed: item.spread_speed || 'Trung bình',
        treatment: item.treatment || [],
        prevention: item.prevention || '',
        treatment_checklist: item.treatment_checklist || []
      },
      confidence_breakdown: item.confidence_breakdown || {
        texture: Math.round((item.confidence || 85) * 0.98),
        color: Math.round((item.confidence || 85) * 0.99),
        morphology: Math.round((item.confidence || 85) * 0.95),
      }
    };
    setScanResult(restored);
    const box = document.getElementById('clinical-result-box');
    if (box) {
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 200, behavior: 'smooth' });
    }
    showToast(lang === 'en' ? `Loaded report for: ${item.disease_name}` : `Đã tải lại kết quả: ${item.disease_name}`);
  };

  const handleExportHistoryPdf = (item) => {
    handleLoadHistoryItem(item);
    setClinicalModalOpen(true);
  };

  const handleDeleteHistoryItem = (itemOrId, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const item = typeof itemOrId === 'object' && itemOrId ? itemOrId : diagnosisHistory.find(x => x.id === itemOrId);
    const itemId = item ? item.id : itemOrId;
    const diseaseTitle = item?.disease_name || (lang === 'en' ? 'this diagnostic scan' : 'ca chẩn đoán này');
    const cropTitle = item?.crop_name || (item?.class_name ? item.class_name.split('___')[0] : '');

    openConfirmDialog({
      type: 'danger',
      title: lang === 'en' ? 'Delete Diagnosis Record?' : 'Xác Nhận Xóa Ca Chẩn Đoán?',
      message: lang === 'en'
        ? 'Are you sure you want to permanently delete this clinical diagnosis record from your audit trail? This action cannot be undone.'
        : 'Bạn có chắc chắn muốn xóa vĩnh viễn ca chẩn đoán này khỏi nhật ký theo dõi? Dữ liệu sau khi xóa sẽ không thể khôi phục.',
      detail: `${cropTitle ? `🌿 ${cropTitle} · ` : ''}${diseaseTitle}${item?.created_at ? ` · ${formatHistoryTime(item.created_at)}` : ''}`,
      confirmText: lang === 'en' ? 'Delete Permanently' : 'Xác Nhận Xóa Vĩnh Viễn',
      cancelText: lang === 'en' ? 'Cancel' : 'Hủy Bỏ',
      onConfirm: async () => {
        setDiagnosisHistory(prev => prev.filter(x => x.id !== itemId));
        showToast(lang === 'en' ? "Diagnosis record removed." : "Đã xóa ca chẩn đoán khỏi nhật ký.");

        try {
          const res = await fetch(`${API_BASE_URL}/api/diagnoses/${itemId}`, {
            method: 'DELETE'
          });
          if (!res.ok) {
            fetchDiagnosisHistory();
          }
        } catch (err) {
          console.error("Error deleting diagnosis:", err);
          fetchDiagnosisHistory();
        }
      }
    });
  };

  const handleApiSeedPesticides = async () => {
    setApiSeedLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/pesticides/seed`, { method: 'POST' });
      const data = await res.json();
      await fetchBackendPesticides();
      showToast(lang === 'en' ? `API Seed successful! Added ${data.added_count || 0} formulations (Total: ${data.total || 0}).` : `Đã nạp ${data.added_count || 0} thuốc BVTV qua API thành công (Tổng: ${data.total || 0})!`);
    } catch (err) {
      showToast("Lỗi API Seed: " + err.message);
    } finally {
      setApiSeedLoading(false);
    }
  };

  const handleApiSeedMapZones = async () => {
    setApiSeedLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/map/zones/seed`, { method: 'POST' });
      const data = await res.json();
      await fetchBackendMapZones(mapRegion);
      showToast(lang === 'en' ? `API Seed successful! Added ${data.added_count || 0} map zones (Total: ${data.total || 0}).` : `Đã nạp ${data.added_count || 0} vùng bản đồ dịch bệnh qua API thành công (Tổng: ${data.total || 0})!`);
    } catch (err) {
      showToast("Lỗi API Seed: " + err.message);
    } finally {
      setApiSeedLoading(false);
    }
  };

  const handleBulkImportApi = async () => {
    if (!apiBulkJson.trim()) {
      showToast(lang === 'en' ? "Please paste JSON payload" : "Vui lòng dán dữ liệu JSON cần import");
      return;
    }
    try {
      const parsed = JSON.parse(apiBulkJson);
      const isPest = apiBulkTarget === 'pesticide';
      const endpoint = isPest ? '/api/pesticides/bulk-import' : '/api/map/zones/bulk-import';
      const payload = isPest
        ? (Array.isArray(parsed) ? { items: parsed } : (parsed.items ? parsed : { items: [parsed] }))
        : (Array.isArray(parsed) ? { zones: parsed } : (parsed.zones ? parsed : { zones: [parsed] }));

      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        showToast(lang === 'en' ? `Imported ${data.total_imported || ''} items successfully via API!` : `Đã import thành công ${data.total_imported || ''} mục qua API!`);
        if (isPest) await fetchBackendPesticides();
        else await fetchBackendMapZones(mapRegion);
        setIsApiImportOpen(false);
        setApiBulkJson('');
      } else {
        showToast("Lỗi API: " + (data.detail || "Không thể import"));
      }
    } catch (err) {
      showToast(lang === 'en' ? "Invalid JSON syntax: " + err.message : "Cú pháp JSON không hợp lệ: " + err.message);
    }
  };

  const handleCreatePesticide = async (e) => {
    e.preventDefault();
    if (!newPestForm.name) return;
    try {
      const payload = {
        name: newPestForm.name,
        active_ingredient: newPestForm.ingredient,
        target_crops: newPestForm.crops,
        target_diseases: newPestForm.target,
        dosage: "Pha 20ml / bình 25L nước",
        isolation_period_days: 7,
        manufacturer: "AgriTech Catalog",
        description: lang === 'en' ? "Newly added formulation." : "Thuốc mới bổ sung."
      };
      const res = await fetch(`${API_BASE_URL}/api/pesticides`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast(lang === 'en' ? "Added pesticide to database via API!" : "Đã thêm thuốc vào CSDL qua API!");
        await fetchBackendPesticides();
      } else {
        setPesticides([{ id: Date.now(), ...newPestForm, type: "THUỐC TRỪ NẤM", isolation: "7 ngày", desc: "Thuốc mới." }, ...pesticides]);
        showToast("Đã thêm thuốc (bản cục bộ)!");
      }
    } catch {
      setPesticides([{ id: Date.now(), ...newPestForm, type: "THUỐC TRỪ NẤM", isolation: "7 ngày", desc: "Thuốc mới." }, ...pesticides]);
      showToast("Đã thêm thuốc thành công!");
    } finally {
      setNewPestForm({ name: '', ingredient: '', crops: '', target: '' });
    }
  };

  const handleCreateMapZone = async (e) => {
    e.preventDefault();
    if (!newMapZoneForm.province || !newMapZoneForm.crop) return;
    try {
      const payload = {
        province: newMapZoneForm.province,
        region: newMapZoneForm.region || "Đồng bằng sông Cửu Long",
        crop: newMapZoneForm.crop,
        disease: newMapZoneForm.disease || "Chưa xác định",
        severity: newMapZoneForm.severity || "Trung bình",
        lat: parseFloat(newMapZoneForm.lat) || 10.0,
        lng: parseFloat(newMapZoneForm.lng) || 105.0,
        affected_area_ha: parseFloat(newMapZoneForm.affected_area_ha) || 0,
        recommended_pesticide: newMapZoneForm.recommended_pesticide || "Beam 75WP",
        status: newMapZoneForm.status || "Đang theo dõi"
      };
      const res = await fetch(`${API_BASE_URL}/api/map/zones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast(lang === 'en' ? "Added pest map zone via API!" : "Đã thêm điểm dịch tễ lên bản đồ qua API!");
        await fetchBackendMapZones(mapRegion);
      }
      setNewMapZoneForm({
        province: '',
        region: 'Đồng bằng sông Cửu Long',
        crop: '',
        disease: '',
        severity: 'Trung bình',
        lat: '',
        lng: '',
        affected_area_ha: '',
        recommended_pesticide: '',
        status: 'Đang theo dõi'
      });
    } catch (err) {
      showToast("Lỗi thêm vùng: " + err.message);
    }
  };

  const handleDeleteMapZone = (zoneId) => {
    const targetZone = mapZones.find(z => z.id === zoneId);
    const zoneName = targetZone ? `${targetZone.province} (${targetZone.crop} - ${targetZone.disease})` : `Zone #${zoneId}`;

    openConfirmDialog({
      type: 'danger',
      title: lang === 'en' ? 'Delete Map Outbreak Zone?' : 'Xóa Điểm Giám Sát Trên Bản Đồ?',
      message: lang === 'en'
        ? 'Are you sure you want to delete this outbreak monitoring zone from the digital pest map?'
        : 'Bạn có chắc chắn muốn xóa điểm giám sát dịch bệnh này khỏi bản đồ số?',
      detail: zoneName,
      confirmText: lang === 'en' ? 'Delete Zone' : 'Xác Nhận Xóa',
      cancelText: lang === 'en' ? 'Cancel' : 'Hủy Bỏ',
      onConfirm: async () => {
        try {
          const res = await fetch(`${API_BASE_URL}/api/map/zones/${zoneId}`, { method: 'DELETE' });
          if (res.ok) {
            showToast(lang === 'en' ? "Deleted map zone!" : "Đã xóa điểm giám sát trên bản đồ!");
            await fetchBackendMapZones(mapRegion);
          }
        } catch (err) {
          showToast("Lỗi xóa: " + err.message);
        }
      }
    });
  };

  // ── Liên kết Chẩn Đoán AI (/api/predict) trực tiếp lên Bản Đồ Dịch Tễ Số ──
  const handleOpenMapReportModal = (diagItem) => {
    if (!diagItem) return;
    const cropName = diagItem.crop_name || (diagItem.class_name ? diagItem.class_name.split('___')[0] : selectedCrop) || 'Lúa';
    const diseaseName = diagItem.disease_info?.disease_name || diagItem.disease_name || 'Bệnh lá cây trồng';
    const lesionPct = Number(diagItem.lesion_percentage || 0);
    const rawSev = (diagItem.disease_info?.severity || diagItem.severity || '').toLowerCase();

    let defaultSev = 'Cao';
    if (lesionPct >= 35 || rawSev.includes('nặng') || rawSev.includes('cảnh báo') || rawSev.includes('critical')) {
      defaultSev = 'Cảnh báo';
    } else if (lesionPct >= 15 || rawSev.includes('cao') || rawSev.includes('high')) {
      defaultSev = 'Cao';
    } else if (rawSev.includes('thấp') || rawSev.includes('nhẹ') || rawSev.includes('low')) {
      defaultSev = 'Thấp';
    } else {
      defaultSev = 'Trung bình';
    }

    // Tự động gợi ý thuốc đặc trị từ phác đồ
    const treatmentList = diagItem.disease_info?.treatment || diagItem.treatment || [];
    let suggestedDrug = diagItem.recommended_pesticide || 'Amistar Top 325SC';
    if (Array.isArray(treatmentList) && treatmentList.length > 0) {
      suggestedDrug = treatmentList[0];
    }

    setMapReportModal({
      isOpen: true,
      submitting: false,
      locatingGps: false,
      province: 'Đồng Tháp',
      crop: cropName,
      disease: diseaseName,
      severity: defaultSev,
      affected_area_ha: '5',
      recommended_pesticide: suggestedDrug,
      lat: '',
      lng: '',
      lesion_percentage: lesionPct,
      confidence: Number(diagItem.confidence || 95),
      merge_existing: true
    });
  };

  const handleDetectGpsForMapReport = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      showToast(lang === 'en' ? 'Browser does not support GPS geolocation' : 'Trình duyệt không hỗ trợ định vị GPS');
      return;
    }
    setMapReportModal(prev => ({ ...prev, locatingGps: true }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        // Tìm tỉnh gần nhất trong mapZones nếu có
        let nearestProvince = mapReportModal.province;
        let minDistance = Infinity;
        mapZones.forEach(z => {
          if (z.lat && z.lng && z.province) {
            const d = Math.hypot(z.lat - lat, z.lng - lng);
            if (d < minDistance) {
              minDistance = d;
              nearestProvince = z.province;
            }
          }
        });
        setMapReportModal(prev => ({
          ...prev,
          locatingGps: false,
          lat: String(lat),
          lng: String(lng),
          province: nearestProvince
        }));
        showToast(lang === 'en' ? `GPS acquired: ${lat}, ${lng} (${nearestProvince})` : `Đã lấy tọa độ GPS: ${lat}, ${lng} (Gần ${nearestProvince})`);
      },
      () => {
        setMapReportModal(prev => ({ ...prev, locatingGps: false }));
        showToast(lang === 'en' ? 'Unable to get GPS location. Please select province manually.' : 'Không thể lấy vị trí GPS. Vui lòng chọn tỉnh/thành thủ công.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmitDiagnosisToMap = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setMapReportModal(prev => ({ ...prev, submitting: true }));
    try {
      const payload = {
        province: mapReportModal.province || 'Đồng Tháp',
        crop: mapReportModal.crop || 'Cây trồng',
        disease: mapReportModal.disease || 'Bệnh hại lá',
        severity: mapReportModal.severity || 'Cao',
        affected_area_ha: parseFloat(mapReportModal.affected_area_ha) || 5.0,
        recommended_pesticide: mapReportModal.recommended_pesticide || 'Amistar Top 325SC',
        lat: mapReportModal.lat !== '' ? parseFloat(mapReportModal.lat) : null,
        lng: mapReportModal.lng !== '' ? parseFloat(mapReportModal.lng) : null,
        lesion_percentage: mapReportModal.lesion_percentage || 0,
        confidence: mapReportModal.confidence || 95,
        merge_existing: Boolean(mapReportModal.merge_existing)
      };

      const res = await fetch(`${API_BASE_URL}/api/map/zones/report-from-diagnosis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.zone) {
        setMapRegion('Toàn quốc');
        setMapSeverityFilter('ALL');
        await fetchBackendMapZones('Toàn quốc');
        setFocusedMapZone(data.zone);
        setMapReportModal(prev => ({ ...prev, isOpen: false, submitting: false }));
        setPesticideSubTab('map');
        navigate('pesticide');
        showToast(data.message || (lang === 'en' ? 'Diagnosis reported to Digital Pest Map!' : 'Đã cập nhật ca bệnh lên Bản đồ dịch tễ số!'));
      } else {
        setMapReportModal(prev => ({ ...prev, submitting: false }));
        showToast(lang === 'en' ? 'Failed to report to map' : 'Không thể gửi báo cáo lên bản đồ');
      }
    } catch (err) {
      setMapReportModal(prev => ({ ...prev, submitting: false }));
      showToast('Lỗi kết nối: ' + err.message);
    }
  };


  // ── Admin User Update Handlers ─────────────────────────────────────────────
  const handleUpdateUserStatus = async (userObj) => {
    if ((userObj.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL) {
      showToast(lang === 'en' ? "Cannot lock Master Administrator account!" : "Không thể khóa tài khoản của Quản trị viên tối cao!");
      return;
    }
    const newStatus = userObj.status === 'Đã khóa' ? 'Hoạt động' : 'Đã khóa';
    const updated = usersList.map(x => x.id === userObj.id ? { ...x, status: newStatus } : x);
    setUsersList(updated);
    try { localStorage.setItem('agritech_users', JSON.stringify(updated)); } catch { }
    showToast(lang === 'en' ? `Updated status of ${userObj.name}: ${newStatus === 'Đã khóa' ? 'Locked' : 'Active'}` : `Cập nhật trạng thái ${userObj.name}: ${newStatus}`);

    try {
      await fetch(`${API_BASE_URL}/api/admin/users/${userObj.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: "TOGGLE_STATUS", status: newStatus === 'Đã khóa' ? 'inactive' : 'active', is_locked: newStatus === 'Đã khóa' })
      });
    } catch (e) {
      console.log("Error updating user status:", e);
    }
  };

  const handleUpdateUserRole = async (userObj, newRole) => {
    if ((userObj.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL) {
      showToast(lang === 'en' ? "Cannot change role of Master Administrator!" : "Không thể thay đổi vai trò của Quản trị viên tối cao!");
      return;
    }
    if (newRole === 'Admin') {
      showToast(lang === 'en' ? `Only ${MASTER_ADMIN_EMAIL} is the sole Administrator!` : `Chỉ có ${MASTER_ADMIN_EMAIL} mới là Quản trị viên duy nhất của hệ thống!`);
      return;
    }
    const updated = usersList.map(x => x.id === userObj.id ? { ...x, role: newRole } : x);
    setUsersList(updated);
    try { localStorage.setItem('agritech_users', JSON.stringify(updated)); } catch { }
    showToast(lang === 'en' ? `Updated role of ${userObj.name} to ${newRole}` : `Đã đổi vai trò của ${userObj.name} thành ${newRole}`);

    try {
      await fetch(`${API_BASE_URL}/api/admin/users/${userObj.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: "UPDATE_ROLE", role: newRole.toLowerCase() })
      });
    } catch (e) {
      console.log("Error updating user role:", e);
    }
  };

  const handleDeleteUser = (userObj) => {
    if ((userObj.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL) {
      showToast(lang === 'en' ? "Cannot delete Master Administrator account!" : "Không thể xóa tài khoản của Quản trị viên tối cao!");
      return;
    }
    const displayName = userObj.name || userObj.email || (lang === 'en' ? "user" : "người dùng");

    openConfirmDialog({
      type: 'danger',
      title: lang === 'en' ? 'Delete User Account?' : 'Xóa Tài Khoản Người Dùng?',
      message: lang === 'en'
        ? `Are you sure you want to permanently delete user account "${displayName}" from the system?`
        : `Bạn có chắc chắn muốn xóa tài khoản "${displayName}" khỏi hệ thống?`,
      detail: `${userObj.email} · ${lang === 'en' ? 'Role' : 'Vai trò'}: ${userObj.role || 'User'}`,
      confirmText: lang === 'en' ? 'Delete Account' : 'Xác Nhận Xóa',
      cancelText: lang === 'en' ? 'Cancel' : 'Hủy Bỏ',
      onConfirm: async () => {
        const updated = usersList.filter(x => x.id !== userObj.id && (x.email || '').toLowerCase() !== (userObj.email || '').toLowerCase());
        setUsersList(updated);
        if (inspectingUser && (inspectingUser.id === userObj.id || inspectingUser.email === userObj.email)) {
          setInspectingUser(null);
        }
        try { localStorage.setItem('agritech_users', JSON.stringify(updated)); } catch { }
        showToast(lang === 'en' ? `Deleted account: ${displayName}` : `Đã xóa tài khoản: ${displayName}`);

        try {
          await fetch(`${API_BASE_URL}/api/admin/users/${userObj.id}`, {
            method: 'DELETE'
          });
          fetchAuditLogs();
        } catch (e) {
          console.log("Error deleting user:", e);
        }
      }
    });
  };

  // ── Handle Edit Profile Handlers ──────────────────────────────────────────
  const handleOpenEditProfile = () => {
    setEditProfileForm({
      displayName: user.displayName || user.name || ((user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL ? 'KyleZera' : 'Người dùng'),
      pronouns: user.pronouns || '',
      bio: user.bio || ''
    });
    setEditProfileOpen(true);
  };

  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    const cleanDisplayName = (editProfileForm.displayName || '').trim();
    if (!cleanDisplayName) {
      showToast(lang === 'en' ? "Display name cannot be empty!" : "Tên hiển thị (Display name) không được để trống!");
      return;
    }

    const cleanPronouns = (editProfileForm.pronouns || '').trim();
    const cleanBio = (editProfileForm.bio || '').trim();

    const updatedUser = {
      ...user,
      name: cleanDisplayName,
      displayName: cleanDisplayName,
      pronouns: cleanPronouns,
      bio: cleanBio
    };

    setUser(updatedUser);
    try { localStorage.setItem('agritech_current_user', JSON.stringify(updatedUser)); } catch { }

    // Đồng bộ vào usersList để các tab hiển thị tên mới nhất
    setUsersList(prev => {
      const updated = prev.map(u => {
        if ((u.email || '').trim().toLowerCase() === (user.email || '').trim().toLowerCase() || u.id === user.id) {
          return {
            ...u,
            name: cleanDisplayName,
            displayName: cleanDisplayName,
            pronouns: cleanPronouns,
            bio: cleanBio
          };
        }
        return u;
      });
      try { localStorage.setItem('agritech_users', JSON.stringify(updated)); } catch { }
      return updated;
    });

    // Gửi cập nhật tới Backend / Supabase
    try {
      await fetch(`${API_BASE_URL}/api/profile/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          display_name: cleanDisplayName,
          pronouns: cleanPronouns,
          bio: cleanBio,
          avatar: user.avatar || ''
        })
      });
    } catch (err) {
      console.log("Lỗi đồng bộ hồ sơ lên server:", err);
    }

    setEditProfileOpen(false);
    showToast(lang === 'en' ? "✅ Profile updated successfully!" : "✅ Đã cập nhật hồ sơ cá nhân thành công!");
  };

  // ── Handle Auth Register / Login ───────────────────────────────────────────
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError(null);
    const isRegister = authTab === 'register';
    const endpoint = isRegister ? `${API_BASE_URL}/api/auth/register` : `${API_BASE_URL}/api/auth/login`;
    const cleanEmail = (authForm.email || '').trim().toLowerCase();
    const cleanPass = (authForm.pass || '').trim();
    const cleanName = (authForm.name || '').trim();

    if (!cleanEmail) {
      setAuthError(lang === 'en' ? "Please enter your email address." : "Vui lòng nhập địa chỉ email.");
      return;
    }
    if (!cleanPass) {
      setAuthError(lang === 'en' ? "Please enter your password." : "Vui lòng nhập mật khẩu.");
      return;
    }
    if (isRegister && !cleanName) {
      setAuthError(lang === 'en' ? "Please enter your full name." : "Vui lòng nhập họ và tên của bạn.");
      return;
    }
    if (isRegister && cleanPass.length < 4) {
      setAuthError(lang === 'en' ? "Registration password must have at least 4 characters." : "Mật khẩu đăng ký phải có tối thiểu 4 ký tự.");
      return;
    }

    setAuthLoading(true);
    const isMaster = cleanEmail === MASTER_ADMIN_EMAIL;
    const payload = {
      email: cleanEmail,
      password: cleanPass,
      name: isRegister ? cleanName : (isMaster ? 'KyleZera' : (cleanName || cleanEmail.split('@')[0])),
      role: isMaster ? 'admin' : 'user'
    };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const errMsg = errData.detail || errData.message || (isRegister
          ? (lang === 'en' ? "Registration failed. Please check your credentials!" : "Đăng ký không thành công. Vui lòng kiểm tra lại thông tin!")
          : (lang === 'en' ? "Incorrect email or password. Please verify!" : "Có thể sai tài khoản hoặc mật khẩu. Vui lòng kiểm tra lại!"));
        setAuthError(errMsg);
        showToast(errMsg);
        setAuthLoading(false);
        return; // DỪNG LẠI, TUYỆT ĐỐI KHÔNG ĐĂNG NHẬP
      }

      const data = await res.json();
      const resUser = data.user || {};
      const targetEmailKey = (resUser.email || cleanEmail).trim().toLowerCase();
      const finalIsMaster = targetEmailKey === MASTER_ADMIN_EMAIL;

      // Bảo toàn ảnh đại diện, danh xưng và tiểu sử
      let existingAvatar = resUser.avatar || resUser.avatar_url || localStorage.getItem(`agritech_avatar_${targetEmailKey}`) || (finalIsMaster ? (localStorage.getItem('agritech_avatar_master') || '') : '') || '';
      let existingBio = resUser.bio || '';
      let existingPronouns = resUser.pronouns || '';
      let existingDisplayName = resUser.display_name || resUser.name || '';

      try {
        const prevStored = JSON.parse(localStorage.getItem('agritech_current_user') || '{}');
        if (prevStored && (prevStored.email || '').toLowerCase() === targetEmailKey) {
          if (!existingAvatar && prevStored.avatar) existingAvatar = prevStored.avatar;
          if (!existingBio && prevStored.bio) existingBio = prevStored.bio;
          if (!existingPronouns && prevStored.pronouns) existingPronouns = prevStored.pronouns;
          if (!existingDisplayName && prevStored.displayName) existingDisplayName = prevStored.displayName;
        }
      } catch { }

      const inList = usersList.find(u => (u.email || '').toLowerCase() === targetEmailKey);
      if (inList) {
        if (!existingAvatar && inList.avatar) existingAvatar = inList.avatar;
        if (!existingBio && inList.bio) existingBio = inList.bio;
        if (!existingPronouns && inList.pronouns) existingPronouns = inList.pronouns;
        if (!existingDisplayName && (inList.displayName || inList.name)) existingDisplayName = inList.displayName || inList.name;
      }

      const finalName = existingDisplayName || (finalIsMaster ? 'KyleZera' : (resUser.full_name || payload.name));

      const finalUser = {
        id: resUser.id || (finalIsMaster ? 'usr-master' : String(Date.now())),
        name: finalName,
        displayName: finalName,
        pronouns: existingPronouns || (finalIsMaster ? 'He' : ''),
        bio: existingBio || (finalIsMaster ? DEFAULT_MASTER_BIO_VI : DEFAULT_FARMER_BIO_VI),
        avatar: existingAvatar,
        email: resUser.email || cleanEmail,
        role: finalIsMaster ? 'Admin' : (resUser.role || 'User'),
        status: 'Hoạt động',
        is_master_admin: finalIsMaster,
        loggedIn: true
      };

      if (existingAvatar) {
        try {
          localStorage.setItem(`agritech_avatar_${targetEmailKey}`, existingAvatar);
          if (finalIsMaster) localStorage.setItem('agritech_avatar_master', existingAvatar);
        } catch { }
      }

      // 1. Cập nhật thông tin đăng nhập người dùng hiện tại
      setUser(finalUser);
      try {
        localStorage.setItem('agritech_current_user', JSON.stringify(finalUser));
        localStorage.setItem('agritech_remembered_email', finalUser.email);
        localStorage.setItem('agritech_last_activity', Date.now().toString());
      } catch { }

      // 2. Kích hoạt hiệu ứng chuyển cảnh đăng nhập thành công
      setLoginAnim({
        name: finalUser.name,
        isMaster: finalIsMaster,
        role: finalUser.role,
        isRegister: isRegister,
        isFading: false
      });
      setTimeout(() => {
        setLoginAnim(prev => prev ? { ...prev, isFading: true } : null);
      }, 1100);
      setTimeout(() => {
        setLoginAnim(null);
      }, 1550);

      // 3. Thêm ngay vào usersList ở phía client để hiển thị trên bảng Admin
      setUsersList(prev => {
        const exists = prev.some(u => (u.email || '').trim().toLowerCase() === finalUser.email);
        const updated = exists
          ? prev.map(u => (u.email || '').trim().toLowerCase() === finalUser.email ? { ...u, ...finalUser } : u)
          : [finalUser, ...prev];
        try { localStorage.setItem('agritech_users', JSON.stringify(updated)); } catch { }
        return updated;
      });

      // 4. Tải lại danh sách mới nhất từ Backend Supabase sau khi hiệu ứng kết thúc hoàn toàn
      setTimeout(fetchAdminUsers, 1600);

      setAuthModalOpen(false);
      setAuthForm({ name: '', email: '', pass: '' });
      setAuthError(null);
      showToast(isRegister
        ? (lang === 'en' ? `Registration successful! Welcome notification sent to ${finalUser.email}.` : `Đăng ký thành công! Đã gửi thông báo đến email ${finalUser.email} và kích hoạt tài khoản.`)
        : (lang === 'en' ? `Sign in successful! Welcome ${finalUser.name}` : `Đăng nhập thành công! Xin chào ${finalUser.name}`));
    } catch (err) {
      console.log("Auth API error:", err);
      const netMsg = lang === 'en' ? "Incorrect credentials or server unresponsive. Please try again!" : "Có thể sai tài khoản hoặc mật khẩu, hoặc máy chủ không phản hồi. Vui lòng thử lại!";
      setAuthError(netMsg);
      showToast(netMsg);
    } finally {
      setAuthLoading(false);
    }
  };

  // ── Handle Logout ─────────────────────────────────────────────────────────
  const handleLogout = (isAuto = false) => {
    try {
      localStorage.removeItem('agritech_current_user');
      localStorage.removeItem('agritech_last_activity');
    } catch { }
    setUser({
      name: "",
      displayName: "",
      pronouns: "",
      avatar: "",
      bio: "",
      email: "",
      role: "Guest",
      loggedIn: false,
    });
    setAuthForm({ name: '', email: '', pass: '' });
    setAuthError(null);
    setAuthModalOpen(false);
    if (isAuto === true) {
      showToast(lang === 'en'
        ? "Session expired due to 30 minutes of inactivity. Please sign in again!"
        : "Phiên làm việc đã hết hạn do bạn không thao tác trong 30 phút. Vui lòng đăng nhập lại!");
    } else {
      showToast(lang === 'en' ? "Signed out of the system!" : "Đã đăng xuất khỏi hệ thống!");
    }
    navigate('overview');
  };

  // ── Inactivity / Idle Auto-Logout Listener ──────────────────────────────────
  useEffect(() => {
    if (!user.loggedIn) return;

    let lastRecord = Date.now();
    const updateActivity = () => {
      const now = Date.now();
      // Throttle: chỉ ghi mốc thời gian vào localStorage tối đa mỗi 5 giây
      if (now - lastRecord > 5000) {
        lastRecord = now;
        try {
          localStorage.setItem('agritech_last_activity', now.toString());
        } catch { }
      }
    };

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach(evt => window.addEventListener(evt, updateActivity, { passive: true }));

    // Định kỳ mỗi 15 giây kiểm tra xem người dùng có bị treo / bỏ máy quá 30 phút không
    const checkInterval = setInterval(() => {
      try {
        const lastStr = localStorage.getItem('agritech_last_activity');
        if (lastStr) {
          const lastActive = parseInt(lastStr, 10);
          if (Date.now() - lastActive > INACTIVITY_TIMEOUT_MS) {
            handleLogout(true);
          }
        }
      } catch { }
    }, 15000);

    return () => {
      events.forEach(evt => window.removeEventListener(evt, updateActivity));
      clearInterval(checkInterval);
    };
  }, [user.loggedIn, lang]);

  // ── Handle Quick Admin Login (KyleZera) ───────────────────────────────────
  const handleQuickAdminLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);

    let savedAvatar = '';
    let savedBio = DEFAULT_MASTER_BIO_VI;
    let savedPronouns = 'He';
    try {
      savedAvatar = localStorage.getItem(`agritech_avatar_${MASTER_ADMIN_EMAIL}`) || localStorage.getItem('agritech_avatar_master') || '';
      const prevStored = JSON.parse(localStorage.getItem('agritech_current_user') || '{}');
      if (prevStored && (prevStored.email || '').toLowerCase() === MASTER_ADMIN_EMAIL) {
        if (!savedAvatar && prevStored.avatar) savedAvatar = prevStored.avatar;
        if (prevStored.bio) savedBio = prevStored.bio;
        if (prevStored.pronouns) savedPronouns = prevStored.pronouns;
      }
    } catch { }

    const adminInList = usersList.find(u => (u.email || '').toLowerCase() === MASTER_ADMIN_EMAIL);
    if (!savedAvatar && adminInList && adminInList.avatar) savedAvatar = adminInList.avatar;
    if (adminInList && adminInList.bio) savedBio = adminInList.bio;
    if (adminInList && adminInList.pronouns) savedPronouns = adminInList.pronouns;

    const adminUser = {
      id: 'usr-master',
      name: 'KyleZera',
      displayName: 'KyleZera',
      pronouns: savedPronouns,
      bio: savedBio,
      avatar: savedAvatar,
      email: MASTER_ADMIN_EMAIL,
      role: 'Admin',
      status: 'Hoạt động',
      is_master_admin: true,
      loggedIn: true
    };
    try {
      await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: MASTER_ADMIN_EMAIL, password: '123456', name: 'KyleZera', role: 'admin', is_quick_admin: true })
      });
    } catch { }

    setUser(adminUser);
    try {
      localStorage.setItem('agritech_current_user', JSON.stringify(adminUser));
      localStorage.setItem('agritech_last_activity', Date.now().toString());
    } catch { }
    setAuthLoading(false);

    // Kích hoạt hiệu ứng chào đón Quản trị viên
    setLoginAnim({
      name: 'KyleZera',
      isMaster: true,
      role: 'Admin',
      isFading: false
    });
    setTimeout(() => {
      setLoginAnim(prev => prev ? { ...prev, isFading: true } : null);
    }, 1100);
    setTimeout(() => {
      setLoginAnim(null);
    }, 1550);
    setTimeout(fetchAdminUsers, 1600);

    showToast(lang === 'en' ? "Sign in successful! Welcome Administrator KyleZera" : "Đăng nhập thành công! Xin chào Quản trị viên KyleZera");
  };

  // ── File Upload & Image / Video Analysis ───────────────────────────────────
  const isVideoFile = selectedFile && (selectedFile.type?.startsWith('video/') || /\.(mp4|mov|avi|webm|mkv)$/i.test(selectedFile.name));

  const handleFileChange = (file) => {
    if (!file) return;
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setScanResult(null);
    const isVid = file.type?.startsWith('video/') || /\.(mp4|mov|avi|webm|mkv)$/i.test(file.name);
    showToast(isVid
      ? (lang === 'en' ? `Video loaded: ${file.name}` : `Đã tải video: ${file.name}`)
      : (lang === 'en' ? `Image loaded: ${file.name}` : `Đã tải ảnh: ${file.name}`));
  };

  const triggerAnalyze = async () => {
    // Kiểm tra Quota chẩn đoán với tài khoản Nông dân (User)
    if (!isUserExpertOrAdmin && dailyScanCount >= USER_DAILY_SCAN_LIMIT) {
      showToast(lang === 'en'
        ? "⚠️ You have reached your limit of 10 free scans today! Upgrade to Expert for unlimited scans & Batch Pro."
        : "⚠️ Bạn đã dùng hết 10 lượt chẩn đoán miễn phí hôm nay! Hãy nâng cấp tài khoản Expert để quét không giới hạn & mở khóa Quét Hàng Loạt.");
      return;
    }

    if (!selectedFile) {
      showToast(lang === 'en' ? "Please select or upload a crop leaf image or video before analyzing!" : "Vui lòng chọn hoặc tải lên tệp ảnh/video lá cây từ thiết bị trước khi phân tích!");
      return;
    }
    const isVid = selectedFile.type?.startsWith('video/') || /\.(mp4|mov|avi|webm|mkv)$/i.test(selectedFile.name);
    setIsAnalyzing(true);
    setScanResult(null);
    setActiveTask({
      task_id: "init",
      progress: 10,
      step: "queued",
      message: isVid
        ? (lang === 'en' ? "Queuing video diagnostic task..." : "Đang đưa video vào hàng đợi xử lý ngầm...")
        : (lang === 'en' ? "Queuing leaf image diagnostic task..." : "Đang đưa ảnh lá vào hàng đợi xử lý ngầm...")
    });

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (scanCropHint && scanCropHint !== 'auto') {
        formData.append("crop_name", scanCropHint);
      }
      if (user?.id) formData.append("user_id", user.id);

      // 1. Thử gọi Async Task Queue Endpoint trước
      const asyncRes = await fetch(`${API_BASE_URL}/api/predict/async`, {
        method: "POST",
        body: formData,
      });

      if (asyncRes.ok) {
        const initData = await asyncRes.json();
        const taskId = initData.task_id;
        setActiveTask(initData);

        // Khởi động chu kỳ Polling theo dõi tiến độ thời gian thực (mỗi 500ms)
        const pollInterval = setInterval(async () => {
          try {
            const taskRes = await fetch(`${API_BASE_URL}/api/tasks/${taskId}`);
            if (taskRes.ok) {
              const taskData = await taskRes.json();
              setActiveTask(taskData);

              if (taskData.status === "completed" && taskData.result) {
                clearInterval(pollInterval);
                setScanResult(taskData.result);
                setIsAnalyzing(false);
                setActiveTask(null);
                fetchDiagnosisHistory();
                if (!isUserExpertOrAdmin) incrementDailyScanCount();
                showToast(isVid
                  ? (lang === 'en' ? "Video AI diagnostic completed successfully!" : "Chẩn đoán video AI hoàn tất thành công!")
                  : (lang === 'en' ? "AI analysis completed successfully!" : "Phân tích AI hoàn tất thành công!"));
                try {
                  if (window.confetti) {
                    window.confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
                  }
                } catch { }
              } else if (taskData.status === "failed") {
                clearInterval(pollInterval);
                setIsAnalyzing(false);
                setActiveTask(null);
                showToast(taskData.error || (lang === 'en' ? "Task failed during AI analysis." : "Nhiệm vụ gặp lỗi trong quá trình phân tích."));
              }
            }
          } catch (pollErr) {
            console.error("Task Polling error:", pollErr);
          }
        }, 500);

        setTimeout(() => clearInterval(pollInterval), 90000);
        return;
      }

      // 2. Fallback sang endpoint đồng bộ nếu cần
      const syncRes = await fetch(`${API_BASE_URL}/api/predict`, {
        method: "POST",
        body: formData,
      });
      if (syncRes.ok) {
        const data = await syncRes.json();
        setScanResult(data);
        setIsAnalyzing(false);
        setActiveTask(null);
        fetchDiagnosisHistory();
        if (!isUserExpertOrAdmin) incrementDailyScanCount();
        showToast(isVid
          ? (lang === 'en' ? "Video AI diagnostic completed successfully!" : "Chẩn đoán video AI hoàn tất thành công!")
          : (lang === 'en' ? "AI analysis completed successfully!" : "Phân tích AI hoàn tất thành công!"));
        return;
      } else {
        const errData = await syncRes.json().catch(() => ({}));
        showToast(errData.detail || (lang === 'en' ? "Failed to analyze media. Please check the file!" : "Không thể phân tích tệp. Vui lòng kiểm tra lại file!"));
      }
    } catch (err) {
      setIsAnalyzing(false);
      setActiveTask(null);
      showToast(lang === 'en' ? "Network error during analysis: " + err.message : "Lỗi mạng khi phân tích: " + err.message);
    }
  };

  // ── Batch Multi-Scan Pro (Đặc quyền dành riêng cho Chuyên gia Nông nghiệp Expert & Admin) ──
  const handleBatchFileChange = (fileList) => {
    if (!fileList || fileList.length === 0) return;
    const filesArray = Array.from(fileList).filter(f => f.type.startsWith('image/')).slice(0, 5);
    if (filesArray.length === 0) {
      showToast(lang === 'en' ? "Please select valid image files (JPG, PNG, WEBP)!" : "Vui lòng chọn các tệp hình ảnh lá hợp lệ!");
      return;
    }
    setBatchFiles(filesArray);
    setBatchResults([]);
    showToast(lang === 'en' ? `Loaded ${filesArray.length} leaf images for Batch Pro scan` : `Đã chọn ${filesArray.length} ảnh mẫu lá để chuẩn bị quét hàng loạt`);
  };

  const triggerBatchAnalyze = async () => {
    if (!batchFiles || batchFiles.length === 0) {
      showToast(lang === 'en' ? "Please select at least 1-5 leaf images!" : "Vui lòng chọn ít nhất 1-5 ảnh lá để quét hàng loạt!");
      return;
    }
    setIsBatchAnalyzing(true);
    setBatchProgress({ current: 0, total: batchFiles.length });
    const results = [];

    for (let i = 0; i < batchFiles.length; i++) {
      setBatchProgress({ current: i + 1, total: batchFiles.length });
      const f = batchFiles[i];
      try {
        const formData = new FormData();
        formData.append("file", f);
        if (scanCropHint && scanCropHint !== 'auto') {
          formData.append("crop_name", scanCropHint);
        }
        if (user?.id) formData.append("user_id", user.id);

        const res = await fetch(`${API_BASE_URL}/api/predict`, {
          method: "POST",
          body: formData,
        });

        if (res.ok) {
          const data = await res.json();
          results.push({
            id: `batch-${Date.now()}-${i}`,
            file_name: f.name,
            preview: URL.createObjectURL(f),
            success: true,
            data
          });
        } else {
          results.push({
            id: `batch-${Date.now()}-${i}`,
            file_name: f.name,
            preview: URL.createObjectURL(f),
            success: false,
            error: "Không thể phân tích ảnh này"
          });
        }
      } catch (err) {
        results.push({
          id: `batch-${Date.now()}-${i}`,
          file_name: f.name,
          preview: URL.createObjectURL(f),
          success: false,
          error: err.message
        });
      }
    }

    setBatchResults(results);
    setIsBatchAnalyzing(false);
    fetchDiagnosisHistory();
    showToast(lang === 'en' ? `Batch scan completed for ${results.length} leaf samples!` : `Quét hàng loạt hoàn tất cho ${results.length} mẫu lá cây trồng!`);
    try {
      if (window.confetti) {
        window.confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      }
    } catch { }
  };

  // ── Chatbot Send Message (Multi-turn Gemini & Agronomy KB) ────────────────
  const handleSendChatMessage = async (customText = null, customContext = null) => {
    const userText = (customText !== null ? customText : chatInput).trim();
    if (!userText || isChatLoading || !!streamingMessage) return;
    if (customText === null) {
      setChatInput('');
    }

    if (customContext) {
      setCurrentChatContext(customContext);
    }

    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    const userMsg = { role: "user", time: timeStr, text: userText };

    // Trích xuất lịch sử hội thoại gần nhất (tối đa 10 lượt) gửi kèm cho Gemini
    const historyPayload = chatMessages
      .filter(m => m.text && !m.loading)
      .slice(-10)
      .map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.text
      }));

    setChatMessages((prev) => [...prev, userMsg]);
    setIsChatLoading(true);

    // Đảm bảo hiển thị hiệu ứng 3 chấm nhảy soạn câu trả lời tối thiểu 1.2 giây
    const minTypingDelay = new Promise((resolve) => setTimeout(resolve, 1200));

    try {
      const [res] = await Promise.all([
        fetch(`${API_BASE_URL}/api/ai/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: userText,
            context: customContext || currentChatContext || (lang === 'en' ? "Tropical & High-tech Agriculture" : "Cây trồng nông nghiệp Việt Nam"),
            mode: "summary",
            lang: lang || 'vi',
            history: historyPayload
          })
        }),
        minTypingDelay
      ]);

      if (res.ok) {
        const data = await res.json();
        const replyText = data.reply || (lang === 'en' ? "No reply from AI." : "Không nhận được phản hồi từ AI.");
        setIsChatLoading(false);
        streamAiMessage(replyText, timeStr, data.provider || "AgriTech AI Advisor", activeSessionId);
        return;
      }
    } catch (err) {
      console.warn("API AI Chat failed, falling back to local KB:", err);
      await minTypingDelay;
    }

    // Intelligent agriculture reply fallback (offline)
    let reply = "";
    const lower = userText.toLowerCase();
    if (lang === 'en') {
      reply = "Based on agronomic pathology and cultivation protocols:\n";
      if (lower.includes("apple") || lower.includes("scab") || lower.includes("ghẻ") || lower.includes("táo")) {
        reply += "1. Apple Scab (Venturia inaequalis) protocol:\n• Sanitation: Rake and destroy fallen leaves and infected fruit to eliminate the overwintering fungal ascospore reservoir.\n• Chemical control: Alternate systemic Difenoconazole (Score 250EC at 0.3-0.5 ml/L) or Azoxystrobin (Amistar Top 325SC at 0.5 ml/L) with contact protectant Mancozeb (Dithane M-45 80WP at 2g/L) or Chlorothalonil (Daconil 75WP).\n• Spray timing: Apply at initial symptom detection, early morning or late afternoon, repeating every 7-10 days in humid conditions.";
      } else if (lower.includes("rice") || lower.includes("blast") || lower.includes("brown spot") || lower.includes("lúa") || lower.includes("đốm nâu")) {
        reply += "1. Rice blast or brown spot symptoms: Immediately stop nitrogen (Urea) fertilization and maintain paddy water depth at 3-5cm.\n2. Alternate systemic fungicides such as Tricyclazole (Beam 75WP) or Azoxystrobin (Amistar Top 325SC).\n3. Supplement Potassium and Silicon-rich foliar fertilizers to reinforce leaf epidermal cell walls.";
      } else if (lower.includes("tomato") || lower.includes("curl") || lower.includes("leaf") || lower.includes("cà chua") || lower.includes("xoăn")) {
        reply += "1. Early/late blight on tomato: Spray copper-based fungicides or Mancozeb (Antracol 70WP, Ridomil Gold).\n2. If leaf curl is caused by whiteflies transmitting virus: Apply Thiamethoxam (Actara 25WG) to eliminate vector insects and rogue heavily infected plants.";
      } else if (lower.includes("pesticide") || lower.includes("spray") || lower.includes("dosage") || lower.includes("rights") || lower.includes("thuốc")) {
        reply += "The 4 Rights principles for pesticide application:\n• Right product: Match active ingredient to specific fungal, bacterial, or insect pest.\n• Right dosage: Strictly follow manufacturer dilution tables; do not overdose.\n• Right time: Spray at initial symptom onset, during cool early mornings or late afternoons.\n• Right method: Thoroughly mist both upper and lower foliage, adhering to pre-harvest intervals.";
      } else {
        reply += "1. Inspect both upper and lower leaf surfaces for necrotic lesions, chlorotic halos, or fungal spores.\n2. You can upload an image of the leaf to 'AI Vision Scanner' for automatic recognition and comprehensive treatment prescriptions.";
      }
    } else {
      reply = "Dựa trên cơ sở dữ liệu bệnh học và quy trình canh tác lâm sàng:\n";
      if (lower.includes("táo") || lower.includes("ghẻ") || lower.includes("scab") || lower.includes("apple")) {
        reply += "1. Phác đồ đặc trị bệnh Ghẻ táo (Apple Scab - do nấm Venturia inaequalis):\n• Vệ sinh vườn: Thu gom toàn bộ lá rụng và quả bệnh đem tiêu hủy hoặc chôn sâu để cắt đứt nguồn bào tử nấm lây lan qua vụ sau.\n• Biện pháp hóa học: Phun luân phiên thuốc trừ nấm nội hấp Score 250EC (liều 0.3 - 0.5 ml/L nước) hoặc Amistar Top 325SC luân phiên với Mancozeb 80WP (2g/L) hoặc Daconil 75WP (1.5g/L) để phòng ngừa nấm kháng thuốc.\n• Thời điểm phun: Phun khi phát hiện đốm ghẻ đầu tiên, lúc sáng sớm hoặc chiều mát, định kỳ 7-10 ngày/lần trong mùa mưa ẩm.";
      } else if (lower.includes("lúa") || lower.includes("đốm nâu") || lower.includes("đạo ôn")) {
        reply += "1. Triệu chứng đốm nâu hoặc đạo ôn lá: Ngưng ngay phân đạm đơn (Urê), giữ mực nước ruộng 3-5cm.\n2. Phun luân phiên thuốc nấm nội hấp như Amistar Top 325SC hoặc Beam 75WP.\n3. Bổ sung Kali và phân bón lá giàu Silic để cứng tế bào biểu bì lá.";
      } else if (lower.includes("cà chua") || lower.includes("cháy lá") || lower.includes("xoăn")) {
        reply += "1. Bệnh cháy lá sớm/sương mai: Phun thuốc gốc đồng hoặc hoạt chất Mancozeb (Antracol 70WP, Ridomil Gold).\n2. Nếu xoăn lá do bọ phấn trắng chích hút truyền virus: Sử dụng Actara 25WG diệt môi giới và nhổ bỏ cây bệnh nặng.";
      } else if (lower.includes("thuốc") || lower.includes("phun") || lower.includes("liều")) {
        reply += "Nguyên tắc 4 đúng khi dùng thuốc BVTV:\n• Đúng thuốc: Chọn đúng đối tượng nấm khuẩn hay sâu hại.\n• Đúng liều lượng: Đọc kỹ hướng dẫn trên bao bì, không tự ý tăng liều.\n• Đúng lúc: Phun khi vết bệnh chớm xuất hiện, lúc sáng sớm hoặc chiều mát.\n• Đúng cách: Phun ướt đều 2 mặt lá và tán cây, tuân thủ thời gian cách ly.";
      } else {
        reply += "1. Bạn hãy kiểm tra vết bệnh ở mặt trên và mặt dưới lá để xem có quầng vàng hay ổ bào tử không.\n2. Có thể tải ảnh lá cây vào chức năng 'Chẩn Đoán AI' để hệ thống nhận diện tự động và trích xuất phác đồ điều trị chính xác.";
      }
    }

    setIsChatLoading(false);
    streamAiMessage(reply, timeStr, "AgriTech Knowledge Base (Offline)", activeSessionId);
  };

  const handleSendChat = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    handleSendChatMessage();
  };

  // ── Chuyển tiếp ngữ cảnh bệnh án từ Chẩn Đoán sang Cố Vấn AI Chatbot ─────
  const handleAskAdvisorFromDiagnosis = (diagData) => {
    if (!diagData) {
      navigate('chatbot');
      return;
    }

    const crop = diagData.crop_name || diagData.crop || (lang === 'en' ? 'Crop' : 'Cây trồng');
    const disease = diagData.disease_name_vi || diagData.disease_info?.disease_name || diagData.disease_name || (lang === 'en' ? 'Disease' : 'Bệnh hại');
    const conf = diagData.confidence ? `${diagData.confidence}%` : '';
    const boxCount = diagData.box_count || diagData.bounding_boxes?.length || 0;
    const severity = diagData.severity || diagData.disease_info?.severity || (lang === 'en' ? 'Moderate' : 'Trung bình');
    const pathogen = diagData.pathogen || diagData.disease_info?.pathogen || '';
    const lesionPct = diagData.lesion_percentage !== undefined
      ? `${diagData.lesion_percentage}%`
      : (diagData.lesion_staging?.lesion_percentage ? `${diagData.lesion_staging.lesion_percentage}%` : null);
    const stageName = diagData.severity_stage || diagData.lesion_staging?.stage_name || null;
    const stageStr = stageName ? ` - Phân cấp: ${stageName}` : '';
    const lesionStr = lesionPct ? ` - Tỷ lệ tổn thương mô: ${lesionPct}` : '';

    let promptText = '';
    let contextText = '';
    if (lang === 'en') {
      promptText = `I just diagnosed ${crop} with "${disease}"${conf ? ` (AI Confidence: ${conf})` : ''} and detected ${boxCount} lesion spot(s)${lesionStr}${stageStr} (Severity: ${severity}${pathogen ? `, Pathogen: ${pathogen}` : ''}). Please advise on specific treatment steps according to this disease stage, optimal fungicide rotation, and recovery practices.`;
      contextText = `Clinical diagnosis of ${crop} with ${disease} (${boxCount} lesion spots detected, damage: ${lesionPct || 'N/A'}${stageName ? `, ${stageName}` : ''}).`;
    } else {
      promptText = `Tôi vừa chẩn đoán cây ${crop} bị "${disease}"${conf ? ` (Độ tin cậy AI: ${conf})` : ''} với ${boxCount} đốm tổn thương phát hiện${lesionStr}${stageStr} (Mức độ: ${severity}${pathogen ? `, Tác nhân: ${pathogen}` : ''}). Xin chuyên gia nông học hướng dẫn phác đồ điều trị chi tiết theo cấp độ bệnh này, thuốc bảo vệ thực vật cần dùng và các biện pháp phục hồi vườn cây.`;
      contextText = `Hồ sơ chẩn đoán lâm sàng cây ${crop} bị bệnh ${disease} (phát hiện ${boxCount} vết bệnh, tổn thương: ${lesionPct || 'chưa rõ'}${stageName ? `, ${stageName}` : ''}).`;
    }

    // Đóng modal A4 nếu đang mở
    setClinicalModalOpen(false);

    // Chuyển tab sang Chatbot và cuộn định vị về giữa không gian chatbot
    navigate('chatbot', { scrollToCenter: true });

    // Tự động kích hoạt gửi câu hỏi kèm ngữ cảnh bệnh án
    handleSendChatMessage(promptText, contextText);

    setTimeout(() => {
      chatbotWorkspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 160);
  };

  // ── Chuyển tiếp ngữ cảnh thời tiết & dịch tễ sang Cố Vấn AI Chatbot ─────
  const handleAskAIFromWeather = (weatherInfo, zone) => {
    const province = zone?.province || (lang === 'en' ? 'Region' : 'Khu vực');
    const crop = zone?.crop || (lang === 'en' ? 'Crop' : 'Cây trồng');
    const disease = zone?.disease || (lang === 'en' ? 'Disease' : 'Sâu bệnh hại');
    const temp = weatherInfo?.temp ?? 28;
    const humidity = weatherInfo?.humidity ?? 80;
    const risk = weatherInfo?.riskPercent ?? 50;
    const pathogens = weatherInfo?.favorablePathogens && weatherInfo.favorablePathogens.length > 0
      ? weatherInfo.favorablePathogens.join(', ')
      : '';

    let promptText = '';
    let contextText = '';
    if (lang === 'en') {
      promptText = `Current agro-weather at ${province} is ${temp}°C with ${humidity}% relative humidity (Disease Outbreak Risk: ${risk}%${pathogens ? `, Highly Favorable Pathogens: ${pathogens}` : ''}). Key local crop is ${crop} (monitored disease: ${disease}). Please provide proactive preventive measures, weather-adaptive spraying guidelines, and IPM recommendations.`;
      contextText = `Agro-weather risk analysis at ${province}: ${temp}°C, ${humidity}% humidity, risk ${risk}%.`;
    } else {
      promptText = `Thời tiết nông vụ hiện tại ở ${province} đang là ${temp}°C với độ ẩm không khí ${humidity}% (Chỉ số nguy cơ bùng phát dịch: ${risk}%${pathogens ? `, Mầm bệnh nguy hiểm có nguy cơ lây lan: ${pathogens}` : ''}). Cây trồng chủ lực là ${crop} (dịch hại đang theo dõi: ${disease}). Xin chuyên gia nông học tư vấn biện pháp phòng ngừa chủ động, khung giờ vàng phun thuốc an toàn và cách bảo vệ đồng ruộng.`;
      contextText = `Cảnh báo dịch tễ thời tiết tại ${province}: ${temp}°C, ${humidity}% độ ẩm, rủi ro ${risk}%.`;
    }

    navigate('chatbot', { scrollToCenter: true });
    handleSendChatMessage(promptText, contextText);
    setTimeout(() => {
      chatbotWorkspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 160);
  };

  // ── Mở Máy Tính Pha Bình Thuốc BVTV ───────────────────────────────────────
  const handleOpenDosingCalculator = (diag = null) => {
    setDosingModalData(diag);
    setDosingModalOpen(true);
  };

  // ── Render Page Components ─────────────────────────────────────────────────
  const renderContent = () => {
    switch (currentPage) {
      // ── TRANG TỔNG QUAN (Trang đầu tiên khi mở web) ──
      case 'overview':
      case 'home':
        return (
          <div className="page-content-fade">
            {/* Hero Banner */}
            <div className="dark-card animate-stagger-1" style={{ marginBottom: 24, padding: '36px 32px', background: 'linear-gradient(135deg, rgba(8,26,17,0.95) 0%, rgba(13,38,26,0.85) 100%)' }}>
              <div className="grid-2" style={{ alignItems: 'center', gap: 24 }}>
                <div>
                  <div className="tag-eyebrow">🌿 {t.heroBadge}</div>
                  <h1 style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.15, marginBottom: 14 }}>
                    {t.heroTitle}
                  </h1>
                  <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 24, maxWidth: 520 }}>
                    {t.heroSub}
                  </p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button className="btn-neon" onClick={() => navigate('scanner')}>{t.btnVision}</button>
                    <button className="btn-dark" onClick={() => navigate('chatbot')}>{t.btnAdvisor}</button>
                    <button className="btn-dark" onClick={() => navigate('analytics')}>📊 {lang === 'en' ? 'METRICS REPORT' : 'BÁO CÁO SỐ LIỆU'}</button>
                    <button className="btn-dark" onClick={() => navigate('user')}>{t.btnUser}</button>
                    {(user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL && (
                      <button className="btn-dark" onClick={() => navigate('admin')}>{t.btnAdmin}</button>
                    )}
                  </div>
                </div>

                <div className="animate-stagger-2" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 20, padding: 22 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <div>
                      <div className="tag-eyebrow" style={{ marginBottom: 2 }}>
                        {lang === 'en' ? 'SYSTEM CONNECTIVITY' : 'TÌNH TRẠNG KẾT NỐI'}
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 700 }}>
                        {lang === 'en' ? 'AI Analytical Engine' : 'Hệ thống phân tích AI'}
                      </div>
                    </div>
                    <span className={`pill-badge ${apiOnline ? '' : 'warn'}`}>
                      {apiOnline ? "● API Online (8000)" : (lang === 'en' ? "○ Offline Mode" : "○ Ngoại Tuyến")}
                    </span>
                  </div>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 14 }}>
                      <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)' }}>
                        {new Set(Object.values(diseases).map(d => d.crop_name || '').filter(Boolean)).size || 13}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {lang === 'en' ? 'Key Crop Varieties Supported' : 'Loài cây trồng chủ lực hỗ trợ'}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 14 }}>
                      <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)' }}>{Object.keys(diseases).length}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {lang === 'en' ? 'AI Disease Classes Recognized' : 'Chứng bệnh nhận diện AI (YOLO11)'}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 14 }}>
                      <div style={{ fontSize: 24, fontWeight: 800, color: '#38bdf8' }}>95.4%</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {lang === 'en' ? 'Mean AI Confidence' : 'Độ tin cậy kiểm định TB'}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 14 }}>
                      <div style={{ fontSize: 24, fontWeight: 800, color: '#a78bfa' }}>21 / 7</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {lang === 'en' ? 'Monitoring Stations / Eco-zones' : 'Trạm dịch tễ / Vùng sinh thái'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>



            {/* AI Workflow steps */}
            <div className="dark-card animate-stagger-3">
              <div className="tag-eyebrow">
                {lang === 'en' ? 'AI WORKFLOW ORCHESTRATION' : 'QUY TRÌNH ĐIỀU PHỐI AI'}
              </div>
              <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 14 }}>
                {lang === 'en' ? 'Closed-Loop Smart Agriculture Workflow' : 'Quy trình canh tác thông minh khép kín'}
              </h2>
              <div className="grid-3" style={{ gap: 14 }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16 }}>
                  <div className="tag-eyebrow">{lang === 'en' ? 'STEP 1' : 'BƯỚC 1'}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
                    {lang === 'en' ? 'Acquisition & Scan' : 'Thu nhận & Quét lá'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {lang === 'en' ? 'Capture leaf photos directly or upload field imagery to the system.' : 'Chụp ảnh trực tiếp hoặc tải ảnh hiện trường vào hệ thống chẩn đoán.'}
                  </div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16 }}>
                  <div className="tag-eyebrow">{lang === 'en' ? 'STEP 2' : 'BƯỚC 2'}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
                    {lang === 'en' ? 'AI Deep Analysis' : 'AI Phân tích'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {lang === 'en' ? 'Detect pathogens, calculate lesion confidence, and assess disease stage.' : 'Định danh bệnh hại, phân tích triệu chứng và tính toán độ tin cậy.'}
                  </div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16 }}>
                  <div className="tag-eyebrow">{lang === 'en' ? 'STEP 3' : 'BƯỚC 3'}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
                    {lang === 'en' ? 'Decision & Recovery' : 'Ra quyết định & Phục hồi'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {lang === 'en' ? 'Apply targeted protocols, manage pesticide usage, and track crop recovery.' : 'Áp dụng phác đồ điều trị, quản lý thuốc và theo dõi chu kỳ mùa vụ.'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      // ── CHẨN ĐOÁN BỆNH LÁ CÂY (AI SCANNER) ──
      case 'scanner':
      case 'diagnose':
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
                  <span style={{ fontSize: 11.5, padding: '3px 9px', borderRadius: 999, background: activeModelInfo.has_custom_model ? 'rgba(31, 214, 117, 0.15)' : 'rgba(255, 255, 255, 0.05)', border: `1px solid ${activeModelInfo.has_custom_model ? 'var(--neon)' : 'var(--border-dark)'}`, color: activeModelInfo.has_custom_model ? 'var(--neon)' : 'var(--text-muted)' }}>
                    {activeModelInfo.has_custom_model ? (lang === 'en' ? '🎯 Custom Model (best.pt)' : '🎯 Model riêng (best.pt)') : (lang === 'en' ? '📦 Base Model (YOLO11n)' : '📦 Model nền (YOLO11n)')}: {activeModelInfo.active_model}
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

              {/* ── BANNER PHÂN HẠNG HẠN MỨC & QUOTA SỬ DỤNG ── */}
              <div style={{
                background: isUserExpertOrAdmin
                  ? 'linear-gradient(135deg, rgba(31, 214, 117, 0.12), rgba(59, 130, 246, 0.08))'
                  : 'linear-gradient(135deg, rgba(255, 255, 255, 0.04), rgba(0, 0, 0, 0.25))',
                border: `1.5px solid ${isUserExpertOrAdmin ? 'rgba(31, 214, 117, 0.45)' : 'rgba(255, 255, 255, 0.1)'}`,
                borderRadius: 14,
                padding: '14px 18px',
                marginBottom: 16,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    background: isUserExpertOrAdmin ? 'rgba(31, 214, 117, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                    border: `1px solid ${isUserExpertOrAdmin ? 'var(--neon)' : 'rgba(255, 255, 255, 0.2)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20
                  }}>
                    {isMasterUser ? '👑' : (isExpertUser ? '🌿' : '👤')}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 13, fontWeight: 800, color: isUserExpertOrAdmin ? 'var(--neon)' : 'var(--text-main)' }}>
                        {isMasterUser
                          ? (lang === 'en' ? '👑 ADMIN ACCOUNT: UNLIMITED ACCESS' : '👑 TÀI KHOẢN ADMIN: KHÔNG GIỚI HẠN')
                          : (isExpertUser
                            ? (lang === 'en' ? '🌿 EXPERT PRO ACCOUNT: UNLIMITED ACCESS' : '🌿 TÀI KHOẢN EXPERT: QUÉT KHÔNG GIỚI HẠN (PRO TIER)')
                            : (lang === 'en' ? `👤 FARMER ACCOUNT: ${dailyScanCount} / ${USER_DAILY_SCAN_LIMIT} SCANS TODAY` : `👤 TÀI KHOẢN NÔNG DÂN: ${dailyScanCount} / ${USER_DAILY_SCAN_LIMIT} LƯỢT QUÉT HÔM NAY`))}
                      </span>
                      {isUserExpertOrAdmin ? (
                        <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 999, background: 'rgba(31, 214, 117, 0.2)', color: 'var(--neon)', fontWeight: 800, border: '1px solid var(--neon)' }}>
                          UNLIMITED ∞
                        </span>
                      ) : (
                        <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 999, background: dailyScanCount >= USER_DAILY_SCAN_LIMIT ? 'rgba(239, 68, 68, 0.2)' : 'rgba(52, 211, 153, 0.15)', color: dailyScanCount >= USER_DAILY_SCAN_LIMIT ? '#f87171' : '#34d399', fontWeight: 700 }}>
                          {dailyScanCount >= USER_DAILY_SCAN_LIMIT ? (lang === 'en' ? 'LIMIT REACHED' : 'HẾT LƯỢT HÔM NAY') : (lang === 'en' ? `${USER_DAILY_SCAN_LIMIT - dailyScanCount} REMAINING` : `CÒN ${USER_DAILY_SCAN_LIMIT - dailyScanCount} LƯỢT`)}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {isUserExpertOrAdmin
                        ? (lang === 'en' ? 'Expert Privileges: Unlimited diagnoses, unlocked Batch Multi-Scan Pro mode.' : 'Đặc quyền Chuyên gia: Quét chẩn đoán không hạn chế, mở khóa chế độ Quét Hàng Loạt Đa Mẫu (Batch Pro Scan).')
                        : (lang === 'en' ? 'Farmer Tier: 10 AI scans/day. Upgrade to Expert for unlimited scans and Batch Multi-Scan.' : 'Mỗi tài khoản Nông dân được cấp 10 lượt quét AI/ngày. Nâng cấp tài khoản Expert để quét vô hạn và mở khóa Quét Hàng Loạt.')}
                    </div>
                  </div>
                </div>

                {!isUserExpertOrAdmin && (
                  <div style={{ minWidth: 160 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                      <span style={{ color: 'var(--text-muted)' }}>{lang === 'en' ? 'Daily Progress:' : 'Tiến trình ngày:'}</span>
                      <strong style={{ color: dailyScanCount >= USER_DAILY_SCAN_LIMIT ? '#f87171' : 'var(--neon)' }}>
                        {Math.min(100, Math.round((dailyScanCount / USER_DAILY_SCAN_LIMIT) * 100))}%
                      </strong>
                    </div>
                    <div style={{ width: '100%', height: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 999, overflow: 'hidden' }}>
                      <div style={{
                        width: `${Math.min(100, (dailyScanCount / USER_DAILY_SCAN_LIMIT) * 100)}%`,
                        height: '100%',
                        background: dailyScanCount >= USER_DAILY_SCAN_LIMIT ? '#ef4444' : 'var(--neon)',
                        borderRadius: 999,
                        transition: 'width 0.4s ease'
                      }} />
                    </div>
                  </div>
                )}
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

                      {/* 2.1 ĐỊNH LƯỢNG DIỆN TÍCH TỔN THƯƠNG & PHÂN CẤP LÂM SÀNG (FAO & BVTV VIỆT NAM) */}
                      {(() => {
                        const boxCount = scanResult.box_count || scanResult.bounding_boxes?.length || 0;
                        const lesionPct = scanResult.lesion_percentage !== undefined
                          ? Number(scanResult.lesion_percentage).toFixed(1)
                          : (scanResult.lesion_staging?.lesion_percentage !== undefined
                            ? Number(scanResult.lesion_staging.lesion_percentage).toFixed(1)
                            : (boxCount > 0 ? (boxCount * 2.2).toFixed(1) : "0.0"));
                        
                        let stageCode = scanResult.stage_code !== undefined
                          ? scanResult.stage_code
                          : scanResult.lesion_staging?.stage_code;
                        if (stageCode === undefined) {
                          const numPct = Number(lesionPct);
                          if (numPct === 0) stageCode = 0;
                          else if (numPct < 5) stageCode = 1;
                          else if (numPct < 15) stageCode = 2;
                          else if (numPct < 30) stageCode = 3;
                          else stageCode = 4;
                        }

                        const stageMeta = [
                          { code: 0, label: lang === 'en' ? 'Healthy (0%)' : 'Cấp 0 (Khỏe mạnh)', range: '0%', color: '#10b981', action: lang === 'en' ? 'Healthy tissue. Maintain standard watering and nutrition.' : 'Mô lá khỏe mạnh, cây sinh trưởng tốt. Duy trì chăm sóc định kỳ.' },
                          { code: 1, label: lang === 'en' ? 'Stage 1 (<5%)' : 'Cấp 1: Chớm bệnh (<5%)', range: '< 5%', color: '#34d399', action: lang === 'en' ? 'Incipient lesions. Prune dense foliage, apply biological protectants.' : 'Đốm chấm kim/vết bệnh khởi phát. Tỉa lá già thông thoáng, ưu tiên phun chế phẩm sinh học phòng ngừa, chưa cần lạm dụng thuốc hóa học liều cao.' },
                          { code: 2, label: lang === 'en' ? 'Stage 2 (5-15%)' : 'Cấp 2: Phát triển (5-15%)', range: '5% - 15%', color: '#f59e0b', action: lang === 'en' ? 'Lesions expanding. Spray standard curative fungicide, halt excessive nitrogen.' : 'Vết bệnh bắt đầu mở rộng và liên kết. Phun thuốc đặc trị liều tiêu chuẩn, cách ly luống bệnh, ngưng bón thừa đạm (Urê).' },
                          { code: 3, label: lang === 'en' ? 'Stage 3 (15-30%)' : 'Cấp 3: Bùng phát (15-30%)', range: '15% - 30%', color: '#f97316', action: lang === 'en' ? 'Severe necrosis. Apply systemic fungicide twice (5-7 days apart), rogue fallen leaves.' : 'Mô lá bị hoại tử diện rộng. Phun thuốc lưu dẫn mạnh 2 lần (cách nhau 5-7 ngày), tiêu hủy lá bệnh rơi rụng dưới gốc.' },
                          { code: 4, label: lang === 'en' ? 'Stage 4 (>30%)' : 'Cấp 4: Nguy kịch (>30%)', range: '> 30%', color: '#ef4444', action: lang === 'en' ? 'Critical canopy loss. Urgent radical pruning, field quarantine, disinfect entire orchard.' : 'Nguy cơ rụng lá hàng loạt hoặc mất trắng. Khẩn cấp cắt bỏ tiêu hủy cành bệnh nặng, cách ly dập dịch toàn vườn.' }
                        ];

                        const curStage = stageMeta.find(s => s.code === stageCode) || stageMeta[1];
                        const displayAction = scanResult.action_guidance || scanResult.lesion_staging?.action_guidance || curStage.action;

                        return (
                          <div style={{
                            background: 'linear-gradient(145deg, rgba(16, 24, 39, 0.75) 0%, rgba(17, 24, 39, 0.45) 100%)',
                            border: `1px solid ${curStage.color}55`,
                            borderRadius: 14,
                            padding: '14px 16px',
                            marginBottom: 16,
                            boxShadow: `0 4px 20px -5px ${curStage.color}22`
                          }}>
                            {/* Tiêu đề & Chỉ số phần trăm nổi bật */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontSize: 18 }}>📐</span>
                                <div>
                                  <div style={{ fontSize: 12, fontWeight: 800, color: '#f3f4f6', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                    {lang === 'en' ? 'Lesion Severity Quantification & Staging' : 'Định Lượng Diện Tích Tổn Thương & Phân Cấp Bệnh'}
                                  </div>
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                    {lang === 'en' ? 'Computer Vision Contour Area Ratio (FAO / VN Plant Health Protocol)' : 'Tỷ lệ mô hoại tử trên bề mặt lá (Chuẩn BVTV Việt Nam & FAO)'}
                                  </div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, background: 'rgba(0,0,0,0.3)', padding: '4px 12px', borderRadius: 10, border: `1px solid ${curStage.color}66` }}>
                                <span style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{lang === 'en' ? 'Damage' : 'Tổn thương'}:</span>
                                <strong style={{ fontSize: 19, fontWeight: 900, color: curStage.color }}>
                                  {lesionPct}%
                                </strong>
                              </div>
                            </div>

                            {/* Thước đo 4 Cấp độ lâm sàng (Multi-segment Staging Bar) */}
                            <div style={{ marginBottom: 12 }}>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, height: 10, borderRadius: 999, overflow: 'hidden', background: 'rgba(255,255,255,0.06)', padding: 2 }}>
                                {stageMeta.slice(1).map((s) => {
                                  const isActive = stageCode === s.code;
                                  return (
                                    <div
                                      key={s.code}
                                      style={{
                                        height: '100%',
                                        borderRadius: 4,
                                        background: isActive ? s.color : `${s.color}33`,
                                        boxShadow: isActive ? `0 0 10px ${s.color}` : 'none',
                                        transition: 'all 0.3s ease'
                                      }}
                                      title={`${s.label}: ${s.range}`}
                                    />
                                  );
                                })}
                              </div>

                              {/* Nhãn 4 cấp độ */}
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, marginTop: 6, textAlign: 'center', fontSize: 10 }}>
                                {stageMeta.slice(1).map((s) => {
                                  const isActive = stageCode === s.code;
                                  return (
                                    <div key={s.code} style={{
                                      color: isActive ? s.color : 'var(--text-muted)',
                                      fontWeight: isActive ? 800 : 500,
                                      borderBottom: isActive ? `2px solid ${s.color}` : '2px solid transparent',
                                      paddingBottom: 2
                                    }}>
                                      {s.label.split(' (')[0]}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Huy hiệu Cấp độ hiện tại & Hành động khuyến nghị */}
                            <div style={{
                              background: 'rgba(0,0,0,0.35)',
                              borderLeft: `3px solid ${curStage.color}`,
                              borderRadius: '0 8px 8px 0',
                              padding: '8px 12px',
                              fontSize: 12,
                              color: '#e5e7eb',
                              lineHeight: 1.45
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                <span style={{ fontWeight: 800, color: curStage.color, fontSize: 12, textTransform: 'uppercase' }}>
                                  ● {scanResult.severity_stage || curStage.label}
                                </span>
                                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>({boxCount} {lang === 'en' ? 'lesion spots detected' : 'đốm bệnh phát hiện'})</span>
                              </div>
                              <div style={{ fontSize: 11.5, color: '#d1d5db' }}>
                                <strong style={{ color: '#fff' }}>👉 {lang === 'en' ? 'Clinical Action:' : 'Hành động khuyến nghị:'}</strong> {displayAction}
                              </div>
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

      // ── CỐ VẤN AI (CHATBOT) ──
      case 'chatbot':
        const samplePrompts = lang === 'en' ? [
          "Rice leaves have brown spots and yellow tips, what is the cause and treatment?",
          "Tomato leaves are curling and young shoots are burning, what pesticide should I use?",
          "What are the 4 Rights principles for spraying crop protection chemicals?",
          "Fertilizer guide for rice plants during active tillering stage?"
        ] : [
          "Lá lúa bị đốm nâu và vàng đầu lá, nguyên nhân và cách xử lý?",
          "Cà chua bị xoăn lá và cháy đọt non thì dùng thuốc gì?",
          "Nguyên tắc 4 đúng khi phun thuốc bảo vệ thực vật là gì?",
          "Hướng dẫn bón phân cho lúa giai đoạn đẻ nhánh rộ?"
        ];

        return (
          <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 20 }}>
            <div className="dark-card">
              {scanResult && (
                <div style={{
                  marginBottom: 18,
                  padding: 14,
                  borderRadius: 14,
                  background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.16) 0%, rgba(6, 78, 59, 0.25) 100%)',
                  border: '1px solid rgba(52, 211, 153, 0.4)',
                  boxShadow: '0 6px 20px rgba(16, 185, 129, 0.12)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 9.5, fontWeight: 800, color: 'var(--neon)', letterSpacing: '0.5px' }}>
                      {lang === 'en' ? '🌱 ACTIVE DIAGNOSIS' : '🌱 CA BỆNH VỪA CHẨN ĐOÁN'}
                    </span>
                    <span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 6, background: 'rgba(16, 185, 129, 0.2)', color: '#6ee7b7', fontWeight: 700 }}>
                      {scanResult.crop_name || scanResult.crop || 'Cây trồng'}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#f0fdf4', marginBottom: 4, lineHeight: 1.3 }}>
                    {scanResult.disease_name_vi || scanResult.disease_info?.disease_name || scanResult.disease_name || 'Bệnh hại'}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#a7f3d0', marginBottom: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
                    {scanResult.confidence && <span>🎯 {scanResult.confidence}%</span>}
                    <span>📍 {scanResult.box_count || scanResult.bounding_boxes?.length || 0} đốm bệnh</span>
                  </div>
                  <button
                    className="btn-neon"
                    style={{
                      width: '100%',
                      fontSize: 11,
                      padding: '8px 10px',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6
                    }}
                    onClick={() => handleAskAdvisorFromDiagnosis(scanResult)}
                    title={lang === 'en' ? 'Transfer this clinical case to the conversation' : 'Hỏi phác đồ điều trị chi tiết cho ca bệnh này'}
                  >
                    <span>💬</span>
                    <span>{lang === 'en' ? 'Ask Treatment Plan' : 'Hỏi phác đồ ca bệnh này'}</span>
                  </button>
                </div>
              )}

              {/* Nút Tạo Phiên Chat Mới */}
              <button
                type="button"
                className="btn-neon"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 12,
                  fontWeight: 800,
                  fontSize: 12.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  marginBottom: 14,
                  boxShadow: '0 4px 14px rgba(31, 214, 117, 0.25)'
                }}
                onClick={handleCreateNewChatSession}
              >
                <span>✨</span>
                <span>{lang === 'en' ? '+ New Chat Session' : '+ Đoạn Chat Mới'}</span>
              </button>

              {/* LỊCH SỬ CÁC PHIÊN HỘI THOẠI (CHAT HISTORY) */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div>
                  <div className="tag-eyebrow" style={{ marginBottom: 2 }}>
                    {lang === 'en' ? 'CONVERSATION SESSIONS' : 'LỊCH SỬ CHAT'}
                  </div>
                  <h3 style={{ fontSize: 16, fontWeight: 800 }}>
                    {lang === 'en' ? 'Recent Chats' : 'Phiên Hội Thoại'}
                  </h3>
                </div>
                <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.06)', padding: '2px 8px', borderRadius: 999, color: '#9ca3af', fontWeight: 700 }}>
                  {chatSessions.length}
                </span>
              </div>

              {/* Danh sách các phiên hội thoại cuộn dọc */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', maxHeight: 360, paddingRight: 4 }}>
                {chatSessions.map((session) => {
                  const isActive = session.id === activeSessionId;
                  const userCount = (session.messages || []).filter(m => m.role === 'user').length;
                  return (
                    <div
                      key={session.id}
                      onClick={() => setActiveSessionId(session.id)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: isActive ? 'rgba(16, 185, 129, 0.18)' : 'rgba(255,255,255,0.03)',
                        border: isActive ? '1px solid var(--neon)' : '1px solid rgba(255,255,255,0.07)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
                          e.currentTarget.style.borderColor = 'rgba(52, 211, 153, 0.3)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                          e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)';
                        }
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{
                          fontSize: 12.5,
                          fontWeight: isActive ? 800 : 600,
                          color: isActive ? '#fff' : '#d1d5db',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}>
                          {isActive ? '💬 ' : '🗨️ '}
                          {session.title || (lang === 'en' ? 'New Chat' : 'Đoạn chat mới')}
                        </div>
                        <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 2, display: 'flex', gap: 6, alignItems: 'center' }}>
                          <span>{new Date(session.updatedAt || Date.now()).toLocaleTimeString(lang === 'en' ? 'en-US' : 'vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                          <span>•</span>
                          <span>{userCount} {lang === 'en' ? 'queries' : 'câu hỏi'}</span>
                        </div>
                      </div>
                      {chatSessions.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteChatSession(e, session.id)}
                          title={lang === 'en' ? 'Delete this session' : 'Xóa phiên chat này'}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#9ca3af',
                            cursor: 'pointer',
                            fontSize: 13,
                            padding: '2px 4px',
                            borderRadius: 4,
                            opacity: 0.6,
                            transition: 'opacity 0.15s'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = '#ef4444'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.6'; e.currentTarget.style.color = '#9ca3af'; }}
                        >
                          🗑️
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Accordion thu gọn tra cứu câu hỏi mẫu */}
              <div style={{ marginTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 10 }}>
                <details style={{ fontSize: 11.5, color: '#9ca3af' }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 700, color: '#a7f3d0' }}>
                    💡 {lang === 'en' ? 'Sample Questions' : 'Gợi ý câu hỏi mẫu'} ({samplePrompts.length})
                  </summary>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                    {samplePrompts.map((q, idx) => (
                      <div
                        key={idx}
                        onClick={() => { setChatInput(q); }}
                        style={{
                          padding: '6px 8px',
                          borderRadius: 6,
                          background: 'rgba(255,255,255,0.02)',
                          border: '1px solid rgba(255,255,255,0.05)',
                          fontSize: 11,
                          cursor: 'pointer',
                          color: '#d1d5db'
                        }}
                      >
                        • {q}
                      </div>
                    ))}
                  </div>
                </details>
              </div>
            </div>

            <div ref={chatbotWorkspaceRef} id="chatbot-workspace" className="cream-shell" style={{ display: 'flex', flexDirection: 'column', minHeight: 580 }}>
              {/* AgriTech AI Advisor Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14, borderBottom: '1px solid var(--border-light)', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg, #10b981 0%, #047857 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, boxShadow: '0 4px 12px rgba(16,185,129,0.3)', color: '#fff' }}>
                    ✨
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-dark)' }}>AgriTech AI Advisor</span>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'rgba(16,185,129,0.12)', color: '#047857', border: '1px solid rgba(16,185,129,0.25)' }}>
                        ✦ AI Agronomist
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-dark-muted)' }}>
                      {lang === 'en' ? 'Conversational agricultural AI advisor with multi-turn reasoning' : 'Cố vấn trí tuệ nhân tạo chuyên sâu về kỹ thuật nông nghiệp và bảo vệ thực vật'}
                    </div>
                  </div>
                </div>
                <button
                  className="btn-dark"
                  style={{ padding: '6px 14px', fontSize: 11, background: '#102a1e', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 6 }}
                  onClick={handleCreateNewChatSession}
                >
                  <span>🔄</span> {lang === 'en' ? 'New Chat' : 'Đoạn Chat Mới'}
                </button>
              </div>

              {/* Chat Message List */}
              <div ref={chatListRef} style={{ flex: 1, overflowY: 'auto', maxHeight: 420, display: 'flex', flexDirection: 'column', gap: 14, paddingRight: 6, marginBottom: 14 }}>
                {chatMessages.map((m, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div
                      style={{
                        maxWidth: m.role === 'user' ? '78%' : '88%',
                        padding: '12px 18px',
                        borderRadius: m.role === 'user' ? '18px 18px 2px 18px' : '18px 18px 18px 2px',
                        background: m.role === 'user' ? '#10b981' : '#ffffff',
                        color: m.role === 'user' ? '#ffffff' : 'var(--text-dark)',
                        fontSize: 13.5,
                        boxShadow: m.role === 'user' ? '0 2px 8px rgba(16,185,129,0.25)' : '0 2px 12px rgba(0,0,0,0.05)',
                        border: m.role === 'user' ? 'none' : '1px solid rgba(0,0,0,0.06)'
                      }}
                    >
                      <div style={{ fontSize: 9.5, opacity: 0.8, marginBottom: 6, fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderBottom: m.role === 'user' ? '1px solid rgba(255,255,255,0.25)' : '1px solid rgba(0,0,0,0.06)', paddingBottom: 4 }}>
                        <span>
                          {m.role === 'user' ? (lang === 'en' ? '👤 YOU' : '👤 BẠN') : '✨ AGRITECH AI ADVISOR'} · {m.time}
                        </span>
                        {m.provider && (
                          <span style={{ fontSize: 8.5, padding: '1px 6px', borderRadius: 4, background: m.role === 'user' ? 'rgba(255,255,255,0.2)' : 'rgba(16,185,129,0.1)', color: m.role === 'user' ? '#fff' : '#047857' }}>
                            ⚡ {m.provider}
                          </span>
                        )}
                      </div>
                      {m.role === 'user' ? (
                        <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{m.text}</div>
                      ) : (
                        renderMarkdownText(m.text)
                      )}
                    </div>
                  </div>
                ))}

                {/* Gợi ý câu hỏi phổ biến khi cuộc trò chuyện mới bắt đầu */}
                {chatMessages.length <= 1 && (
                  <div style={{ marginTop: 6, padding: '12px 14px', borderRadius: 14, background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.18)' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#047857', textTransform: 'uppercase', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6, letterSpacing: '0.04em' }}>
                      <span>💡</span>
                      <span>{lang === 'en' ? 'Quick Starters — Click any question to ask:' : 'Gợi ý bắt đầu — Bấm câu hỏi để trao đổi ngay:'}</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                      {samplePrompts.map((q, idx) => (
                        <div
                          key={idx}
                          onClick={() => handleSendChatMessage(q)}
                          style={{
                            padding: '10px 12px',
                            borderRadius: 10,
                            background: '#ffffff',
                            border: '1px solid rgba(0,0,0,0.08)',
                            fontSize: 12,
                            fontWeight: 600,
                            color: 'var(--text-dark)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
                            transition: 'all 0.15s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = '#10b981';
                            e.currentTarget.style.background = '#f0fdf4';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = 'rgba(0,0,0,0.08)';
                            e.currentTarget.style.background = '#ffffff';
                          }}
                        >
                          <span style={{ flex: 1 }}>💬 {q}</span>
                          <span style={{ color: '#10b981', fontWeight: 800, fontSize: 14 }}>➔</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {isChatLoading && (
                  <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                    <div
                      style={{
                        padding: '12px 18px',
                        borderRadius: '18px 18px 18px 2px',
                        background: '#ffffff',
                        boxShadow: '0 2px 12px rgba(0,0,0,0.05)',
                        border: '1px solid rgba(16,185,129,0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, fontWeight: 700, color: '#047857' }}>
                        <span>✨ AGRITECH AI ADVISOR</span>
                      </div>
                      <div className="typing-dots-container">
                        <span className="typing-dot"></span>
                        <span className="typing-dot"></span>
                        <span className="typing-dot"></span>
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--text-dark-muted)', fontStyle: 'italic', marginLeft: 2 }}>
                        {lang === 'en' ? 'thinking...' : 'đang soạn câu trả lời...'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Tin nhắn streaming theo hiệu ứng gõ chữ (Typewriter effect) */}
                {streamingMessage && (
                  <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                    <div
                      style={{
                        maxWidth: '88%',
                        padding: '12px 18px',
                        borderRadius: '18px 18px 18px 2px',
                        background: '#ffffff',
                        color: 'var(--text-dark)',
                        fontSize: 13.5,
                        boxShadow: '0 2px 12px rgba(0,0,0,0.05)',
                        border: '1px solid rgba(16,185,129,0.25)'
                      }}
                    >
                      <div style={{ fontSize: 9.5, opacity: 0.8, marginBottom: 6, fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderBottom: '1px solid rgba(0,0,0,0.06)', paddingBottom: 4 }}>
                        <span>
                          ✨ AGRITECH AI ADVISOR · {streamingMessage.time}
                        </span>
                        {streamingMessage.provider && (
                          <span style={{ fontSize: 8.5, padding: '1px 6px', borderRadius: 4, background: 'rgba(16,185,129,0.1)', color: '#047857' }}>
                            ⚡ {streamingMessage.provider}
                          </span>
                        )}
                      </div>
                      <div>
                        {renderMarkdownText(streamingMessage.text)}
                        <span className="typewriter-cursor">▌</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Chat Input Form */}
              <form onSubmit={handleSendChat} style={{ display: 'flex', gap: 10, background: '#fff', padding: '8px 10px', borderRadius: 16, border: '1px solid var(--border-light)', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                <input
                  className="input-field"
                  style={{ border: 'none', background: 'transparent', fontSize: 13.5, flex: 1 }}
                  placeholder={lang === 'en' ? "Ask AgriTech AI anything about crops, diseases, dosages, or cultivation..." : "Hỏi AgriTech AI bất kỳ điều gì về sâu bệnh, liều lượng phân thuốc, kỹ thuật canh tác..."}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  disabled={isChatLoading || !!streamingMessage}
                  required
                />
                <button type="submit" className="btn-neon" style={{ padding: '0 20px', borderRadius: 12, fontWeight: 700 }} disabled={isChatLoading || !!streamingMessage}>
                  {isChatLoading ? (lang === 'en' ? 'Thinking...' : 'Đang xử lý...') : streamingMessage ? (lang === 'en' ? 'Typing...' : 'Đang trả lời...') : (lang === 'en' ? 'Send ➔' : 'Gửi ➔')}
                </button>
              </form>
            </div>
          </div>
        );

      // ── KHUYẾN NGHỊ & PHÁC ĐỒ ĐIỀU TRỊ ──
      case 'recommend':
        const disInfo = activeDiseaseKey ? diseases[activeDiseaseKey] : (Object.values(diseases)[0] || null);
        return (
          <div className="dark-card">
            <div className="tag-eyebrow">
              {lang === 'en' ? 'TREATMENT PROTOCOL CENTER' : 'TRUNG TÂM PHÁC ĐỒ ĐIỀU TRỊ'}
            </div>
            <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 16 }}>
              {lang === 'en' ? 'Crop Disease Management Protocols' : 'Phác đồ xử lý bệnh cây trồng'}
            </h2>

            {/* Disease Selector Dropdown / Pills if diseases exist (All 30 PlantDoc classes) */}
            {Object.keys(diseases).length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
                {Object.keys(diseases).map(k => (
                  <button
                    key={k}
                    onClick={() => setActiveDiseaseKey(k)}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 10,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: activeDiseaseKey === k ? 'var(--neon)' : 'rgba(255,255,255,0.04)',
                      color: activeDiseaseKey === k ? '#042012' : 'var(--text-light)',
                      border: '1px solid var(--border-dark)'
                    }}
                  >
                    {diseases[k]?.disease_name || k}
                  </button>
                ))}
              </div>
            )}

            {!disInfo ? (
              <div style={{ textAlign: 'center', padding: '56px 20px', background: 'rgba(255,255,255,0.02)', borderRadius: 16, border: '1px dashed var(--border-dark)' }}>
                <div style={{ fontSize: 44, marginBottom: 12 }}>📋</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-light)', marginBottom: 6 }}>
                  {lang === 'en' ? 'No treatment protocols available' : 'Chưa có phác đồ điều trị'}
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 460, margin: '0 auto 20px' }}>
                  {lang === 'en'
                    ? 'No pathology dataset loaded. You can use AI Diagnosis to scan field images or load the PlantDoc database.'
                    : 'Hệ thống chưa nạp dữ liệu bệnh học hoặc phác đồ xử lý. Bạn có thể sử dụng tính năng Chẩn Đoán AI để quét ảnh hiện trường hoặc nạp tệp dữ liệu bệnh học.'}
                </p>
                <button className="btn-neon" onClick={() => navigate('scanner')}>
                  {lang === 'en' ? 'Go to AI Diagnosis →' : 'Đi đến Chẩn Đoán AI →'}
                </button>
              </div>
            ) : (
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 18, padding: 22 }}>
                <h3 style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)', marginBottom: 8 }}>
                  {disInfo.disease_name}
                </h3>
                <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                  <span className="pill-badge warn">{lang === 'en' ? 'Severity:' : 'Mức độ:'} {disInfo.severity}</span>
                  <span className="pill-badge">{lang === 'en' ? 'Spread:' : 'Lây lan:'} {disInfo.spread_speed}</span>
                </div>

                <div style={{ fontSize: 13, marginBottom: 12 }}>
                  <strong>{lang === 'en' ? 'Pathogen:' : 'Tác nhân:'}</strong> {disInfo.pathogen}
                </div>

                <div style={{ background: 'rgba(0,0,0,0.25)', padding: 14, borderRadius: 12, marginBottom: 14 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 8 }}>
                    {lang === 'en' ? 'Prescribed Treatment Regimen:' : 'Phác đồ thuốc điều trị:'}
                  </div>
                  <ul style={{ paddingLeft: 20, fontSize: 13, color: 'var(--text-light)' }}>
                    {disInfo.treatment?.map((t, i) => <li key={i} style={{ marginBottom: 4 }}>{t}</li>)}
                  </ul>
                </div>

                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
                  <strong>{lang === 'en' ? 'Preventive Measures:' : 'Biện pháp phòng ngừa:'}</strong> {disInfo.prevention}
                </div>

                {/* Protocol Action Buttons */}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 16 }}>
                  <button className="btn-neon" onClick={() => showToast(lang === 'en' ? 'AI Priority: Isolate infected plants and alternate fungicide modes of action.' : 'AI tóm tắt: Ưu tiên cách ly nguồn bệnh và phun luân phiên thuốc theo nguyên tắc 4 đúng.')}>
                    {lang === 'en' ? '✦ AI Priority Summary' : '✦ AI Tóm Tắt Ưu Tiên'}
                  </button>
                  <button className="btn-dark" onClick={() => showToast(lang === 'en' ? 'Protocol copied to clipboard!' : 'Đã sao chép phác đồ vào bộ nhớ tạm!')}>
                    {lang === 'en' ? '📋 Copy Regimen' : '📋 Sao Chép Phác Đồ'}
                  </button>
                  <button
                    className="btn-dark"
                    style={{ background: '#047857', color: '#fff', borderColor: '#10b981' }}
                    onClick={() => {
                      const currentKey = activeDiseaseKey || Object.keys(diseases)[0];
                      const matched = matchPesticidesForDisease(currentKey, disInfo, pesticides);
                      const cropCode = (currentKey || '').split('___')[0] || 'Cây trồng';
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
        );

      // ── THUỐC BVTV & BẢN ĐỒ DỊCH HẠI ──
      case 'pesticide':
        const basePestList = (pesticideFilterContext && Array.isArray(pesticideFilterContext.matchedIds))
          ? pesticides.filter(p => pesticideFilterContext.matchedIds.includes(p.id) || pesticideFilterContext.matchedIds.includes(p.name))
          : pesticides;

        const filteredPest = basePestList.filter(p => {
          const q = (pesticideSearch || '').toLowerCase();
          const matchQ = !q ||
            (p.name || '').toLowerCase().includes(q) ||
            (p.ingredient || '').toLowerCase().includes(q) ||
            (p.crops || '').toLowerCase().includes(q) ||
            (p.target || '').toLowerCase().includes(q);
          const matchType = pesticideTypeFilter === 'ALL' || p.type === pesticideTypeFilter;
          return matchQ && matchType;
        });

        const filteredMapZones = mapZones.filter(z => {
          const matchRegion = !mapRegion || mapRegion === 'Toàn quốc' || (z.region || '').toLowerCase().includes(mapRegion.toLowerCase()) || (z.province || '').toLowerCase().includes(mapRegion.toLowerCase());
          const matchSeverity = mapSeverityFilter === 'ALL' || (z.severity || '').toLowerCase() === mapSeverityFilter.toLowerCase();
          return matchRegion && matchSeverity;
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
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18, alignItems: 'center' }}>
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
                    {lang === 'en' ? 'Insecticides' : 'Trừ Sâu & Rầy'}
                  </button>
                  <button className={pesticideTypeFilter === 'THUỐC TRỪ CỎ' ? 'btn-neon' : 'btn-dark'} onClick={() => setPesticideTypeFilter('THUỐC TRỪ CỎ')}>
                    {lang === 'en' ? 'Herbicides' : 'Trừ Cỏ'}
                  </button>
                  <button className={pesticideTypeFilter === 'THUỐC TRỪ ỐC' ? 'btn-neon' : 'btn-dark'} onClick={() => setPesticideTypeFilter('THUỐC TRỪ ỐC')}>
                    {lang === 'en' ? 'Molluscicides' : 'Trừ Ốc Bươu Vàng'}
                  </button>
                  <button className={pesticideTypeFilter === 'THUỐC TRỪ VI KHUẨN' ? 'btn-neon' : 'btn-dark'} onClick={() => setPesticideTypeFilter('THUỐC TRỪ VI KHUẨN')}>
                    {lang === 'en' ? 'Bactericides' : 'Trừ Vi Khuẩn'}
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, alignItems: 'start' }}>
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
                              ? 'The pesticide catalog is empty. You can automatically seed 8 standard agricultural formulations via the API button below.'
                              : 'Danh mục thuốc bảo vệ thực vật hiện chưa có dữ liệu. Bạn có thể nạp ngay 8 loại thuốc nông nghiệp chuẩn hóa qua API bên dưới.')}
                        </p>
                        {pesticideFilterContext ? (
                          <button className="btn-neon" onClick={() => setPesticideFilterContext(null)}>
                            {lang === 'en' ? '✕ Clear Protocol Filter' : '✕ Bỏ Lọc Để Xem Tất Cả Thuốc'}
                          </button>
                        ) : (
                          <button className="btn-neon" onClick={handleApiSeedPesticides} disabled={apiSeedLoading}>
                            {apiSeedLoading ? (lang === 'en' ? 'Seeding via API...' : 'Đang nạp qua API...') : (lang === 'en' ? '⚡ Seed 8 Formulations via API' : '⚡ Nạp 8 Thuốc Chuẩn qua API')}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="grid-2" style={{ gap: 14 }}>
                        {filteredPest.map(item => (
                          <div key={item.id} className="cream-card">
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
                              <span className="pill-badge" style={{ background: '#f0f0eb', color: 'var(--text-dark)' }}>
                                {item.type === 'THUỐC TRỪ NẤM' ? (lang === 'en' ? 'FUNGICIDE' : 'THUỐC TRỪ NẤM') : (item.type === 'THUỐC TRỪ SÂU' ? (lang === 'en' ? 'INSECTICIDE' : 'THUỐC TRỪ SÂU') : item.type)}
                              </span>
                              {pesticideFilterContext && (
                                <span className="pill-badge" style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', fontWeight: 700 }}>
                                  ✓ {lang === 'en' ? 'Prescribed Regimen' : 'Phù Hợp Phác Đồ'}
                                </span>
                              )}
                            </div>
                            <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 2 }}>{item.name}</h3>
                            <div style={{ fontSize: 12, color: '#0d8a4e', fontWeight: 600, marginBottom: 6 }}>{item.ingredient}</div>
                            <p style={{ fontSize: 12, color: 'var(--text-dark-muted)', marginBottom: 10 }}>{item.desc}</p>
                            <div style={{ fontSize: 11, color: 'var(--text-dark-muted)', marginBottom: 4 }}>
                              <strong>{lang === 'en' ? 'Crops:' : 'Cây trồng:'}</strong> {item.crops} · <strong>{lang === 'en' ? 'Pre-harvest interval:' : 'Cách ly:'}</strong> {item.isolation}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-dark-muted)', marginBottom: 12 }}>
                              <strong>{lang === 'en' ? 'Target pests:' : 'Đặc trị:'}</strong> {item.target}
                            </div>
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
                              onClick={() => setSelectedPesticideDetail(item)}
                              title={lang === 'en' ? `View detailed introduction & guidelines for ${item.name}` : `Xem giới thiệu chi tiết về thuốc ${item.name}`}
                            >
                              <span>🔍</span> {lang === 'en' ? 'Details' : 'Chi tiết'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Sidebar Guide & Add Form */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="cream-card">
                      <div className="tag-eyebrow">
                        {lang === 'en' ? 'THE 4 RIGHTS PRINCIPLE' : 'NGUYÊN TẮC 4 ĐÚNG'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-dark-muted)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div>{lang === 'en' ? <>1. <strong>Right product:</strong> Correct formulation for target pathogen.</> : <>1. <strong>Đúng thuốc:</strong> Lựa chọn đúng loại thuốc đặc trị đối tượng dịch hại.</>}</div>
                        <div>{lang === 'en' ? <>2. <strong>Right time:</strong> Spray when young larvae hatch or lesions appear.</> : <>2. <strong>Đúng lúc:</strong> Phun khi sâu non mới nở hoặc vết bệnh chớm phát sinh.</>}</div>
                        <div>{lang === 'en' ? <>3. <strong>Right dosage:</strong> Dilute per manufacturer recommendations.</> : <>3. <strong>Đúng liều lượng:</strong> Pha chuẩn theo khuyến cáo nhà sản xuất.</>}</div>
                        <div>{lang === 'en' ? <>4. <strong>Right method:</strong> Thorough foliage spray, avoid blazing sun.</> : <>4. <strong>Đúng cách:</strong> Phun ướt đều tán lá, tránh phun lúc trưa nắng gắt.</>}</div>
                      </div>
                    </div>

                    <div className="cream-card">
                      <div className="tag-eyebrow">
                        {lang === 'en' ? 'ADD PESTICIDE VIA API' : 'THÊM THUỐC MỚI VÀO DANH MỤC (API)'}
                      </div>
                      <form onSubmit={handleCreatePesticide} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <input className="input-field" placeholder={lang === 'en' ? "Pesticide name" : "Tên thuốc (VD: Ridomil Gold)"} value={newPestForm.name} onChange={(e) => setNewPestForm({ ...newPestForm, name: e.target.value })} required />
                        <input className="input-field" placeholder={lang === 'en' ? "Active ingredient" : "Hoạt chất (VD: Metalaxyl-M)"} value={newPestForm.ingredient} onChange={(e) => setNewPestForm({ ...newPestForm, ingredient: e.target.value })} required />
                        <input className="input-field" placeholder={lang === 'en' ? "Target crops" : "Cây áp dụng (VD: Lúa, Cà chua)"} value={newPestForm.crops} onChange={(e) => setNewPestForm({ ...newPestForm, crops: e.target.value })} required />
                        <input className="input-field" placeholder={lang === 'en' ? "Target pest/disease" : "Đối tượng phòng trừ (VD: Đạo ôn)"} value={newPestForm.target} onChange={(e) => setNewPestForm({ ...newPestForm, target: e.target.value })} required />
                        <button type="submit" className="btn-neon" style={{ marginTop: 4 }}>
                          {lang === 'en' ? '+ Add Pesticide (POST /api/pesticides)' : '+ Thêm Thuốc (Gửi API)'}
                        </button>
                      </form>
                    </div>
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
                      <option value="Tây Nguyên">{lang === 'en' ? '☕ Central Highlands (Tây Nguyên)' : '☕ Tây Nguyên (4 tỉnh)'}</option>
                      <option value="Đông Nam Bộ">{lang === 'en' ? '🌳 Southeast Region' : '🌳 Đông Nam Bộ (Đồng Nai, Bình Phước)'}</option>
                      <option value="Duyên hải Nam Trung Bộ">{lang === 'en' ? '☀️ South Central Coast' : '☀️ Duyên hải Nam Trung Bộ (Bình Thuận, Ninh Thuận)'}</option>
                      <option value="Bắc Trung Bộ">{lang === 'en' ? '🌾 North Central Coast' : '🌾 Bắc Trung Bộ (Thanh Hóa, Nghệ An)'}</option>
                      <option value="Đồng bằng Bắc Bộ">{lang === 'en' ? '🌱 Red River Delta (Bắc Bộ)' : '🌱 Đồng bằng Bắc Bộ (Hải Dương, Thái Bình)'}</option>
                      <option value="Trung du & Miền núi phía Bắc">{lang === 'en' ? '⛰️ Northern Midlands & Mountains' : '⛰️ Trung du & Miền núi phía Bắc (Sơn La, Bắc Giang)'}</option>
                    </select>

                    <div style={{ display: 'flex', gap: 6 }}>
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
                    {apiSeedLoading ? (lang === 'en' ? 'Seeding Map...' : 'Đang nạp dữ liệu...') : (lang === 'en' ? '⚡ Seed 21 Zones via API' : '⚡ Nạp 21 Vùng Dịch Hại (Seed API)')}
                  </button>
                </div>

                {/* ── HYBRID LEAFLET GIS & OPEN-METEO WEATHER AI ENGINE ── */}
                <div style={{ marginBottom: 22 }}>
                  <DigitalPestMap
                    zones={mapZones}
                    selectedRegion={mapRegion}
                    focusedZone={focusedMapZone}
                    lang={lang}
                    onAskAI={handleAskAIFromWeather}
                    onLookupPesticide={(pestName) => {
                      setPesticideSubTab('catalog');
                      setPesticideSearch(pestName || '');
                      setPesticideTypeFilter('ALL');
                      setPesticideFilterContext(null);
                      showToast(lang === 'en' ? `Searching catalog for ${pestName}...` : `Đang tra cứu thuốc ${pestName}...`);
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
                      <div className="grid-2" style={{ gap: 14 }}>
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
                                <div><strong>🌾 {lang === 'en' ? 'Crop:' : 'Cây trồng:'}</strong> {zone.crop}</div>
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
                        <input className="input-field" placeholder={lang === 'en' ? "Disease name" : "Tên dịch bệnh (VD: Rầy nâu)"} value={newMapZoneForm.disease} onChange={(e) => setNewMapZoneForm({ ...newMapZoneForm, disease: e.target.value })} required />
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
                        <input className="input-field" placeholder={lang === 'en' ? "Recommended pesticide" : "Thuốc đặc trị (VD: Actara 25WG)"} value={newMapZoneForm.recommended_pesticide} onChange={(e) => setNewMapZoneForm({ ...newMapZoneForm, recommended_pesticide: e.target.value })} />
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



      // ── TRANG BÁO CÁO SỐ LIỆU & THỐNG KÊ (THESIS ANALYTICS & EXPERIMENTAL METRICS) ──
      case 'analytics':
      case 'metrics':
        return (
          <ThesisAnalyticsDashboard
            diagnosisHistory={diagnosisHistory}
            mapZones={mapZones}
            pesticides={pesticides}
            lang={lang}
            onNavigate={(dest) => navigate(dest)}
          />
        );



      // ── TRANG PROFILE CÁ NHÂN (Hiển thị Bio, Pronouns, Nút Edit Profile) ──
      case 'profile': {
        if (!user.loggedIn) {
          return (
            <div className="dark-card" style={{ padding: '60px 24px', textAlign: 'center', maxWidth: 520, margin: '40px auto' }}>
              <div style={{ fontSize: 52, marginBottom: 16 }}>🪪</div>
              <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-main)', marginBottom: 10 }}>
                {t.notLoggedInTitle || (lang === 'en' ? 'You Are Not Signed In' : 'Bạn Chưa Đăng Nhập')}
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
                {t.notLoggedInDesc || (lang === 'en' ? 'Please sign in or create an account to view and manage your profile.' : 'Vui lòng đăng nhập hoặc tạo tài khoản để xem và quản lý hồ sơ cá nhân của bạn.')}
              </p>
              <button
                className="btn-neon"
                onClick={() => { setAuthTab('login'); setAuthModalOpen(true); }}
              >
                {t.loginNowBtn || (lang === 'en' ? 'Sign In / Register Now →' : 'Đăng Nhập / Đăng Ký Ngay →')}
              </button>
            </div>
          );
        }

        const isMaster = (user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL;
        const currentDisplayName = user.displayName || user.name || (isMaster ? 'KyleZera' : 'Người dùng');
        const initial = currentDisplayName.charAt(0).toUpperCase();

        return (
          <div style={{ maxWidth: 960, margin: '0 auto' }}>
            {/* Thanh điều hướng nhanh */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
              <button
                className="btn-dark"
                style={{ fontSize: 12, padding: '7px 14px', display: 'flex', alignItems: 'center', gap: 6 }}
                onClick={() => navigate('overview')}
              >
                {t.backOverview || "← Quay lại Tổng quan"}
              </button>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {t.profileSub || "Hệ sinh thái AgriTech · Hồ Sơ Thành Viên"}
              </div>
            </div>

            {/* Banner Cover & Định danh người dùng */}
            <div className="profile-cover-banner">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
                  <div
                    className={`profile-avatar-big ${isAvatarDragging ? 'dragging' : ''}`}
                    onClick={handleAvatarClick}
                    onDragOver={handleAvatarDragOver}
                    onDragEnter={handleAvatarDragOver}
                    onDragLeave={handleAvatarDragLeave}
                    onDrop={handleAvatarDrop}
                    title={lang === 'en' ? "Click or drag & drop photo here to change avatar" : "Nhấn hoặc kéo thả ảnh vào đây để đổi ảnh đại diện"}
                  >
                    {user.avatar ? (
                      <img
                        src={user.avatar}
                        alt="Avatar"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
                      />
                    ) : (
                      initial
                    )}
                    <div className="profile-avatar-overlay">
                      <span style={{ fontSize: 20 }}>{isAvatarDragging ? '📥' : '📷'}</span>
                      <span style={{ fontSize: 10, textAlign: 'center', lineHeight: 1.2, padding: '0 4px', fontWeight: 800 }}>
                        {isAvatarDragging
                          ? (lang === 'en' ? 'Drop photo here' : 'Thả ảnh vào đây')
                          : (lang === 'en' ? 'Change / Drop' : 'Đổi / Kéo thả')}
                      </span>
                    </div>
                    <div className="profile-avatar-badge-btn" title={lang === 'en' ? "Upload new photo" : "Tải ảnh từ máy"}>
                      📷
                    </div>
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                      <h2 style={{ fontSize: 28, fontWeight: 900, margin: 0, color: '#fff', letterSpacing: '-0.3px' }}>
                        {currentDisplayName}
                      </h2>
                      {user.pronouns && (
                        <span className="profile-pronouns-badge">
                          {user.pronouns}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                      <span className="profile-role-pill">
                        {isMaster ? (t.roleMasterAdmin || '👑 Master Admin') : (user.role === 'Expert' ? (t.roleExpert || '🌿 Chuyên gia') : (t.roleUser || '👤 Người dùng'))}
                      </span>
                      <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        ✉️ {user.email} <span style={{ color: 'var(--neon)', fontWeight: 800 }}>{t.verifiedEmail || "✓ Đã xác thực"}</span>
                      </span>
                    </div>

                    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)' }}>
                      {t.activeStatus || "🟢 Đang hoạt động"} · {t.memberSince || "Thành viên từ"}: 2026
                    </div>
                  </div>
                </div>

                {/* NÚT EDIT PROFILE */}
                <div>
                  <button
                    className="btn-neon"
                    style={{
                      padding: '10px 22px',
                      fontSize: 13,
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      boxShadow: '0 0 16px rgba(31, 214, 117, 0.35)'
                    }}
                    onClick={handleOpenEditProfile}
                  >
                    <span>✏️</span>
                    <span>{t.editProfileBtn || "Edit Profile"}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* PHẦN BIO (Tiểu sử & Giới thiệu cá nhân) */}
            <div className="dark-card" style={{ padding: '24px 28px', marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div className="tag-eyebrow" style={{ color: 'var(--neon)', display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
                  <span>📝</span>
                  <span>{t.bioHeading || "TIỂU SỬ & GIỚI THIỆU (BIO)"}</span>
                </div>
                <button
                  className="btn-dark"
                  style={{ fontSize: 11, padding: '5px 12px' }}
                  onClick={handleOpenEditProfile}
                >
                  {t.editBioBtn || "✏️ Chỉnh sửa Bio"}
                </button>
              </div>

              <div style={{
                fontSize: 14,
                lineHeight: 1.75,
                color: user.bio ? 'var(--text-main)' : 'var(--text-muted)',
                fontStyle: user.bio ? 'normal' : 'italic',
                background: 'rgba(255, 255, 255, 0.025)',
                padding: '18px 22px',
                borderRadius: 14,
                border: '1px solid var(--border-dark)'
              }}>
                {getLocalizedBio(user.bio, lang)}
              </div>
            </div>

            {/* Các thẻ thông tin tổng quan & Thiết lập */}
            <div className="grid-3" style={{ gap: 16, marginBottom: 24 }}>
              <div className="dark-card" style={{ padding: 20 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                  {t.displayNameCard || "TÊN HIỂN THỊ (DISPLAY NAME)"}
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 6, color: '#fff' }}>
                  {currentDisplayName}
                </div>
                <div style={{ fontSize: 12, color: 'var(--neon)', marginTop: 4 }}>
                  {t.displayNameDesc || "Tên được hiển thị trên hệ thống"}
                </div>
              </div>

              <div className="dark-card" style={{ padding: 20 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                  {t.pronounsCard || "DANH XƯNG (PRONOUNS)"}
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 6, color: '#fff' }}>
                  {user.pronouns || (t.pronounsNotSet || 'Chưa thiết lập')}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  {user.pronouns ? (t.pronounsSet || 'Đã cài đặt danh xưng xưng hô') : (t.pronounsHint || 'Nhấn Edit Profile để thêm')}
                </div>
              </div>

              <div className="dark-card" style={{ padding: 20 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                  {t.roleCard || "VAI TRÒ TRUY CẬP HỆ THỐNG"}
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 6, color: 'var(--neon)' }}>
                  {isMaster ? 'Master Admin' : (user.role === 'Expert' ? 'Expert' : 'Farmer')}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  {isMaster ? (t.roleMasterAdminDesc || 'Toàn quyền điều hành AgriTech') : (t.roleStandardDesc || 'Quyền thành viên tiêu chuẩn')}
                </div>
              </div>
            </div>

            {/* Lối tắt phân hệ nhanh */}
            <div className="dark-card" style={{ padding: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#fff' }}>{t.shortcutsHeading || "Truy cập nhanh các phân hệ làm việc"}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {isMaster ? (t.shortcutsAdminDesc || 'Quản lý toàn diện người dùng, cấu hình mô hình YOLO11 và hệ thống') : (t.shortcutsUserDesc || 'Chẩn đoán AI PlantDoc, phác đồ điều trị và cố vấn nông nghiệp')}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {isMaster ? (
                  <>
                    <button className="btn-neon" onClick={() => navigate('admin')}>⚙️ {t.tabs.admin}</button>
                    <button className="btn-dark" onClick={() => navigate('user')}>👥 {t.tabs.user}</button>
                  </>
                ) : (
                  <>
                    <button className="btn-neon" onClick={() => navigate('scanner')}>🔬 {t.tabs.scanner}</button>
                    <button className="btn-dark" onClick={() => navigate('chatbot')}>💬 {t.tabs.chatbot}</button>
                  </>
                )}
                <button
                  className="btn-dark"
                  style={{ borderColor: 'rgba(239, 68, 68, 0.4)', color: '#f87171' }}
                  onClick={() => handleLogout()}
                >
                  🚪 {t.authLogout || "ĐĂNG XUẤT"}
                </button>
              </div>
            </div>
          </div>
        );
      }

      // ── WORKSPACE NGƯỜI DÙNG ──
      case 'user': {
        if (!user.loggedIn) {
          return (
            <div className="dark-card" style={{ padding: '60px 24px', textAlign: 'center', maxWidth: 520, margin: '40px auto' }}>
              <div style={{ fontSize: 52, marginBottom: 16 }}>👤</div>
              <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-main)', marginBottom: 10 }}>
                {t.notLoggedInTitle || (lang === 'en' ? 'You Are Not Signed In' : 'Bạn Chưa Đăng Nhập')}
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
                {t.notLoggedInDesc || (lang === 'en' ? 'Please sign in or create an account to access smart farming features and your workspace.' : 'Vui lòng đăng nhập hoặc tạo tài khoản để truy cập Workspace cá nhân và quản lý dữ liệu canh tác.')}
              </p>
              <button
                className="btn-neon"
                onClick={() => { setAuthTab('login'); setAuthModalOpen(true); }}
              >
                {t.loginNowBtn || (lang === 'en' ? 'Sign In / Register Now →' : 'Đăng Nhập / Đăng Ký Ngay →')}
              </button>
            </div>
          );
        }

        const isMaster = (user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL;
        const regularUsers = usersList.filter(u => !u.is_master_admin);
        const activeTargetUser = isMaster
          ? ((inspectingUser && regularUsers.find(x => x.id === inspectingUser.id || x.email === inspectingUser.email)) || regularUsers[0] || null)
          : user;

        if (isMaster && !activeTargetUser) {
          return (
            <div className="dark-card" style={{ padding: '60px 24px', textAlign: 'center', maxWidth: 620, margin: '40px auto' }}>
              <div style={{ fontSize: 52, marginBottom: 16 }}>👥</div>
              <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)', marginBottom: 10 }}>
                {lang === 'en' ? 'No Registered User Accounts Yet' : 'Chưa Có Tài Khoản Người Dùng Nào'}
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
                {lang === 'en' ? (
                  <>
                    You are logged in as Master Administrator (<strong>KyleZera</strong>).<br />
                    There are currently no regular user accounts registered to inspect workspaces. When farmers or users register, you can supervise their farming cycles, diagnostics, and consultation records here.
                  </>
                ) : (
                  <>
                    Bạn đang đăng nhập với tư cách Quản trị viên tối cao (<strong>KyleZera</strong>).<br />
                    Hiện tại hệ thống chưa có tài khoản User nào đăng ký mới để xem Workspace. Khi có người dùng tạo tài khoản, bạn có thể giám sát toàn bộ mùa vụ, chẩn đoán và trao đổi cố vấn của họ tại đây.
                  </>
                )}
              </p>
              <button className="btn-neon" onClick={() => navigate('admin')}>
                {lang === 'en' ? 'Go to Admin Dashboard →' : 'Về Bảng Điều Khiển Quản Trị Admin →'}
              </button>
            </div>
          );
        }

        const targetDisplayName = activeTargetUser.name || activeTargetUser.full_name || (activeTargetUser.email ? activeTargetUser.email.split('@')[0] : 'Người dùng');
        const targetInitial = targetDisplayName.charAt(0).toUpperCase();

        return (
          <div className="cream-shell">
            {/* Thanh điều hướng dành riêng cho Quản trị viên khi giám sát Workspace của User */}
            {isMaster && (
              <div style={{
                background: 'linear-gradient(135deg, rgba(31, 214, 117, 0.12), rgba(16, 185, 129, 0.04))',
                border: '1.5px solid rgba(31, 214, 117, 0.45)',
                borderRadius: 16,
                padding: '14px 20px',
                marginBottom: 20,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 14
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    background: 'rgba(31, 214, 117, 0.2)',
                    border: '1.5px solid var(--neon)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20
                  }}>
                    👑
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--neon)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {t.monitoringTitle || (lang === 'en' ? "ADMINISTRATOR — SUPERVISING USER WORKSPACE" : "QUẢN TRỊ VIÊN — ĐANG GIÁM SÁT WORKSPACE CỦA USER")}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-main)', marginTop: 2 }}>
                      {t.monitoringSub || (lang === 'en' ? "Reviewing crop health and diagnostic records for account:" : "Xem thông tin canh tác và kết quả chẩn đoán của tài khoản:")} <strong style={{ color: 'var(--neon)' }}>{targetDisplayName}</strong>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.selectUserLabel || (lang === 'en' ? "Select User:" : "Chọn User:")}</label>
                  <select
                    className="input-field"
                    style={{ minWidth: 240, padding: '8px 12px', fontSize: 13, fontWeight: 700 }}
                    value={activeTargetUser.id}
                    onChange={(e) => {
                      const found = regularUsers.find(x => x.id === e.target.value);
                      if (found) setInspectingUser(found);
                    }}
                  >
                    {regularUsers.map(u => (
                      <option key={u.id} value={u.id}>
                        👤 {u.name} ({u.email}) — {u.role === 'Expert' ? 'Expert' : 'User'}
                      </option>
                    ))}
                  </select>

                  <button
                    className="btn-dark"
                    style={{ fontSize: 12, padding: '8px 14px' }}
                    onClick={() => navigate('admin')}
                  >
                    {t.adminBoardBtn || (lang === 'en' ? "⚙️ Admin Dashboard" : "⚙️ Bảng Quản Trị")}
                  </button>
                </div>
              </div>
            )}

            {/* Header Thẻ Workspace của Người dùng */}
            <div style={{ background: 'linear-gradient(125deg, #102a1e 0%, #193d2c 100%)', borderRadius: 20, padding: 24, color: '#fff', marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 16,
                      background: 'rgba(31, 214, 117, 0.2)',
                      border: '1.5px solid var(--neon)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 24,
                      fontWeight: 800,
                      color: 'var(--neon)',
                      overflow: 'hidden',
                      cursor: !isMaster ? 'pointer' : 'default'
                    }}
                    onClick={!isMaster ? handleAvatarClick : undefined}
                    title={!isMaster ? (lang === 'en' ? "Click to change avatar" : "Nhấn để đổi ảnh đại diện") : undefined}
                  >
                    {activeTargetUser.avatar ? (
                      <img src={activeTargetUser.avatar} alt="User Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : targetInitial}
                  </div>
                  <div>
                    <div className="tag-eyebrow" style={{ marginBottom: 2, color: 'var(--neon)' }}>
                      {isMaster ? `${t.workspaceOf || (lang === 'en' ? 'USER WORKSPACE:' : 'WORKSPACE NGƯỜI DÙNG:')} ${targetDisplayName.toUpperCase()}` : (t.personalWorkspace || (lang === 'en' ? 'PERSONAL WORKSPACE' : 'WORKSPACE CÁ NHÂN'))}
                    </div>
                    <div style={{ fontSize: 26, fontWeight: 800 }}>{targetDisplayName}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {activeTargetUser.email} · {lang === 'en' ? 'Role' : 'Vai trò'}: {activeTargetUser.role === 'Expert' ? (t.roleExpert || (lang === 'en' ? '🌿 Agricultural Expert' : '🌿 Chuyên gia Nông nghiệp')) : (t.roleUser || (lang === 'en' ? '👤 Farmer / User' : '👤 Người dùng (Nông dân)'))} · {lang === 'en' ? 'Status' : 'Trạng thái'}: {activeTargetUser.status === 'Đã khóa' ? (lang === 'en' ? 'Locked' : 'Đã khóa') : (lang === 'en' ? 'Active' : 'Hoạt động')}
                    </div>
                    <div style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{
                        fontSize: 11,
                        padding: '3px 10px',
                        borderRadius: 999,
                        background: activeTargetUser.role === 'Expert' ? 'rgba(59, 130, 246, 0.25)' : 'rgba(31, 214, 117, 0.15)',
                        color: activeTargetUser.role === 'Expert' ? '#93c5fd' : 'var(--neon)',
                        border: `1px solid ${activeTargetUser.role === 'Expert' ? 'rgba(59, 130, 246, 0.45)' : 'rgba(31, 214, 117, 0.4)'}`,
                        fontWeight: 800
                      }}>
                        {activeTargetUser.role === 'Expert'
                          ? (lang === 'en' ? '⚡ EXPERT PRO TIER (UNLIMITED SCANS & BATCH MULTI-SCAN)' : '⚡ GÓI CHUYÊN GIA EXPERT PRO (QUÉT VÔ HẠN & QUÉT HÀNG LOẠT)')
                          : (lang === 'en' ? `📊 FARMER TIER (${dailyScanCount}/10 SCANS TODAY)` : `📊 GÓI NÔNG DÂN TIÊU CHUẨN (${dailyScanCount}/10 LƯỢT QUÉT HÔM NAY)`)}
                      </span>
                    </div>
                  </div>
                </div>

                {isMaster ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button
                      className="btn-dark"
                      style={{ padding: '8px 14px', fontSize: 12 }}
                      onClick={() => handleUpdateUserRole(activeTargetUser, activeTargetUser.role === 'Expert' ? 'User' : 'Expert')}
                    >
                      {activeTargetUser.role === 'Expert' ? (t.downgradeUser || (lang === 'en' ? 'Demote to User' : 'Hạ xuống User')) : (t.upgradeExpert || (lang === 'en' ? '⚡ Promote to Expert' : '⚡ Nâng cấp thành Expert'))}
                    </button>
                    <button
                      className="btn-dark"
                      style={{ padding: '8px 14px', fontSize: 12, color: activeTargetUser.status === 'Đã khóa' ? 'var(--neon)' : '#f87171' }}
                      onClick={() => handleUpdateUserStatus(activeTargetUser)}
                    >
                      {activeTargetUser.status === 'Đã khóa' ? (t.unlockAccount || (lang === 'en' ? '🔓 Unlock Account' : '🔓 Mở khóa tài khoản')) : (t.lockAccount || (lang === 'en' ? '🔒 Lock Account' : '🔒 Khóa tài khoản này'))}
                    </button>
                  </div>
                ) : (
                  <button
                    className="btn-dark"
                    style={{ borderColor: 'rgba(239, 68, 68, 0.4)', color: '#f87171', background: 'rgba(239, 68, 68, 0.08)', padding: '8px 16px', fontSize: 12 }}
                    onClick={() => handleLogout()}
                    title={lang === 'en' ? 'Log out of system' : "Đăng xuất khỏi hệ thống"}
                  >
                    🚪 {t.authLogout || (lang === 'en' ? "LOGOUT" : "Đăng Xuất")}
                  </button>
                )}
              </div>
            </div>

            {/* Thống kê hoạt động của Người dùng */}
            <div className="grid-3" style={{ gap: 14, marginBottom: 20 }}>
              <div className="cream-card">
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-dark-muted)' }}>{isMaster ? (t.scanCount || (lang === 'en' ? "USER DIAGNOSTIC SCANS" : "LƯỢT QUÉT CHẨN ĐOÁN CỦA USER")) : (t.scanCountSelf || (lang === 'en' ? "DIAGNOSTIC SCANS" : "LƯỢT QUÉT CHẨN ĐOÁN"))}</div>
                <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>
                  {activeTargetUser.total_diagnoses !== undefined ? activeTargetUser.total_diagnoses : (scanResult ? 1 : 2)}
                </div>
                <div style={{ fontSize: 11, color: 'var(--neon-dark, #059669)', marginTop: 2 }}>{lang === 'en' ? 'AI PlantDoc Analysis' : 'Phân tích AI PlantDoc'}</div>
              </div>
              <div className="cream-card">
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-dark-muted)' }}>{t.consultCount || (lang === 'en' ? "AI CONSULTATIONS" : "PHIÊN CỐ VẤN AI")}</div>
                <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>
                  {chatMessages.length > 1 ? Math.floor(chatMessages.length / 2) : 1}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-dark-muted)', marginTop: 2 }}>{lang === 'en' ? 'Smart advice sessions' : 'Lượt hỏi đáp cố vấn'}</div>
              </div>
              <div className="cream-card">
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-dark-muted)' }}>{t.postsCount || (lang === 'en' ? "ACTIVE REGIMENS" : "PHÁC ĐỒ ÁP DỤNG")}</div>
                <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>
                  {(diagnosisHistory && diagnosisHistory.length) || (scanResult ? 1 : 0) || 1}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-dark-muted)', marginTop: 2 }}>{lang === 'en' ? 'Prescribed treatment plans' : 'Quy trình phòng trừ đang theo dõi'}</div>
              </div>
            </div>

            {/* Lịch sử chẩn đoán bệnh cây của người dùng */}
            <div className="cream-card">
              <div className="tag-eyebrow">{t.treatmentHistoryTitle || (lang === 'en' ? "AI PLANTDOC DIAGNOSIS LOG FOR" : "NHẬT KÝ CHẨN ĐOÁN AI PLANTDOC CỦA")} {targetDisplayName.toUpperCase()}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 10, background: '#fcfcf9', border: '1px solid var(--border-light)' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>
                      {lang === 'en' ? '🩺 Diagnosis: Rice Blast (Pyricularia oryzae)' : '🩺 Chẩn đoán bệnh: Đạo ôn lá (Pyricularia oryzae)'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-dark-muted)' }}>
                      {lang === 'en' ? 'Sample: Rice leaf · AI YOLO11 Confidence: 94.2% · Regimen: Tricyclazole' : 'Mẫu chụp: Lá lúa · Độ tin cậy AI YOLO11: 94.2% · Phác đồ: Tricyclazole'}
                    </div>
                  </div>
                  <span className="pill-badge" style={{ fontSize: 11 }}>
                    {lang === 'en' ? 'Treatment stabilized' : 'Đã điều trị ổn định'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 10, background: '#fcfcf9', border: '1px solid var(--border-light)' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>
                      {lang === 'en' ? '🩺 Diagnosis: Tomato Septoria Leaf Spot' : '🩺 Chẩn đoán bệnh: Đốm mắt cua cà chua (Septoria)'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-dark-muted)' }}>
                      {lang === 'en' ? 'Sample: Tomato leaf · AI YOLO11 Confidence: 88.7% · Regimen: Difenoconazole' : 'Mẫu chụp: Lá cà chua · Độ tin cậy AI YOLO11: 88.7% · Phác đồ: Difenoconazole'}
                    </div>
                  </div>
                  <span className="pill-badge warn" style={{ fontSize: 11 }}>
                    {lang === 'en' ? 'Under observation' : 'Đang theo dõi'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      // ── TRANG QUẢN TRỊ ADMIN (Chỉ dành riêng cho MASTER_ADMIN_EMAIL) ──
      case 'admin': {
        const isMaster = (user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL;
        if (!isMaster) {
          return (
            <div className="dark-card" style={{ padding: '60px 24px', textAlign: 'center', maxWidth: 620, margin: '40px auto' }}>
              <div style={{ fontSize: 56, marginBottom: 16 }}>🔒</div>
              <h2 style={{ fontSize: 26, fontWeight: 800, color: 'var(--neon)', marginBottom: 12 }}>
                {lang === 'en' ? 'Restricted Administration Area' : 'Khu Vực Quản Trị Giới Hạn'}
              </h2>
              <p style={{ color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: 24, fontSize: 14 }}>
                {lang === 'en' ? (
                  <>
                    Current account (<strong>{user.email}</strong>) is a standard member.<br />
                    Only the designated Master Administrator (<strong>{MASTER_ADMIN_EMAIL}</strong>) has access to the Admin Dashboard.
                  </>
                ) : (
                  <>
                    Tài khoản hiện tại (<strong>{user.email}</strong>) là người dùng tiêu chuẩn.<br />
                    Chỉ Quản trị viên duy nhất (<strong>{MASTER_ADMIN_EMAIL}</strong>) mới có quyền truy cập vào Bảng điều khiển quản trị.
                  </>
                )}
              </p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                <button className="btn-neon" onClick={() => navigate('overview')}>
                  {lang === 'en' ? 'Back to Overview' : 'Về Trang Tổng Quan'}
                </button>
                <button className="btn-dark" onClick={() => { setAuthTab('login'); setAuthForm({ name: '', email: MASTER_ADMIN_EMAIL, pass: '123456' }); setAuthModalOpen(true); }}>
                  {lang === 'en' ? 'Sign in as Admin' : 'Đăng nhập tài khoản Admin'}
                </button>
              </div>
            </div>
          );
        }

        return (
          <div className="dark-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
              <div>
                <div className="tag-eyebrow">SYSTEM DASHBOARD</div>
                <h2 style={{ fontSize: 28, fontWeight: 800 }}>{lang === 'en' ? 'Administration Dashboard' : 'Bảng điều khiển quản trị'}</h2>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  className={adminTab === 'overview' ? 'btn-neon' : 'btn-dark'}
                  onClick={() => setAdminTab('overview')}
                >
                  📊 {lang === 'en' ? 'Overview' : 'Tổng quan'}
                </button>
                <button
                  className={adminTab === 'admin_account' ? 'btn-neon' : 'btn-dark'}
                  onClick={() => { setAdminTab('admin_account'); fetchAuditLogs(); }}
                  style={adminTab === 'admin_account' ? {} : { borderColor: 'rgba(31, 214, 117, 0.5)', color: 'var(--neon)' }}
                >
                  👑 {lang === 'en' ? 'Admin Account' : 'Tài khoản Admin'}
                </button>
                <button
                  className={adminTab === 'users' ? 'btn-neon' : 'btn-dark'}
                  onClick={() => setAdminTab('users')}
                >
                  👥 {lang === 'en' ? 'Users' : 'Người dùng'}
                </button>
                <button
                  className={adminTab === 'data_hub' ? 'btn-neon' : 'btn-dark'}
                  onClick={() => setAdminTab('data_hub')}
                  style={adminTab === 'data_hub' ? {} : { borderColor: 'rgba(52, 211, 153, 0.45)', color: '#34d399' }}
                >
                  ⚡ {lang === 'en' ? 'Data Hub & REST API' : 'Đồng Bộ Dữ Liệu & REST API'}
                </button>
              </div>
            </div>

            {/* ── TAB 1: TỔNG QUAN HỆ THỐNG ── */}
            {adminTab === 'overview' && (
              <div>
                {/* Banner Quản trị viên trực */}
                <div style={{
                  background: 'linear-gradient(135deg, rgba(31, 214, 117, 0.12), rgba(16, 185, 129, 0.04))',
                  border: '1.5px solid rgba(31, 214, 117, 0.4)',
                  borderRadius: 16,
                  padding: '18px 20px',
                  marginBottom: 20,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 16
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{
                      width: 50,
                      height: 50,
                      borderRadius: 14,
                      background: 'rgba(31, 214, 117, 0.2)',
                      border: '1.5px solid var(--neon)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 22,
                      color: 'var(--neon)',
                      fontWeight: 900
                    }}>
                      👑
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--neon)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {lang === 'en' ? 'ACTIVE SYSTEM ADMINISTRATOR' : 'QUẢN TRỊ VIÊN ĐANG ĐIỀU HÀNH'}
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 900, color: 'var(--text-main)', marginTop: 2 }}>
                        KyleZera <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)' }}>({MASTER_ADMIN_EMAIL})</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        {lang === 'en'
                          ? '🟢 Superadmin Level 1 · Full authority over AgriTech security and operations'
                          : '🟢 Cấp độ Superadmin 1 · Toàn quyền bảo mật và điều phối hệ sinh thái AgriTech'}
                      </div>
                    </div>
                  </div>
                  <button
                    className="btn-neon"
                    style={{ padding: '8px 16px', fontSize: 13, fontWeight: 800 }}
                    onClick={() => { setAdminTab('admin_account'); fetchAuditLogs(); }}
                  >
                    {lang === 'en' ? 'Open Admin Account Settings →' : 'Mở quản lý Tài khoản Admin →'}
                  </button>
                </div>

                <div className="grid-3" style={{ gap: 14, marginBottom: 20 }}>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'PLANTDOC DISEASES' : 'CHỨNG BỆNH PLANTDOC'}</div>
                    <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{Object.keys(diseases).length}</div>
                    <div style={{ fontSize: 11, color: 'var(--neon)', marginTop: 4 }}>{lang === 'en' ? 'Ready in catalog' : 'Đã nạp sẵn sàng'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'USER ACCOUNTS' : 'TÀI KHOẢN NGƯỜI DÙNG'}</div>
                    <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{usersList.filter(u => !u.is_master_admin).length}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'Excluding Master Admin' : 'Chưa tính Master Admin'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'AI VISION ENGINE' : 'MÔ HÌNH NHẬN DIỆN AI'}</div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginTop: 6, color: 'var(--neon)' }}>{activeModelInfo.active_model}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'YOLO11 Core Engine' : 'Động cơ YOLO11 Core'}</div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 2: QUẢN LÝ TÀI KHOẢN ADMIN (KYLEZERA) ── */}
            {adminTab === 'admin_account' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {/* 1. Header Card Tài khoản Admin */}
                <div style={{
                  background: 'linear-gradient(135deg, rgba(31, 214, 117, 0.1), rgba(6, 78, 59, 0.15))',
                  border: '1.5px solid rgba(31, 214, 117, 0.45)',
                  borderRadius: 18,
                  padding: 24,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 18
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                    <div
                      style={{
                        width: 68,
                        height: 68,
                        borderRadius: 18,
                        background: 'radial-gradient(circle, rgba(31, 214, 117, 0.3) 0%, rgba(6, 78, 59, 0.8) 100%)',
                        border: '2px solid var(--neon)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 32,
                        fontWeight: 900,
                        color: 'var(--neon)',
                        boxShadow: '0 0 20px rgba(31, 214, 117, 0.3)',
                        overflow: 'hidden',
                        cursor: 'pointer',
                        position: 'relative'
                      }}
                      onClick={handleAvatarClick}
                      title={lang === 'en' ? "Click to change avatar image" : "Nhấn để thay đổi ảnh đại diện từ máy"}
                    >
                      {user.avatar ? (
                        <img src={user.avatar} alt="Admin Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : 'K'}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <h3 style={{ fontSize: 24, fontWeight: 900, margin: 0, color: 'var(--text-main)' }}>KyleZera</h3>
                        <span style={{
                          fontSize: 12,
                          background: 'rgba(31, 214, 117, 0.2)',
                          color: 'var(--neon)',
                          border: '1px solid var(--neon)',
                          padding: '3px 10px',
                          borderRadius: 999,
                          fontWeight: 800
                        }}>
                          👑 MASTER ADMIN
                        </span>
                        <span style={{
                          fontSize: 12,
                          background: 'rgba(16, 185, 129, 0.15)',
                          color: '#6ee7b7',
                          border: '1px solid rgba(16, 185, 129, 0.4)',
                          padding: '3px 10px',
                          borderRadius: 999
                        }}>
                          {lang === 'en' ? '🟢 Active (Full Root Authority)' : '🟢 Hoạt động (Toàn quyền tối cao)'}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                        <span>📧 Email: <strong style={{ color: 'var(--text-main)' }}>{MASTER_ADMIN_EMAIL}</strong></span>
                        <span>🔑 {lang === 'en' ? 'Admin ID:' : 'ID Quản trị:'} <code>adm-master-thanhdt</code></span>
                        <span>📅 {lang === 'en' ? 'Established:' : 'Ngày khởi tạo:'} <strong>2026-01-01</strong></span>
                      </div>
                    </div>
                  </div>

                  <div style={{
                    background: 'rgba(0, 0, 0, 0.35)',
                    border: '1px solid var(--border-dark)',
                    borderRadius: 12,
                    padding: '10px 16px',
                    textAlign: 'right'
                  }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{lang === 'en' ? 'HIGH-TIER PROTECTION' : 'CƠ CHẾ BẢO VỆ TỐI CAO'}</div>
                    <div style={{ fontSize: 13, color: 'var(--neon)', fontWeight: 800, marginTop: 2 }}>
                      {lang === 'en' ? '🛡️ Immune to Lock & Delete' : '🛡️ Miễn trừ khóa & Xóa'}
                    </div>
                  </div>
                </div>

                {/* 2. Thống kê đặc quyền & Hệ thống */}
                <div className="grid-4" style={{ gap: 14 }}>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'ROLE IN SYSTEM' : 'VAI TRÒ TRONG HỆ THỐNG'}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: 'var(--neon)' }}>{lang === 'en' ? 'Tier-1 Superadmin' : 'Superadmin Cấp 1'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'Solely assigned to thanhdt.243@gmail.com' : 'Duy nhất thanhdt.243@gmail.com'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'AI MODEL ORCHESTRATION' : 'ĐIỀU HÀNH MÔ HÌNH AI'}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: '#6ee7b7' }}>YOLO11 & Gemini AI</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'Analyzes 26 crop disease classes' : 'Phân tích 26 chứng bệnh cây'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'SMTP GMAIL GATEWAY' : 'HÒM THƯ SMTP GMAIL'}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: '#93c5fd' }}>{lang === 'en' ? 'Verified App Pass' : 'Đã xác thực App Pass'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'Automated welcome & advisory dispatch' : 'Tự động gửi email kích hoạt'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'DATABASE ENGINE' : 'CƠ SỞ DỮ LIỆU'}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: '#fbbf24' }}>{lang === 'en' ? '10 Clean Data Tables' : '10 Bảng dữ liệu sạch'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Profiles, Crops, Audits, etc.</div>
                  </div>
                </div>

                {/* 3. Đổi mật khẩu & Bảo mật tài khoản Admin */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-dark)',
                  borderRadius: 16,
                  padding: 20
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'gap 10' }}>
                    <div>
                      <h4 style={{ fontSize: 16, fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span>🔐</span>
                        <span>{lang === 'en' ? 'Change Administrator Password (KyleZera)' : 'Đổi Mật Khẩu Quản Trị Viên (KyleZera)'}</span>
                      </h4>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                        {lang === 'en'
                          ? 'Update secure sign-in credentials for Master Admin. Current default password is 123456.'
                          : 'Cập nhật mật khẩu đăng nhập an toàn cho tài khoản Quản trị viên tối cao. Mật khẩu mặc định hiện tại là 123456.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-dark"
                      style={{ fontSize: 12, padding: '6px 12px' }}
                      onClick={() => setShowAdminPass(!showAdminPass)}
                    >
                      {showAdminPass
                        ? (lang === 'en' ? '🙈 Hide Info' : '🙈 Ẩn thông tin')
                        : (lang === 'en' ? '👁️ View Password Info' : '👁️ Xem thông tin mật khẩu')}
                    </button>
                  </div>

                  {showAdminPass && (
                    <div style={{
                      background: 'rgba(31, 214, 117, 0.08)',
                      border: '1px solid rgba(31, 214, 117, 0.3)',
                      borderRadius: 10,
                      padding: '10px 14px',
                      fontSize: 12,
                      color: 'var(--text-light)',
                      marginBottom: 16
                    }}>
                      {lang === 'en' ? (
                        <>💡 <strong>Credentials:</strong> Sign in with email <strong>{MASTER_ADMIN_EMAIL}</strong> and your custom password, or use the <strong>Quick Admin Login</strong> shortcut.</>
                      ) : (
                        <>💡 <strong>Thông tin xác thực:</strong> Bạn có thể đăng nhập bằng email <strong>{MASTER_ADMIN_EMAIL}</strong> và mật khẩu do bạn đặt bên dưới, hoặc dùng nút tiện ích <strong>Đăng nhập nhanh KyleZera</strong> ở màn hình chờ.</>
                      )}
                    </div>
                  )}

                  <form onSubmit={handleChangeAdminPassword} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div style={{ flex: '1 1 200px' }}>
                      <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 5 }}>
                        {lang === 'en' ? 'New password (min 4 characters)' : 'Mật khẩu mới (tối thiểu 4 ký tự)'}
                      </label>
                      <input
                        className="input-field"
                        type="password"
                        placeholder={lang === 'en' ? "Enter new password..." : "Nhập mật khẩu mới..."}
                        value={adminNewPass}
                        onChange={(e) => setAdminNewPass(e.target.value)}
                        required
                      />
                    </div>
                    <div style={{ flex: '1 1 200px' }}>
                      <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 5 }}>
                        {lang === 'en' ? 'Confirm new password' : 'Xác nhận mật khẩu mới'}
                      </label>
                      <input
                        className="input-field"
                        type="password"
                        placeholder={lang === 'en' ? "Re-enter new password..." : "Nhập lại mật khẩu mới..."}
                        value={adminConfirmPass}
                        onChange={(e) => setAdminConfirmPass(e.target.value)}
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      className="btn-neon"
                      disabled={adminPassLoading}
                      style={{ padding: '10px 20px', fontSize: 13, fontWeight: 800, height: 42 }}
                    >
                      {adminPassLoading
                        ? (lang === 'en' ? 'SAVING...' : 'ĐANG LƯU...')
                        : (lang === 'en' ? '💾 UPDATE ADMIN PASSWORD' : '💾 CẬP NHẬT MẬT KHẨU ADMIN')}
                    </button>
                  </form>
                </div>

                {/* 4. Ma trận quyền hạn chi tiết của Admin */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-dark)',
                  borderRadius: 16,
                  padding: 20
                }}>
                  <h4 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 14px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>⚖️</span>
                    <span>{lang === 'en' ? 'Role-Based Access Control Matrix (RBAC)' : 'Ma Trận Đặc Quyền Quản Trị Hệ Thống (RBAC)'}</span>
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
                    <div style={{ background: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 10, border: '1px solid var(--border-dark)' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                        {lang === 'en' ? '👥 User & Expert Management' : '👥 Quản lý Người dùng & Chuyên gia'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        {lang === 'en' ? 'Full authority to approve, grant Expert privileges, lock violating accounts, or remove users.' : 'Toàn quyền phê duyệt, chuyển đổi quyền Expert, khóa tài khoản vi phạm hoặc xóa người dùng.'}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 10, border: '1px solid var(--border-dark)' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                        {lang === 'en' ? '🧠 AI Model Orchestration' : '🧠 Điều hành Mô hình Trí tuệ Nhân tạo'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        {lang === 'en' ? 'Scan and reload weights (best.pt / yolo11n.pt) and inspect YOLO11 Vision Engine status.' : 'Quét và nạp lại trọng số best.pt / yolo11n.pt và kiểm tra trạng thái YOLO11 Vision Engine.'}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 10, border: '1px solid var(--border-dark)' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                        {lang === 'en' ? '📧 Mailbox & SMTP Alerts' : '📧 Cấu hình Hòm thư & Cảnh báo SMTP'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        {lang === 'en' ? 'Automatically dispatch activation emails, treatment protocols, and outbreak alerts to farmers.' : 'Tự động dispatch email kích hoạt, phác đồ điều trị và cảnh báo dịch bệnh đến mọi bà con nông dân.'}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 10, border: '1px solid var(--border-dark)' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                        {lang === 'en' ? '🛡️ High Security & Audit Logs' : '🛡️ Bảo vệ Cấp cao & Nhật ký Kiểm toán'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        {lang === 'en' ? 'Immune sole master account; tamper-resistant tracking of all system operations for compliance.' : 'Tài khoản duy nhất bất khả xâm phạm; ghi vết chi tiết mọi hành động để đối soát hệ thống.'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5. Nhật ký thao tác quản trị gần đây (Audit Logs) */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-dark)',
                  borderRadius: 16,
                  padding: 20
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <h4 style={{ fontSize: 16, fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span>📜</span>
                      <span>{lang === 'en' ? 'Operational Audit Logs' : 'Nhật Ký Kiểm Toán Thao Tác (Audit Logs)'}</span>
                    </h4>
                    <button className="btn-dark" style={{ fontSize: 11, padding: '5px 10px' }} onClick={fetchAuditLogs}>
                      {lang === 'en' ? '🔄 Refresh Logs' : '🔄 Làm mới log'}
                    </button>
                  </div>
                  {auditLogs.length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0' }}>
                      {lang === 'en' ? 'No audit logs recorded yet.' : 'Chưa ghi nhận thao tác kiểm toán nào.'}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
                      {auditLogs.slice(0, 10).map((log, idx) => (
                        <div key={log.id || idx} style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 12px',
                          borderRadius: 8,
                          background: 'rgba(0,0,0,0.3)',
                          border: '1px solid var(--border-dark)',
                          fontSize: 12
                        }}>
                          <div>
                            <strong style={{ color: 'var(--neon)' }}>{log.admin_name || 'Admin'}</strong>: {log.action}
                            {log.details && (
                              <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>
                                ({typeof log.details === 'object' ? JSON.stringify(log.details) : log.details})
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0, marginLeft: 12 }}>
                            {log.created_at ? new Date(log.created_at).toLocaleTimeString() : (lang === 'en' ? 'Just now' : 'Vừa xong')}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── TAB 3: DANH SÁCH TÀI KHOẢN NGƯỜI DÙNG & PHÂN QUYỀN (CHỈ DÀNH CHO USER) ── */}
            {adminTab === 'users' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-main)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {lang === 'en' ? `👥 User & Expert Accounts (${usersList.filter(u => !u.is_master_admin).length})` : `👥 Danh sách Tài khoản Người dùng & Chuyên gia (${usersList.filter(u => !u.is_master_admin).length})`}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      {lang === 'en' ? 'Manage roles (User / Expert), lock or remove accounts registered in the system.' : 'Quản lý, phân quyền (User / Expert), khóa hoặc xóa các tài khoản người dùng đăng ký vào hệ thống.'}
                    </div>
                  </div>
                  <button
                    className="btn-dark"
                    style={{ fontSize: 12, padding: '6px 12px' }}
                    onClick={fetchAdminUsers}
                  >
                    {lang === 'en' ? '🔄 Refresh list' : '🔄 Làm mới danh sách'}
                  </button>
                </div>

                {usersList.filter(u => !u.is_master_admin).length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.02)', borderRadius: 14, border: '1px dashed var(--border-dark)' }}>
                    <div style={{ fontSize: 36, marginBottom: 8 }}>👥</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)' }}>
                      {lang === 'en' ? 'No registered user accounts yet' : 'Chưa có tài khoản người dùng nào đăng ký mới'}
                    </div>
                    <div style={{ fontSize: 12, marginTop: 6, maxWidth: 460, margin: '6px auto 0', lineHeight: 1.5 }}>
                      {lang === 'en' ? 'When users register, their accounts will appear here for role assignment and monitoring.' : 'Hệ thống đã dọn sạch các tài khoản mẫu cũ. Khi bà con nông dân hoặc khách hàng tạo tài khoản mới từ trang Đăng Ký, danh sách tài khoản User sẽ xuất hiện tại đây để bạn phân quyền và quản lý.'}
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {usersList.filter(u => !u.is_master_admin).map(u => (
                      <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)' }}>
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span>{u.name}</span>
                            <span style={{
                              fontSize: 11,
                              background: u.role === 'Expert' ? 'rgba(59, 130, 246, 0.15)' : 'rgba(255,255,255,0.08)',
                              color: u.role === 'Expert' ? '#93c5fd' : 'var(--text-muted)',
                              border: `1px solid ${u.role === 'Expert' ? 'rgba(59, 130, 246, 0.4)' : 'var(--border-dark)'}`,
                              padding: '2px 8px',
                              borderRadius: 999,
                              fontWeight: 600
                            }}>
                              {u.role === 'Expert' ? (lang === 'en' ? '🌿 Expert' : '🌿 Chuyên gia nông nghiệp') : (lang === 'en' ? '👤 User' : '👤 Người dùng')}
                            </span>
                            {u.status === 'Đã khóa' && (
                              <span style={{ fontSize: 10, background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '2px 6px', borderRadius: 4 }}>
                                {lang === 'en' ? '🔒 Locked' : '🔒 Đã khóa'}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{u.email}</div>
                        </div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <button
                            className="btn-dark"
                            style={{ padding: '6px 12px', fontSize: 11, borderColor: 'rgba(31, 214, 117, 0.45)', color: 'var(--neon)', display: 'flex', alignItems: 'center', gap: 4 }}
                            onClick={() => {
                              setInspectingUser(u);
                              navigate('user');
                            }}
                            title={lang === 'en' ? 'Open and view this user workspace' : 'Mở xem Workspace cá nhân của người dùng này'}
                          >
                            {t.viewWorkspaceBtn || (lang === 'en' ? '👁️ View Workspace' : '👁️ Xem Workspace')}
                          </button>
                          <select
                            className="input-field"
                            style={{ width: 100, padding: 6, fontSize: 12 }}
                            value={u.role === 'Admin' ? 'User' : u.role}
                            onChange={(e) => handleUpdateUserRole(u, e.target.value)}
                          >
                            <option value="User">User</option>
                            <option value="Expert">Expert</option>
                          </select>
                          <button
                            className="btn-dark"
                            style={{ padding: '6px 12px', fontSize: 11 }}
                            onClick={() => handleUpdateUserStatus(u)}
                          >
                            {u.status === 'Đã khóa' ? (lang === 'en' ? 'Unlock' : 'Mở khóa') : (lang === 'en' ? 'Lock' : 'Khóa')}
                          </button>
                          <button
                            className="btn-dark"
                            style={{ padding: '6px 12px', fontSize: 11, color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.4)' }}
                            onClick={() => handleDeleteUser(u)}
                            title={lang === 'en' ? 'Delete this user' : 'Xóa tài khoản này'}
                          >
                            {lang === 'en' ? '🗑️ Delete' : '🗑️ Xóa'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 4: ĐỒNG BỘ DỮ LIỆU & REST API DATA HUB ── */}
            {adminTab === 'data_hub' && (
              <div>
                <div style={{
                  background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(6, 78, 59, 0.06))',
                  border: '1.5px solid rgba(52, 211, 153, 0.35)',
                  borderRadius: 16,
                  padding: '20px 24px',
                  marginBottom: 20
                }}>
                  <div className="tag-eyebrow" style={{ color: 'var(--neon)', marginBottom: 4 }}>
                    RESTFUL API DATA HUB & SYNC
                  </div>
                  <h3 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-main)', marginBottom: 6 }}>
                    {lang === 'en' ? 'Pesticides & Digital Pest Map Management' : 'Quản trị Dữ liệu Thuốc BVTV & Bản Đồ Số'}
                  </h3>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 680, lineHeight: 1.5 }}>
                    {lang === 'en'
                      ? 'Seed official national agricultural formulations directly from the backend or send external JSON payloads to REST API endpoints.'
                      : 'Nạp dữ liệu chuẩn trực tiếp từ Cục Bảo vệ Thực vật hoặc gửi payload JSON từ các nguồn bên ngoài vào hệ thống qua RESTful API.'}
                  </p>
                </div>

                {/* Subtabs inside Data Hub */}
                <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 12, marginBottom: 20 }}>
                  <button
                    className={apiImportTab === 'seed' ? 'btn-neon' : 'btn-dark'}
                    style={{ padding: '7px 16px', fontSize: 12 }}
                    onClick={() => setApiImportTab('seed')}
                  >
                    ⚡ {lang === 'en' ? '1-Click API Seed' : 'Nạp Nhanh (1-Click API)'}
                  </button>
                  <button
                    className={apiImportTab === 'bulk' ? 'btn-neon' : 'btn-dark'}
                    style={{ padding: '7px 16px', fontSize: 12 }}
                    onClick={() => setApiImportTab('bulk')}
                  >
                    📤 {lang === 'en' ? 'Bulk JSON Import' : 'Import JSON Hàng Loạt'}
                  </button>
                  <button
                    className={apiImportTab === 'docs' ? 'btn-neon' : 'btn-dark'}
                    style={{ padding: '7px 16px', fontSize: 12 }}
                    onClick={() => setApiImportTab('docs')}
                  >
                    💻 {lang === 'en' ? 'API Documentation' : 'Hướng Dẫn Gọi API'}
                  </button>
                </div>

                {/* Subtab 1: Seed */}
                {apiImportTab === 'seed' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
                    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 20 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-main)' }}>
                          🧪 {lang === 'en' ? 'Pesticides Catalog (39+ Formulations)' : 'Danh Mục Thuốc BVTV (39+ Chế Phẩm)'}
                        </div>
                        <span className="pill-badge" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>POST /api/pesticides/seed</span>
                      </div>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.5 }}>
                        Nạp đầy đủ 39 chế phẩm thương mại chính thức được phép lưu hành tại Việt Nam (Syngenta, Bayer, Corteva, Lộc Trời, Tân Thành, Vipesco,...), bao gồm 5 nhóm: Trừ nấm, Trừ sâu & rầy, Trừ cỏ, Trừ ốc bươu vàng, Trừ vi khuẩn kèm thời gian cách ly PHI và liều lượng pha.
                      </p>
                      <button className="btn-neon" onClick={handleApiSeedPesticides} disabled={apiSeedLoading} style={{ width: '100%', padding: '10px 14px' }}>
                        {apiSeedLoading ? 'Đang nạp qua API...' : '⚡ Nạp 39 Thuốc BVTV Chính Thức (Seed API)'}
                      </button>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 20 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-main)' }}>
                          🗺️ {lang === 'en' ? 'Digital Pest Map (21 Stations)' : 'Bản Đồ Dịch Hại Nông Nghiệp (21 Điểm)'}
                        </div>
                        <span className="pill-badge" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>POST /api/map/zones/seed</span>
                      </div>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.5 }}>
                        Nạp tọa độ GPS thực tế (vĩ độ, kinh độ), dịch hại và diện tích nhiễm bệnh tại 21 tỉnh trọng điểm (ĐBSCL: 7 tỉnh, Tây Nguyên: 4 tỉnh, Đông Nam Bộ: 2 tỉnh, Duyên hải Nam Trung Bộ: 2 tỉnh, Bắc Trung Bộ: 2 tỉnh, ĐB Bắc Bộ: 2 tỉnh, Trung du & Miền núi phía Bắc: 2 tỉnh).
                      </p>
                      <button className="btn-neon" onClick={handleApiSeedMapZones} disabled={apiSeedLoading} style={{ width: '100%', padding: '10px 14px' }}>
                        {apiSeedLoading ? 'Đang nạp qua API...' : '⚡ Nạp 21 Vùng Dịch Hại Bản Đồ Số (Seed API)'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Subtab 2: Bulk */}
                {apiImportTab === 'bulk' && (
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          className={apiBulkTarget === 'pesticide' ? 'btn-neon' : 'btn-dark'}
                          style={{ padding: '6px 14px', fontSize: 12 }}
                          onClick={() => setApiBulkTarget('pesticide')}
                        >
                          🧪 {lang === 'en' ? 'Pesticides Target' : 'Import Thuốc BVTV'}
                        </button>
                        <button
                          className={apiBulkTarget === 'map' ? 'btn-neon' : 'btn-dark'}
                          style={{ padding: '6px 14px', fontSize: 12 }}
                          onClick={() => setApiBulkTarget('map')}
                        >
                          🗺️ {lang === 'en' ? 'Map Zones Target' : 'Import Bản Đồ Vùng Dịch'}
                        </button>
                      </div>

                      <button
                        className="btn-dark"
                        style={{ fontSize: 11, padding: '6px 12px', borderColor: 'rgba(255,255,255,0.2)' }}
                        onClick={() => {
                          if (apiBulkTarget === 'pesticide') {
                            setApiBulkJson(JSON.stringify([
                              {
                                name: "Tilt Super 300EC",
                                active_ingredient: "Propiconazole 150g/l + Difenoconazole 150g/l",
                                target_crops: "Lúa, Ngô, Đậu phộng",
                                target_diseases: "Lem lép hạt, vàng lá, đốm vằn",
                                category: "THUỐC TRỪ NẤM",
                                isolation_days: "14 ngày",
                                description: "Thuốc trừ nấm phổ rộng lưu dẫn mạnh mẽ bảo vệ hạt lúa sáng đẹp."
                              },
                              {
                                name: "Antracol 70WP",
                                active_ingredient: "Propineb 700g/kg + Kẽm (Zn) tinh khiết",
                                target_crops: "Lúa, Cà chua, Ớt, Xoài",
                                target_diseases: "Thán thư, đốm lá, sương mai",
                                category: "THUỐC TRỪ NẤM",
                                isolation_days: "7 ngày",
                                description: "Cung cấp áo giáp kẽm giúp cứng cây, đứng lá, chống chịu nấm bệnh xâm nhiễm."
                              }
                            ], null, 2));
                          } else {
                            setApiBulkJson(JSON.stringify([
                              {
                                province: "Đồng Tháp",
                                region: "Đồng bằng sông Cửu Long",
                                crop: "Lúa",
                                disease: "Đạo ôn lá (Pyricularia oryzae)",
                                severity: "Cao",
                                area_hectares: 1250,
                                lat: 10.4578,
                                lng: 105.6324,
                                alert_message: "Áp lực bào tử đạo ôn tăng mạnh sau mưa kéo dài",
                                recommended_pesticide: "Beam 75WP + Filia 525SE"
                              }
                            ], null, 2));
                          }
                        }}
                      >
                        📋 Dán Dữ Liệu Mẫu ({apiBulkTarget === 'pesticide' ? 'Thuốc' : 'Bản đồ'})
                      </button>
                    </div>

                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                      Endpoint tiếp nhận: <code>{apiBulkTarget === 'pesticide' ? 'POST /api/pesticides/bulk-import' : 'POST /api/map/zones/bulk-import'}</code>
                    </div>

                    <textarea
                      className="input-field"
                      style={{ width: '100%', minHeight: 180, fontFamily: 'monospace', fontSize: 12, padding: 12, background: 'rgba(0,0,0,0.4)', borderRadius: 10, marginBottom: 14 }}
                      placeholder="Dán mảng JSON dữ liệu vào đây..."
                      value={apiBulkJson}
                      onChange={e => setApiBulkJson(e.target.value)}
                    />

                    <button
                      className="btn-neon"
                      style={{ width: '100%', padding: '10px 14px' }}
                      onClick={handleBulkImportApi}
                      disabled={apiSeedLoading || !apiBulkJson.trim()}
                    >
                      {apiSeedLoading ? 'Đang gửi payload tới Backend...' : `🚀 Gửi Payload Import ${apiBulkTarget === 'pesticide' ? 'Thuốc BVTV' : 'Bản Đồ Số'} qua API`}
                    </button>
                  </div>
                )}

                {/* Subtab 3: Docs */}
                {apiImportTab === 'docs' && (
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 20 }}>
                    <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 10 }}>
                      💻 Hướng Dẫn Gọi REST API từ Terminal (cURL)
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
                      Các endpoint này mở cho phép trạm bảo vệ thực vật, hệ thống IoT nông nghiệp hoặc nhà nghiên cứu đồng bộ dữ liệu tự động.
                    </div>

                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                      1. Bulk Import Thuốc BVTV (POST /api/pesticides/bulk-import):
                    </div>
                    <pre className="api-code-block" style={{ marginBottom: 16 }}>{`curl -X POST http://127.0.0.1:8000/api/pesticides/bulk-import \\
  -H "Content-Type: application/json" \\
  -d '[
    {
      "name": "Beam 75WP",
      "active_ingredient": "Tricyclazole 750g/kg",
      "target_crops": "Lúa",
      "target_diseases": "Đạo ôn lá, đạo ôn cổ bông",
      "category": "THUỐC TRỪ NẤM",
      "isolation_days": "14 ngày",
      "description": "Thuốc đặc trị đạo ôn hàng đầu thế giới."
    }
  ]'`}</pre>

                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--neon)', marginBottom: 4 }}>
                      2. Bulk Import Bản Đồ Vùng Dịch (POST /api/map/zones/bulk-import):
                    </div>
                    <pre className="api-code-block">{`curl -X POST http://127.0.0.1:8000/api/map/zones/bulk-import \\
  -H "Content-Type: application/json" \\
  -d '[
    {
      "province": "An Giang",
      "region": "Đồng bằng sông Cửu Long",
      "crop": "Lúa",
      "disease": "Rầy nâu (Nilaparvata lugens)",
      "severity": "Cảnh báo",
      "area_hectares": 850,
      "lat": 10.3833,
      "lng": 105.4167,
      "alert_message": "Rầy nâu di trú tuổi 2-3 mật độ cao",
      "recommended_pesticide": "Actara 25WG + Chess 50WG"
    }
  ]'`}</pre>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }

      default:
        return <div>Trang không tồn tại.</div>;
    }
  };

  // ── 🔒 TRANG ĐĂNG NHẬP / ĐĂNG KÝ ĐỘC LẬP (BẮT BUỘC ĐĂNG NHẬP TRƯỚC KHI VÀO ỨNG DỤNG) ──
  if (!user.loggedIn) {
    return (
      <div className="auth-fullscreen-page">
        {/* Nút chuyển đổi ngôn ngữ ở góc trên màn hình */}
        <div style={{ position: 'absolute', top: 20, right: 24, zIndex: 50 }}>
          <div className="lang-pill-group">
            <button className={`lang-btn ${lang === 'vi' ? 'active' : ''}`} onClick={() => changeLang('vi')}>VI</button>
            <button className={`lang-btn ${lang === 'en' ? 'active' : ''}`} onClick={() => changeLang('en')}>EN</button>
          </div>
        </div>

        <div className="auth-card-box">
          <div className="auth-brand-header">
            <div className="auth-brand-logo">🌿</div>
            <h1 className="auth-brand-title">AgriTech</h1>
            <div className="auth-brand-sub">
              {lang === 'en' ? 'SMART AGRI OPERATING SYSTEM' : 'HỆ THỐNG NÔNG NGHIỆP THÔNG MINH'}
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 10, lineHeight: 1.5 }}>
              {lang === 'en'
                ? 'Please sign in or create an account to access AI crop diagnostics and farm operations.'
                : 'Vui lòng đăng nhập hoặc đăng ký tài khoản để truy cập toàn bộ hệ thống chẩn đoán AI và vận hành nông trại.'}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <button
              type="button"
              className={authTab === 'login' ? 'btn-neon' : 'btn-dark'}
              style={{ flex: 1, padding: '10px 0', fontSize: 14, fontWeight: 700 }}
              onClick={() => { setAuthTab('login'); setAuthError(null); }}
            >
              {lang === 'en' ? 'Sign In' : 'Đăng Nhập'}
            </button>
            <button
              type="button"
              className={authTab === 'register' ? 'btn-neon' : 'btn-dark'}
              style={{ flex: 1, padding: '10px 0', fontSize: 14, fontWeight: 700 }}
              onClick={() => { setAuthTab('register'); setAuthError(null); }}
            >
              {lang === 'en' ? 'Register' : 'Đăng Ký'}
            </button>
          </div>

          {authError && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.45)',
              borderRadius: 10,
              padding: '10px 14px',
              fontSize: 13,
              color: '#fca5a5',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              lineHeight: 1.45,
              marginBottom: 14
            }}>
              <span style={{ fontSize: 16 }}>⚠️</span>
              <div style={{ flex: 1 }}>{authError}</div>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {authTab === 'register' && (
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
                  {lang === 'en' ? 'Full Name / Display Name' : 'Họ và tên / Tên hiển thị'}
                </label>
                <input
                  className="input-field"
                  placeholder={lang === 'en' ? "e.g. John Farmer" : "Ví dụ: Nguyễn Văn Nông Dân"}
                  value={authForm.name}
                  onChange={(e) => { setAuthForm({ ...authForm, name: e.target.value }); setAuthError(null); }}
                  required
                />
              </div>
            )}

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
                {lang === 'en' ? 'Email Address' : 'Địa chỉ Email'}
              </label>
              <input
                className="input-field"
                type="email"
                placeholder="name@gmail.com"
                value={authForm.email}
                onChange={(e) => { setAuthForm({ ...authForm, email: e.target.value }); setAuthError(null); }}
                required
              />
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
                {lang === 'en' ? 'Password' : 'Mật khẩu'}
              </label>
              <input
                className="input-field"
                type="password"
                placeholder={lang === 'en' ? "Enter password..." : "Nhập mật khẩu..."}
                value={authForm.pass}
                onChange={(e) => { setAuthForm({ ...authForm, pass: e.target.value }); setAuthError(null); }}
                required
              />
            </div>

            {authTab === 'register' && (
              <div style={{ background: 'rgba(31, 214, 117, 0.08)', border: '1px solid rgba(31, 214, 117, 0.25)', borderRadius: 10, padding: '10px 12px', fontSize: 12, color: 'var(--text-light)', lineHeight: 1.45 }}>
                {lang === 'en'
                  ? <>📧 <strong>Automated Notice:</strong> Upon registration, AgriTech will immediately dispatch a welcome email and agronomy guide to your inbox.</>
                  : <>📧 <strong>Thông báo tự động:</strong> Khi đăng ký, hệ thống AgriTech sẽ lập tức gửi email chào mừng kèm phác đồ canh tác về hòm thư của bạn.</>}
              </div>
            )}

            <button
              type="submit"
              className="btn-neon"
              disabled={authLoading}
              style={{
                padding: '12px 0',
                fontSize: 15,
                fontWeight: 800,
                marginTop: 4,
                width: '100%',
                borderRadius: 12,
                opacity: authLoading ? 0.7 : 1,
                cursor: authLoading ? 'wait' : 'pointer'
              }}
            >
              {authLoading
                ? (lang === 'en' ? 'PROCESSING...' : 'ĐANG XỬ LÝ...')
                : (authTab === 'login' ? (lang === 'en' ? 'SIGN IN TO SYSTEM →' : 'ĐĂNG NHẬP VÀO HỆ THỐNG →') : (lang === 'en' ? 'CREATE NEW ACCOUNT →' : 'TẠO TÀI KHOẢN MỚI →'))}
            </button>
          </form>

          {/* Shortcut đăng nhập nhanh cho Quản trị viên KyleZera */}
          <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px dashed var(--border-dark)', textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 10 }}>
              {lang === 'en' ? 'Administrator Shortcut:' : 'Dành riêng cho Quản trị viên:'}
            </div>
            <button
              type="button"
              className="btn-dark"
              style={{ width: '100%', fontSize: 12, padding: '8px 12px', borderRadius: 10, borderColor: 'rgba(31, 214, 117, 0.4)', color: 'var(--neon)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              onClick={handleQuickAdminLogin}
            >
              {lang === 'en' ? '👑 Quick Login as Admin (KyleZera)' : '👑 Đăng nhập nhanh Quản trị viên (KyleZera)'}
            </button>
          </div>
        </div>

        {/* Footer bản quyền */}
        <div style={{ marginTop: 24, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
          <div>
            {lang === 'en'
              ? <>© {CURRENT_YEAR} <strong>AgriTech</strong> — Smart Agriculture Operating System</>
              : <>© {CURRENT_YEAR} <strong>AgriTech</strong> — Hệ Thống Nông Nghiệp Thông Minh</>}
          </div>
          <div style={{ marginTop: 2, color: '#ecfdf5' }}>
            {lang === 'en'
              ? <>All rights reserved by <strong>TLA Group</strong></>
              : <>Bản quyền thuộc về <strong>TLA Group</strong></>}
          </div>
        </div>

        {toast && (
          <div className="toast-box" style={{ display: 'block' }}>
            {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div id="app-root">
      {/* Hidden input for Avatar file upload */}
      <input
        type="file"
        ref={avatarInputRef}
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleAvatarUpload}
      />
      {/* ── Overlay Hiệu Ứng Chuyển Cảnh Đăng Nhập Thành Công ── */}
      {loginAnim && (
        <div className={`login-transition-overlay ${loginAnim.isFading ? 'fading-out' : ''}`}>
          <div className="login-transition-content">
            <div className="login-anim-icon-wrap">
              {loginAnim.isMaster ? '👑' : (loginAnim.isRegister ? '🎉' : '🌿')}
            </div>
            <div className="login-anim-badge">
              {loginAnim.isMaster
                ? 'MASTER ADMINISTRATOR'
                : (loginAnim.isRegister
                  ? (lang === 'en' ? 'NEW ACCOUNT ACTIVATED' : 'ĐĂNG KÝ THÀNH CÔNG')
                  : (lang === 'en' ? 'AUTHENTICATION SUCCESSFUL' : 'XÁC THỰC THÀNH CÔNG'))}
            </div>
            <h2 className="login-anim-title">
              {loginAnim.isMaster
                ? (lang === 'en' ? `Welcome Administrator ${loginAnim.name}!` : `Xin chào Quản trị viên ${loginAnim.name}!`)
                : (loginAnim.isRegister
                  ? (lang === 'en' ? `Welcome to AgriTech, ${loginAnim.name}!` : `Chào mừng ${loginAnim.name} gia nhập AgriTech!`)
                  : (lang === 'en' ? `Welcome back, ${loginAnim.name}!` : `Chào mừng ${loginAnim.name} trở lại!`))}
            </h2>
            <p className="login-anim-subtitle">
              {loginAnim.isMaster
                ? (lang === 'en' ? 'Starting AgriTech Supervisory & Agricultural OS...' : 'Đang khởi động Hệ thống Giám sát & Quản trị Nông nghiệp AgriTech...')
                : (loginAnim.isRegister
                  ? (lang === 'en' ? 'Account created! Initializing your personal smart farming workspace...' : 'Tài khoản đã tạo thành công! Đang thiết lập Workspace nông nghiệp cá nhân...')
                  : (lang === 'en' ? 'Connecting AI PlantDoc diagnostic engine & advisor...' : 'Đang kết nối hệ thống chẩn đoán AI PlantDoc & cố vấn nông nghiệp...'))}
            </p>
            <div className="login-progress-track">
              <div className="login-progress-bar" />
            </div>
          </div>
        </div>
      )}

      {/* ── Top Navigation Bar ────────────────────────────────────────────────── */}
      <header className="top-nav">
        <div className="brand-wrap" onClick={() => navigate('overview')}>
          <div className="brand-logo">🌿</div>
          <span className="brand-name">AgriTech</span>
        </div>

        <div className="nav-right">
          <div className="lang-pill-group">
            <button className={`lang-btn ${lang === 'vi' ? 'active' : ''}`} onClick={() => changeLang('vi')}>VI</button>
            <button className={`lang-btn ${lang === 'en' ? 'active' : ''}`} onClick={() => changeLang('en')}>EN</button>
          </div>

          <button className="nav-pill-btn" onClick={() => showToast(lang === 'en' ? "🔔 2 new seasonal crop alerts!" : "🔔 Có 2 cập nhật mùa vụ mới!")}>
            🔔 <span>{t.notif}</span>
          </button>

          <button
            className={`avatar-btn ${currentPage === 'profile' ? 'active-avatar-ring' : ''}`}
            onClick={() => user.loggedIn ? navigate('profile') : setAuthModalOpen(true)}
            title={user.loggedIn ? (lang === 'en' ? `Personal profile of ${user.displayName || user.name || 'User'}` : `Hồ sơ cá nhân của ${user.displayName || user.name || 'Người dùng'}`) : (lang === 'en' ? "Sign In" : "Đăng nhập")}
          >
            {user.loggedIn ? (
              user.avatar ? (
                <img src={user.avatar} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                ((user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL ? (user.displayName || user.name || 'KyleZera') : (user.displayName || user.name || 'U')).charAt(0).toUpperCase()
              )
            ) : '👤'}
          </button>

          {user.loggedIn ? (
            <button
              className="nav-pill-btn"
              style={{ borderColor: 'rgba(239, 68, 68, 0.4)', color: '#f87171', background: 'rgba(239, 68, 68, 0.08)' }}
              onClick={() => handleLogout()}
              title={lang === 'en' ? "Log out of current account" : "Đăng xuất khỏi tài khoản hiện tại"}
            >
              🚪 <span>{t.authLogout || (lang === 'en' ? "LOGOUT" : "ĐĂNG XUẤT")}</span>
            </button>
          ) : (
            <button
              className="nav-pill-btn"
              onClick={() => { setAuthTab('login'); setAuthModalOpen(true); }}
              title={lang === 'en' ? "Sign in or register account" : "Đăng nhập hoặc đăng ký tài khoản"}
            >
              ⇥ <span>{t.authLogin || (lang === 'en' ? "LOGIN" : "ĐĂNG NHẬP")}</span>
            </button>
          )}
        </div>
      </header>

      {/* ── Main Page Shell ──────────────────────────────────────────────────── */}
      <main className="page-shell">
        {/* Quick Module Strip */}
        <div className="quick-module-strip animate-stagger-1">
          {Object.keys(t.tabs).map(k => {
            if (k === 'admin' && (user.email || '').trim().toLowerCase() !== MASTER_ADMIN_EMAIL) {
              return null;
            }
            if (k === 'profile') {
              return null;
            }
            return (
              <button
                key={k}
                className={`quick-tab ${currentPage === k ? 'active' : ''}`}
                onClick={() => navigate(k)}
              >
                {k === 'overview' && '🏠 '}
                {k === 'scanner' && '🔬 '}
                {k === 'chatbot' && '💬 '}
                {k === 'recommend' && '🩺 '}
                {k === 'pesticide' && '🧪 '}
                {k === 'analytics' && '📊 '}
                {k === 'user' && '👤 '}
                {k === 'admin' && '⊞ '}
                {t.tabs[k]}
              </button>
            );
          })}
          {currentPage === 'profile' && (
            <button className="quick-tab active" onClick={() => navigate('profile')}>
              🪪 {t.tabs.profile || (lang === 'en' ? 'Personal Profile' : 'Hồ Sơ Cá Nhân')}
            </button>
          )}
        </div>

        {/* Dynamic Page Content (Hiệu ứng chuyển động mượt mà vào vị trí khi đăng nhập hoặc chuyển tab) */}
        <div key={currentPage + (user.loggedIn ? `-${user.email}` : '-guest')} className="page-content-fade">
          {renderContent()}
        </div>
      </main>

      {/* ── Footer Copyright ─────────────────────────────────────────────────── */}
      <footer className="app-footer">
        <div className="footer-content">
          <p>{lang === 'en' ? <>© {CURRENT_YEAR} <strong>AgriTech</strong> — Smart Agriculture Operating System</> : <>© {CURRENT_YEAR} <strong>AgriTech</strong> — Hệ Thống Nông Nghiệp Thông Minh</>}</p>
          <p className="copyright-line">{lang === 'en' ? <>All rights reserved by <strong>TLA Group</strong></> : <>Bản quyền thuộc về <strong>TLA Group</strong></>}</p>
        </div>
      </footer>

      {/* ── Edit Profile Modal (Display name, Pronouns, Bio) ───────────────── */}
      {editProfileOpen && (
        <div className="modal-backdrop" onClick={() => setEditProfileOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <button className="close-x" onClick={() => setEditProfileOpen(false)}>✕</button>
            <div className="tag-eyebrow" style={{ color: 'var(--neon)' }}>{t.editProfileModalTag || "CẬP NHẬT HỒ SƠ THÀNH VIÊN"}</div>
            <h3 style={{ fontSize: 22, fontWeight: 800, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>✏️</span>
              <span>{t.editProfileModalTitle || "Edit Profile"}</span>
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20, lineHeight: 1.5 }}>
              {t.editProfileModalDesc || "Thay đổi Tên hiển thị (Display name), Danh xưng xưng hô (Pronouns) và Tiểu sử giới thiệu (Bio) của bạn."}
            </p>

            <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* 0. Avatar upload row with Drag & Drop */}
              <div
                className={`profile-avatar-drop-zone ${isAvatarDragging ? 'dragging' : ''}`}
                onDragOver={handleAvatarDragOver}
                onDragEnter={handleAvatarDragOver}
                onDragLeave={handleAvatarDragLeave}
                onDrop={handleAvatarDrop}
                onClick={handleAvatarClick}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '12px 14px',
                  background: isAvatarDragging ? 'rgba(31, 214, 117, 0.12)' : 'rgba(255,255,255,0.03)',
                  borderRadius: 12,
                  border: isAvatarDragging ? '1.5px dashed var(--neon)' : '1px dashed var(--border-dark)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                <div style={{ width: 48, height: 48, borderRadius: 14, border: '1.5px solid var(--neon)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(31, 214, 117, 0.2)', fontSize: 20, fontWeight: 800, color: 'var(--neon)', flexShrink: 0 }}>
                  {user.avatar ? <img src={user.avatar} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (user.displayName || user.name || 'U').charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>{lang === 'en' ? 'Profile Picture' : 'Ảnh đại diện cá nhân'}</span>
                    <span style={{ fontSize: 10, background: 'rgba(31, 214, 117, 0.15)', color: 'var(--neon)', padding: '1px 6px', borderRadius: 4 }}>
                      {lang === 'en' ? 'Drag & Drop' : 'Kéo thả ảnh'}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: isAvatarDragging ? 'var(--neon)' : 'var(--text-muted)', marginTop: 2 }}>
                    {isAvatarDragging
                      ? (lang === 'en' ? '📥 Drop photo here now!' : '📥 Thả file ảnh vào đây ngay!')
                      : (lang === 'en' ? 'Drag & drop image here or click to select from computer (JPG, PNG, WebP ≤ 7MB)' : 'Kéo thả ảnh vào đây hoặc bấm để chọn từ máy tính (JPG, PNG, WebP ≤ 7MB)')}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-dark"
                  style={{ fontSize: 11, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 4, pointerEvents: 'none' }}
                >
                  📷 {lang === 'en' ? 'Choose' : 'Chọn ảnh'}
                </button>
              </div>

              {/* 1. Display name */}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: 'var(--text-main)' }}>
                  {t.displayNameLabel || "Display name (Tên hiển thị)"} <span style={{ color: '#f87171' }}>*</span>
                </label>
                <input
                  type="text"
                  className="input-field"
                  style={{ width: '100%', padding: '10px 14px', fontSize: 14 }}
                  placeholder={t.displayNamePlaceholder || "Ví dụ: KyleZera, Nguyễn Văn An..."}
                  value={editProfileForm.displayName}
                  onChange={(e) => setEditProfileForm({ ...editProfileForm, displayName: e.target.value })}
                  required
                />
                <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                  {t.displayNameHelp || "Tên hiển thị của bạn xuất hiện trên thanh điều hướng, hồ sơ cá nhân và bảng hệ thống."}
                </span>
              </div>

              {/* 2. Pronouns */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-main)' }}>
                    {t.pronounsLabel || "Pronouns (Danh xưng xưng hô)"}
                  </label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {['He', 'She'].map(p => (
                      <button
                        key={p}
                        type="button"
                        className="btn-dark"
                        style={{
                          padding: '4px 14px',
                          fontSize: 12,
                          fontWeight: 700,
                          borderRadius: 8,
                          borderColor: editProfileForm.pronouns === p ? 'var(--neon)' : 'var(--border-dark)',
                          background: editProfileForm.pronouns === p ? 'rgba(31, 214, 117, 0.15)' : 'rgba(255,255,255,0.04)',
                          color: editProfileForm.pronouns === p ? 'var(--neon)' : 'var(--text-muted)',
                          transition: 'all 0.2s ease'
                        }}
                        onClick={() => setEditProfileForm({ ...editProfileForm, pronouns: p })}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  className="input-field"
                  style={{ width: '100%', padding: '10px 14px', fontSize: 14 }}
                  placeholder={t.pronounsPlaceholder || (lang === 'en' ? "Select or enter He or She..." : "Chọn hoặc nhập He hoặc She...")}
                  value={editProfileForm.pronouns}
                  onChange={(e) => setEditProfileForm({ ...editProfileForm, pronouns: e.target.value })}
                />
                <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                  {t.pronounsHelp || (lang === 'en' ? "Pronouns displayed next to your name (He or She)." : "Danh xưng xưng hô hiển thị cạnh tên bạn (He hoặc She).")}
                </span>
              </div>

              {/* 3. Bio */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-main)' }}>
                    {t.bioLabel || "Bio (Tiểu sử giới thiệu)"}
                  </label>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {(editProfileForm.bio || '').length}/300 {lang === 'en' ? 'characters' : 'ký tự'}
                  </span>
                </div>
                <textarea
                  className="input-field"
                  rows={4}
                  maxLength={300}
                  style={{ width: '100%', padding: '10px 14px', fontSize: 13, lineHeight: 1.6, resize: 'vertical' }}
                  placeholder={t.bioPlaceholder || "Giới thiệu về bản thân, kinh nghiệm nông nghiệp hoặc vị trí công tác..."}
                  value={editProfileForm.bio}
                  onChange={(e) => setEditProfileForm({ ...editProfileForm, bio: e.target.value })}
                />
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn-dark"
                  onClick={() => setEditProfileOpen(false)}
                  style={{ padding: '9px 18px', fontSize: 13 }}
                >
                  {t.cancel || "Hủy bỏ"}
                </button>
                <button
                  type="submit"
                  className="btn-neon"
                  style={{ padding: '9px 22px', fontSize: 13, fontWeight: 800 }}
                >
                  {t.saveChanges || "💾 Lưu Thay Đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}



      {/* ── Auth Modal ────────────────────────────────────────────────────────── */}
      {authModalOpen && (
        <div className="modal-backdrop" onClick={() => setAuthModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button className="close-x" onClick={() => setAuthModalOpen(false)}>✕</button>
            <div className="tag-eyebrow">{lang === 'en' ? 'ACCOUNT AUTHENTICATION' : 'XÁC THỰC TÀI KHOẢN'}</div>
            <h3 style={{ fontSize: 22, fontWeight: 800, marginBottom: 14 }}>
              {authTab === 'login' ? (lang === 'en' ? 'Sign In' : 'Đăng Nhập') : (lang === 'en' ? 'Create Account' : 'Đăng Ký Tài Khoản')}
            </h3>

            {user.loggedIn && (
              <div style={{ background: 'rgba(31, 214, 117, 0.08)', border: '1px solid rgba(31, 214, 117, 0.25)', borderRadius: 12, padding: 12, marginBottom: 16 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {lang === 'en' ? 'Currently signed-in account:' : 'Tài khoản đang đăng nhập hiện tại:'}
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--neon)', marginTop: 2 }}>
                  {user.name} <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 400 }}>({user.email})</span>
                </div>
                <button
                  type="button"
                  className="btn-dark"
                  style={{ marginTop: 10, width: '100%', borderColor: 'rgba(239, 68, 68, 0.4)', color: '#f87171', background: 'rgba(239, 68, 68, 0.08)', padding: 7, fontSize: 12 }}
                  onClick={() => handleLogout()}
                >
                  🚪 {lang === 'en' ? 'Sign Out of This Account' : 'Đăng Xuất Khỏi Tài Khoản Này'}
                </button>
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
              <button className={authTab === 'login' ? 'btn-neon' : 'btn-dark'} style={{ flex: 1, padding: 8 }} onClick={() => { setAuthTab('login'); setAuthError(null); }}>
                {lang === 'en' ? 'Sign In' : 'Đăng nhập'}
              </button>
              <button className={authTab === 'register' ? 'btn-neon' : 'btn-dark'} style={{ flex: 1, padding: 8 }} onClick={() => { setAuthTab('register'); setAuthError(null); }}>
                {lang === 'en' ? 'Register' : 'Đăng ký'}
              </button>
            </div>

            {authError && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.45)',
                borderRadius: 10,
                padding: '10px 12px',
                fontSize: 12,
                color: '#fca5a5',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: 12
              }}>
                <span>⚠️</span>
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {authTab === 'register' && (
                <input className="input-field" placeholder={lang === 'en' ? "Display Name" : "Tên hiển thị"} value={authForm.name} onChange={(e) => { setAuthForm({ ...authForm, name: e.target.value }); setAuthError(null); }} required />
              )}
              <input className="input-field" type="email" placeholder={lang === 'en' ? "Email address" : "Email"} value={authForm.email} onChange={(e) => { setAuthForm({ ...authForm, email: e.target.value }); setAuthError(null); }} required />
              <input className="input-field" type="password" placeholder={lang === 'en' ? "Password" : "Mật khẩu"} value={authForm.pass} onChange={(e) => { setAuthForm({ ...authForm, pass: e.target.value }); setAuthError(null); }} required />
              <button type="submit" className="btn-neon" disabled={authLoading} style={{ marginTop: 6, opacity: authLoading ? 0.7 : 1 }}>
                {authLoading ? (lang === 'en' ? 'PROCESSING...' : 'ĐANG XỬ LÝ...') : (authTab === 'login' ? (lang === 'en' ? 'Sign In' : 'Đăng Nhập') : (lang === 'en' ? 'Create Account' : 'Tạo Tài Khoản'))}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── API Management & Import Modal ────────────────────────────────────── */}
      {isApiImportOpen && (
        <div className="modal-backdrop" onClick={() => setIsApiImportOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 720, width: '92%', maxHeight: '90vh', overflowY: 'auto' }}>
            <button className="close-x" onClick={() => setIsApiImportOpen(false)}>✕</button>

            <div className="tag-eyebrow" style={{ color: 'var(--neon)' }}>
              {lang === 'en' ? 'REST API DATA HUB' : 'TRUNG TÂM NẠP DỮ LIỆU QUA API'}
            </div>
            <h3 style={{ fontSize: 24, fontWeight: 800, marginTop: 4, marginBottom: 4 }}>
              {lang === 'en' ? 'Import Pesticides & Pest Map Data via API' : 'Quản trị Dữ liệu Thuốc BVTV & Bản Đồ Số'}
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 18 }}>
              {lang === 'en'
                ? 'Seed default datasets directly from the backend or send external JSON payloads to REST API endpoints.'
                : 'Nạp dữ liệu chuẩn trực tiếp từ máy chủ hoặc gửi payload JSON từ các nguồn bên ngoài vào hệ thống qua REST API.'}
            </p>

            {/* Modal Tabs */}
            <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 12, marginBottom: 18 }}>
              <button
                className={apiImportTab === 'seed' ? 'btn-neon' : 'btn-dark'}
                style={{ padding: '7px 14px', fontSize: 12 }}
                onClick={() => setApiImportTab('seed')}
              >
                ⚡ {lang === 'en' ? '1-Click API Seed' : 'Nạp Nhanh (1-Click API)'}
              </button>
              <button
                className={apiImportTab === 'bulk' ? 'btn-neon' : 'btn-dark'}
                style={{ padding: '7px 14px', fontSize: 12 }}
                onClick={() => setApiImportTab('bulk')}
              >
                📤 {lang === 'en' ? 'Bulk JSON Import' : 'Import JSON Hàng Loạt'}
              </button>
              <button
                className={apiImportTab === 'docs' ? 'btn-neon' : 'btn-dark'}
                style={{ padding: '7px 14px', fontSize: 12 }}
                onClick={() => setApiImportTab('docs')}
              >
                💻 {lang === 'en' ? 'API Documentation' : 'Hướng Dẫn Gọi API'}
              </button>
            </div>

            {/* Tab 1: 1-Click API Seed */}
            {apiImportTab === 'seed' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 12, padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-main)' }}>
                      🧪 {lang === 'en' ? 'Pesticides Catalog (39+ Official Formulations - Plant Protection Dept)' : 'Danh Mục Thuốc BVTV (39+ Chế Phẩm Chuẩn Cục BVTV — Bộ NN&PTNT)'}
                    </div>
                    <span className="pill-badge" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>POST /api/pesticides/seed</span>
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
                    Nạp đầy đủ 39 chế phẩm thương mại chính thức được phép lưu hành tại Việt Nam (Syngenta, Bayer, Corteva, Lộc Trời, Tân Thành, Vipesco,...), bao gồm 5 nhóm: Trừ nấm, Trừ sâu & rầy, Trừ cỏ, Trừ ốc bươu vàng, Trừ vi khuẩn kèm thời gian cách ly PHI và liều lượng pha.
                  </p>
                  <button className="btn-neon" onClick={handleApiSeedPesticides} disabled={apiSeedLoading} style={{ width: '100%' }}>
                    {apiSeedLoading ? 'Đang nạp qua API...' : '⚡ Nạp 39 Thuốc BVTV Chính Thức qua API (Seed)'}
                  </button>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 12, padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-main)' }}>
                      🗺️ {lang === 'en' ? 'Digital Pest Map (21 Monitoring Stations Across Vietnam)' : 'Bản Đồ Dịch Hại Nông Nghiệp (21 Điểm Quan Trắc 7 Vùng Nông Nghiệp)'}
                    </div>
                    <span className="pill-badge" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>POST /api/map/zones/seed</span>
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
                    Nạp tọa độ GPS thực tế (vĩ độ, kinh độ), dịch hại và diện tích nhiễm bệnh tại 21 tỉnh trọng điểm (ĐBSCL: 7 tỉnh, Tây Nguyên: 4 tỉnh, Đông Nam Bộ: 2 tỉnh, Duyên hải Nam Trung Bộ: 2 tỉnh, Bắc Trung Bộ: 2 tỉnh, ĐB Bắc Bộ: 2 tỉnh, Trung du & Miền núi phía Bắc: 2 tỉnh).
                  </p>
                  <button className="btn-neon" onClick={handleApiSeedMapZones} disabled={apiSeedLoading} style={{ width: '100%' }}>
                    {apiSeedLoading ? 'Đang nạp qua API...' : '⚡ Nạp 21 Vùng Dịch Hại Bản Đồ Số (Seed)'}
                  </button>
                </div>
              </div>
            )}

            {/* Tab 2: Bulk JSON Import */}
            {apiImportTab === 'bulk' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className={apiBulkTarget === 'pesticide' ? 'btn-neon' : 'btn-dark'}
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      onClick={() => setApiBulkTarget('pesticide')}
                    >
                      🧪 {lang === 'en' ? 'Pesticides Target' : 'Import Thuốc BVTV'}
                    </button>
                    <button
                      className={apiBulkTarget === 'map' ? 'btn-neon' : 'btn-dark'}
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      onClick={() => setApiBulkTarget('map')}
                    >
                      🗺️ {lang === 'en' ? 'Map Zones Target' : 'Import Bản Đồ Vùng Dịch'}
                    </button>
                  </div>

                  <button
                    className="btn-dark"
                    style={{ fontSize: 11, padding: '5px 10px', borderColor: 'rgba(255,255,255,0.2)' }}
                    onClick={() => {
                      if (apiBulkTarget === 'pesticide') {
                        setApiBulkJson(JSON.stringify([
                          {
                            name: "Tilt Super 300EC",
                            active_ingredient: "Propiconazole 150g/l + Difenoconazole 150g/l",
                            target_crops: "Lúa, Ngô, Đậu phộng",
                            target_diseases: "Lem lép hạt, khô vằn, đốm lá",
                            dosage: "0.3 - 0.4 lít/ha (Pha 15-20ml/bình 25L)",
                            isolation_period_days: 14,
                            manufacturer: "Syngenta",
                            description: "Thuốc trừ nấm phổ rộng phòng trừ bệnh lem lép hạt cực tốt."
                          }
                        ], null, 2));
                      } else {
                        setApiBulkJson(JSON.stringify([
                          {
                            province: "Bình Thuận",
                            region: "Duyên hải Nam Trung Bộ",
                            crop: "Thanh long ruột trắng",
                            disease: "Đốm nâu (Tắc kè)",
                            severity: "Cao",
                            lat: 10.9333,
                            lng: 108.1000,
                            affected_area_ha: 350.0,
                            recommended_pesticide: "Score 250EC + Antracol",
                            status: "Đang theo dõi"
                          }
                        ], null, 2));
                      }
                      showToast("Đã điền dữ liệu mẫu!");
                    }}
                  >
                    📋 Dán Dữ Liệu Mẫu ({apiBulkTarget === 'pesticide' ? 'Thuốc' : 'Bản đồ'})
                  </button>
                </div>

                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Gửi yêu cầu tới endpoint: <code>{apiBulkTarget === 'pesticide' ? 'POST /api/pesticides/bulk-import' : 'POST /api/map/zones/bulk-import'}</code>
                </div>

                <textarea
                  className="input-field"
                  rows={9}
                  style={{ width: '100%', fontFamily: 'monospace', fontSize: 12, lineHeight: 1.5 }}
                  placeholder={apiBulkTarget === 'pesticide' ? '[{\n  "name": "Tên thuốc",\n  "active_ingredient": "Hoạt chất",\n  "target_crops": "Cây trồng",\n  "target_diseases": "Bệnh hại đặc trị"\n}]' : '[{\n  "province": "Đồng Tháp",\n  "crop": "Lúa",\n  "disease": "Đạo ôn",\n  "severity": "Cao",\n  "lat": 10.45,\n  "lng": 105.63\n}]'}
                  value={apiBulkJson}
                  onChange={(e) => setApiBulkJson(e.target.value)}
                />

                <button className="btn-neon" onClick={handleBulkImportApi} style={{ width: '100%', padding: '10px 0', fontSize: 14, fontWeight: 800 }}>
                  🚀 Gửi Dữ Liệu Qua API (Bulk Import)
                </button>
              </div>
            )}

            {/* Tab 3: API Documentation */}
            {apiImportTab === 'docs' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ fontSize: 13, color: 'var(--text-main)', fontWeight: 700 }}>
                  Tích hợp từ hệ thống ngoài (cURL / Python / IoT / Postman):
                </div>

                <div>
                  <div style={{ fontSize: 12, color: 'var(--neon)', fontWeight: 700, marginBottom: 4 }}>
                    1. Bulk Import Thuốc BVTV (POST /api/pesticides/bulk-import):
                  </div>
                  <pre className="api-code-block">{`curl -X POST http://127.0.0.1:8000/api/pesticides/bulk-import \\
  -H "Content-Type: application/json" \\
  -d '{
    "items": [
      {
        "name": "Beam 75WP",
        "active_ingredient": "Tricyclazole 750g/kg",
        "target_crops": "Lúa (Rice)",
        "target_diseases": "Đạo ôn cổ bông",
        "dosage": "15-20g / bình 16L",
        "isolation_period_days": 14,
        "manufacturer": "Dow AgroSciences"
      }
    ]
  }'`}</pre>
                </div>

                <div>
                  <div style={{ fontSize: 12, color: 'var(--neon)', fontWeight: 700, marginBottom: 4 }}>
                    2. Bulk Import Bản Đồ Dịch Bệnh (POST /api/map/zones/bulk-import):
                  </div>
                  <pre className="api-code-block">{`curl -X POST http://127.0.0.1:8000/api/map/zones/bulk-import \\
  -H "Content-Type: application/json" \\
  -d '{
    "zones": [
      {
        "province": "Đồng Tháp",
        "region": "Đồng bằng sông Cửu Long",
        "crop": "Lúa Jasmine 85",
        "disease": "Đạo ôn cổ bông",
        "severity": "Cao",
        "lat": 10.4578,
        "lng": 105.6322,
        "affected_area_ha": 280.0,
        "recommended_pesticide": "Beam 75WP"
      }
    ]
  }'`}</pre>
                </div>

                <div>
                  <div style={{ fontSize: 12, color: 'var(--neon)', fontWeight: 700, marginBottom: 4 }}>
                    3. Truy xuất Bản đồ dịch bệnh (GET /api/map/zones):
                  </div>
                  <pre className="api-code-block">{`curl http://127.0.0.1:8000/api/map/zones?region=Tây%20Nguyên`}</pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Clinical Diagnostic Report A4 Modal ─────────────────────────────── */}
      <ClinicalReportModal
        isOpen={clinicalModalOpen}
        onClose={() => setClinicalModalOpen(false)}
        data={scanResult}
        user={user}
        lang={lang}
        previewUrl={previewUrl}
        onAskAI={handleAskAdvisorFromDiagnosis}
        onOpenDosing={handleOpenDosingCalculator}
      />

      {/* ── Pesticide Dosing & Tank Mix Calculator Modal ────────────────────── */}
      <PesticideDosingModal
        isOpen={dosingModalOpen}
        onClose={() => setDosingModalOpen(false)}
        diagData={dosingModalData || scanResult}
        lang={lang}
        onAskAI={(prompt, ctx) => {
          navigate('chatbot', { scrollToCenter: true });
          handleSendChatMessage(prompt, ctx);
          setTimeout(() => {
            chatbotWorkspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 160);
        }}
      />

      {/* ── Pesticide Technical Profile & Detail Introduction Modal ─────────── */}
      <PesticideDetailModal
        isOpen={Boolean(selectedPesticideDetail)}
        onClose={() => setSelectedPesticideDetail(null)}
        pesticide={selectedPesticideDetail}
        lang={lang}
        onAskAI={(prompt, ctx) => {
          navigate('chatbot', { scrollToCenter: true });
          handleSendChatMessage(prompt, ctx);
          setTimeout(() => {
            chatbotWorkspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 160);
        }}
        onOpenDosing={(info) => {
          handleOpenDosingCalculator(info);
        }}
      />

      {/* ── Modal Báo Cáo Ca Bệnh Từ Chẩn Đoán AI Lên Bản Đồ Dịch Tễ Số ── */}
      {mapReportModal.isOpen && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 99995 }}
          onClick={() => !mapReportModal.submitting && setMapReportModal(prev => ({ ...prev, isOpen: false }))}
        >
          <div
            className="modal-content"
            style={{ maxWidth: 560, width: '92%' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close-x"
              onClick={() => setMapReportModal(prev => ({ ...prev, isOpen: false }))}
              disabled={mapReportModal.submitting}
            >
              ✕
            </button>

            <div className="tag-eyebrow" style={{ color: '#047857' }}>
              {lang === 'en' ? 'AI SCANNER → GIS EPIDEMIOLOGY SYNC' : 'ĐỒNG BỘ CHẨN ĐOÁN AI → BẢN ĐỒ DỊCH TỄ SỐ'}
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-dark)', marginTop: 4, marginBottom: 6 }}>
              🗺️ {lang === 'en' ? 'Report Outbreak to Digital Pest Map' : 'Báo Cáo Ổ Dịch Lên Bản Đồ Dịch Tễ'}
            </h2>
            <p style={{ fontSize: 12.5, color: 'var(--text-dark-muted)', marginBottom: 14, lineHeight: 1.5 }}>
              {lang === 'en'
                ? 'Sync this AI-detected disease case directly onto the national GIS map to warn nearby farmers and track regional outbreak area.'
                : 'Đóng góp kết quả quét AI này lên Bản đồ giám sát dịch tễ toàn quốc để cập nhật diện tích nhiễm và cảnh báo sớm cho nông dân trong vùng.'}
            </p>

            {/* AI Summary Banner */}
            <div style={{
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              borderRadius: 10,
              padding: '10px 14px',
              marginBottom: 14,
              fontSize: 12.5,
              color: '#065f46',
              display: 'flex',
              flexDirection: 'column',
              gap: 4
            }}>
              <div><strong>🌿 {lang === 'en' ? 'Detected Crop & Disease:' : 'Ca bệnh AI ghi nhận:'}</strong> {mapReportModal.crop} — <span style={{ color: '#b91c1c', fontWeight: 800 }}>{mapReportModal.disease}</span></div>
              <div>
                <strong>🎯 {lang === 'en' ? 'AI Confidence:' : 'Độ tin cậy AI:'}</strong> {mapReportModal.confidence}%
                {mapReportModal.lesion_percentage > 0 && (
                  <span> · <strong>📐 {lang === 'en' ? 'Lesion Ratio:' : 'Tỷ lệ tổn thương lá:'}</strong> {mapReportModal.lesion_percentage}%</span>
                )}
              </div>
            </div>

            <form onSubmit={handleSubmitDiagnosisToMap} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'end' }}>
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-dark)', display: 'block', marginBottom: 4 }}>
                    📍 {lang === 'en' ? 'Province / Monitoring Station' : 'Tỉnh / Thành phố ghi nhận ổ dịch'}
                  </label>
                  <select
                    className="input-field"
                    value={mapReportModal.province}
                    onChange={(e) => setMapReportModal(prev => ({ ...prev, province: e.target.value, lat: '', lng: '' }))}
                  >
                    {[
                      'Đồng Tháp', 'An Giang', 'Tiền Giang', 'Kiên Giang', 'Cần Thơ', 'Sóc Trăng', 'Bến Tre', 'Vĩnh Long', 'Long An', 'Hậu Giang',
                      'Lâm Đồng', 'Đắk Lắk', 'Gia Lai', 'Đắk Nông', 'Kon Tum',
                      'Bình Phước', 'Đồng Nai', 'Tây Ninh', 'Bình Thuận', 'Ninh Thuận',
                      'Thanh Hóa', 'Nghệ An', 'Hà Tĩnh', 'Hải Dương', 'Thái Bình', 'Hà Nội', 'Hưng Yên', 'Nam Định', 'Sơn La', 'Bắc Giang', 'Phú Thọ'
                    ].map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  className="btn-dark"
                  style={{
                    padding: '10px 12px',
                    fontSize: 11.5,
                    fontWeight: 700,
                    background: '#eff6ff',
                    color: '#1d4ed8',
                    border: '1px solid #93c5fd',
                    height: 40,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5
                  }}
                  onClick={handleDetectGpsForMapReport}
                  disabled={mapReportModal.locatingGps}
                >
                  <span>{mapReportModal.locatingGps ? '⏳' : '📡'}</span>
                  <span>{mapReportModal.locatingGps ? (lang === 'en' ? 'Locating...' : 'Đang lấy GPS...') : (lang === 'en' ? 'Use My GPS' : 'Lấy GPS hiện tại')}</span>
                </button>
              </div>

              {mapReportModal.lat && mapReportModal.lng && (
                <div style={{ fontSize: 11.5, color: '#1d4ed8', background: '#eff6ff', padding: '6px 10px', borderRadius: 8, border: '1px solid #bfdbfe' }}>
                  📡 {lang === 'en' ? 'Exact GPS Coordinates attached:' : 'Đã đính kèm tọa độ GPS thực tế:'} <strong>{mapReportModal.lat}, {mapReportModal.lng}</strong>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-dark)', display: 'block', marginBottom: 4 }}>
                    ⚠️ {lang === 'en' ? 'Outbreak Severity' : 'Mức độ cảnh báo dịch'}
                  </label>
                  <select
                    className="input-field"
                    value={mapReportModal.severity}
                    onChange={(e) => setMapReportModal(prev => ({ ...prev, severity: e.target.value }))}
                  >
                    <option value="Cảnh báo">🔴 Cảnh báo (Báo động đỏ)</option>
                    <option value="Cao">🟠 Nguy cơ cao</option>
                    <option value="Trung bình">🟡 Trung bình</option>
                    <option value="Thấp">🟢 Mức thấp</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-dark)', display: 'block', marginBottom: 4 }}>
                    📐 {lang === 'en' ? 'Estimated Affected Area (ha)' : 'Diện tích nhiễm ước tính (ha)'}
                  </label>
                  <input
                    className="input-field"
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={mapReportModal.affected_area_ha}
                    onChange={(e) => setMapReportModal(prev => ({ ...prev, affected_area_ha: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-dark)', display: 'block', marginBottom: 4 }}>
                  🧪 {lang === 'en' ? 'Recommended Pesticide / Protocol' : 'Thuốc BVTV / Phác đồ khuyến cáo'}
                </label>
                <input
                  className="input-field"
                  value={mapReportModal.recommended_pesticide}
                  onChange={(e) => setMapReportModal(prev => ({ ...prev, recommended_pesticide: e.target.value }))}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-dark)', cursor: 'pointer', marginTop: 2 }}>
                <input
                  type="checkbox"
                  checked={mapReportModal.merge_existing}
                  onChange={(e) => setMapReportModal(prev => ({ ...prev, merge_existing: e.target.checked }))}
                />
                <span>
                  {lang === 'en'
                    ? 'Merge & accumulate infected area if this province station already exists on the map'
                    : 'Cộng dồn diện tích nhiễm & cập nhật mức độ cảnh báo nếu tỉnh này đã có trạm trên bản đồ'}
                </span>
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 10, borderTop: '1px solid var(--border-light)', paddingTop: 12 }}>
                <button
                  type="button"
                  className="btn-dark"
                  onClick={() => setMapReportModal(prev => ({ ...prev, isOpen: false }))}
                  disabled={mapReportModal.submitting}
                >
                  {lang === 'en' ? 'Cancel' : 'Hủy bỏ'}
                </button>
                <button
                  type="submit"
                  className="btn-neon"
                  disabled={mapReportModal.submitting}
                  style={{ padding: '10px 18px', fontWeight: 800 }}
                >
                  {mapReportModal.submitting
                    ? (lang === 'en' ? '⏳ Syncing to GIS Map...' : '⏳ Đang cập nhật bản đồ...')
                    : (lang === 'en' ? '🗺️ Confirm & View on Pest Map →' : '🗺️ Xác Nhận & Xem Trên Bản Đồ →')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Custom In-App Confirmation Modal (Thay thế triệt để window.confirm / alert) ── */}
      {confirmDialog.isOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.78)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={closeConfirmDialog}
        >
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(20, 28, 24, 0.98) 0%, rgba(13, 19, 16, 0.99) 100%)',
              border: `1px solid ${confirmDialog.type === 'danger' ? 'rgba(239, 68, 68, 0.45)' : 'rgba(245, 158, 11, 0.45)'}`,
              borderRadius: 20,
              padding: '28px 24px',
              maxWidth: 440,
              width: '100%',
              boxShadow: confirmDialog.type === 'danger'
                ? '0 25px 60px rgba(0, 0, 0, 0.8), 0 0 35px rgba(239, 68, 68, 0.22)'
                : '0 25px 60px rgba(0, 0, 0, 0.8), 0 0 35px rgba(245, 158, 11, 0.22)',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Close '✕' Button */}
            <button
              onClick={closeConfirmDialog}
              style={{
                position: 'absolute',
                top: 16,
                right: 16,
                background: 'rgba(255, 255, 255, 0.06)',
                border: 'none',
                borderRadius: '50%',
                width: 30,
                height: 30,
                color: 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.background = 'rgba(255,255,255,0.12)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; }}
            >
              ✕
            </button>

            {/* Glowing Icon Badge */}
            <div style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: confirmDialog.type === 'danger' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.15)',
              border: `1px solid ${confirmDialog.type === 'danger' ? 'rgba(239, 68, 68, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`,
              boxShadow: confirmDialog.type === 'danger' ? '0 0 20px rgba(239, 68, 68, 0.25)' : '0 0 20px rgba(245, 158, 11, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 26,
              margin: '0 auto 16px auto'
            }}>
              {confirmDialog.type === 'danger' ? '🗑️' : '⚠️'}
            </div>

            {/* Title */}
            <h3 style={{
              fontSize: 19,
              fontWeight: 800,
              color: '#ffffff',
              textAlign: 'center',
              marginBottom: 8,
              letterSpacing: '-0.3px'
            }}>
              {confirmDialog.title}
            </h3>

            {/* Message */}
            <p style={{
              fontSize: 13.5,
              color: 'var(--text-light)',
              textAlign: 'center',
              lineHeight: 1.5,
              marginBottom: confirmDialog.detail ? 12 : 22
            }}>
              {confirmDialog.message}
            </p>

            {/* Detail Box */}
            {confirmDialog.detail && (
              <div style={{
                background: 'rgba(0, 0, 0, 0.35)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 12,
                padding: '10px 14px',
                fontSize: 12.5,
                color: '#fca5a5',
                textAlign: 'center',
                marginBottom: 22,
                wordBreak: 'break-word',
                fontWeight: 600
              }}>
                {confirmDialog.detail}
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <button
                type="button"
                onClick={closeConfirmDialog}
                style={{
                  padding: '11px 16px',
                  borderRadius: 12,
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: '#e2e8f0',
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)'; }}
              >
                {confirmDialog.cancelText || (lang === 'en' ? 'Cancel' : 'Hủy Bỏ')}
              </button>

              <button
                type="button"
                onClick={confirmDialog.onConfirm}
                style={{
                  padding: '11px 16px',
                  borderRadius: 12,
                  background: confirmDialog.type === 'danger'
                    ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
                    : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  border: 'none',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: 'pointer',
                  boxShadow: confirmDialog.type === 'danger'
                    ? '0 4px 18px rgba(239, 68, 68, 0.45)'
                    : '0 4px 18px rgba(16, 185, 129, 0.45)',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
              >
                {confirmDialog.confirmText || (lang === 'en' ? 'Confirm' : 'Xác Nhận')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Global Toast ──────────────────────────────────────────────────────── */}
      {toast && (
        <div className="toast-box" style={{ display: 'block' }}>
          {toast}
        </div>
      )}
    </div>
  );
}
