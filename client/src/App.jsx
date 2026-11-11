import React, { useState, useEffect, useRef } from 'react';
import './App.css';
import localDiseasesData from './diseases.json';

const API_BASE_URL = "http://127.0.0.1:8000";
const MASTER_ADMIN_EMAIL = "thanhdt.243@gmail.com";
const CURRENT_YEAR = new Date().getFullYear();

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
      community: "Cộng Đồng",
      library: "Thư Viện PlantDoc",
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
    shortcutsAdminDesc: "Quản lý toàn diện người dùng, cấu hình mô hình YOLO26 và hệ thống",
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
    postsCount: "BÀI VIẾT DIỄN ĐÀN",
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
      community: "Community",
      library: "PlantDoc Library",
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
    shortcutsAdminDesc: "Comprehensive user management, YOLO26 model configuration, and audit logs",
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
    postsCount: "COMMUNITY POSTS",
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
  };
  const [navDropdownOpen, setNavDropdownOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState(false);
  const [toast, setToast] = useState(null);

  // User Profile & Auth - Mặc định luôn yêu cầu đăng nhập khi khởi chạy dự án
  const [user, setUser] = useState({
    name: "",
    displayName: "",
    pronouns: "",
    avatar: "",
    bio: "",
    email: "",
    role: "Guest",
    loggedIn: false,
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
  const fileInputRef = useRef(null);

  // ── Module 2: Cố Vấn AI (Chatbot) ──────────────────────────────────────────
  const [chatMessages, setChatMessages] = useState(() => [
    {
      role: "ai",
      time: (localStorage.getItem('agritech_lang') === 'en') ? "System" : "Hệ thống",
      text: (localStorage.getItem('agritech_lang') === 'en')
        ? "Hello! I am AgroPro, your AI agricultural and plant protection advisor. Ask me about crop diseases, pest control, chemical dosages, or cultivation techniques."
        : "Xin chào! Tôi là Cố vấn AI nông nghiệp AgroPro. Hãy hỏi tôi về sâu bệnh, liều lượng phân thuốc, kỹ thuật chăm sóc cây hoặc cách xử lý các dấu hiệu bất thường ngoài đồng ruộng."
    }
  ]);
  const [chatInput, setChatInput] = useState('');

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
  const [mapRegion, setMapRegion] = useState('Toàn quốc');
  const [newPestForm, setNewPestForm] = useState({ name: '', ingredient: '', crops: '', target: '' });

  // ── Module 6: Cộng Đồng ───────────────────────────────────────────────────
  const [posts, setPosts] = useState(() => {
    try {
      const saved = localStorage.getItem('agritech_community_posts');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { }
    return [
      {
        id: 1,
        category: "KỸ THUẬT",
        author: "u/Niko",
        time: "2 giờ trước",
        title: "Kinh nghiệm bón đón đòng cho lúa Jasmine 85 vụ Đông Xuân",
        content: "Bà con lưu ý nên bón đón đòng khi thấy xuất hiện tim đèn 1mm trên 2/3 dảnh chính để đạt số hạt trên bông cao nhất.",
        tag: "#lua_dongxuan",
        votes: 14,
        comments: [
          { author: "u/KyleZera", time: "1 giờ trước", text: "Khuyến nghị rất chuẩn xác! Cần lưu ý mực nước 3-5cm khi bón." }
        ]
      },
      {
        id: 2,
        category: "SÂU BỆNH",
        author: "u/HaiLua",
        time: "5 giờ trước",
        title: "Phòng ngừa thán thư trên ớt mùa mưa đạt hiệu quả cao",
        content: "Mùa mưa độ ẩm cao thường gây thán thư thối trái ớt. Mình kết hợp cắt tỉa cành thông thoáng và phun luân phiên hoạt chất gốc đồng.",
        tag: "#than_thu",
        votes: 9,
        comments: []
      }
    ];
  });
  const [communityFilter, setCommunityFilter] = useState('ALL');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostCat, setNewPostCat] = useState('KỸ THUẬT');
  const [activePostModal, setActivePostModal] = useState(null);
  const [commentInput, setCommentInput] = useState('');

  // ── Module 7: Thư Viện PlantDoc (Dữ liệu từ diseases.json) ─────────────────
  const [diseases] = useState(localDiseasesData || {});
  const [librarySearch, setLibrarySearch] = useState('');
  const [selectedCropCategory, setSelectedCropCategory] = useState('ALL');
  const [selectedDiseaseModal, setSelectedDiseaseModal] = useState(null);

  // ── Module 8: Admin States ────────────────────────────────────────────────
  const [adminTab, setAdminTab] = useState('overview');
  const [activeModelInfo, setActiveModelInfo] = useState({
    active_model: "Ultralytics YOLO26n",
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

  const navigate = (tabKey) => {
    setCurrentPage(tabKey);
    setNavDropdownOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const handleDeleteUser = async (userObj) => {
    if ((userObj.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL) {
      showToast(lang === 'en' ? "Cannot delete Master Administrator account!" : "Không thể xóa tài khoản của Quản trị viên tối cao!");
      return;
    }
    const displayName = userObj.name || userObj.email || (lang === 'en' ? "user" : "người dùng");
    if (!window.confirm(lang === 'en' ? `Are you sure you want to delete account "${displayName}"?` : `Bạn có chắc chắn muốn xóa tài khoản "${displayName}" không?`)) {
      return;
    }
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
      } catch { }

      // 2. Kích hoạt hiệu ứng chuyển cảnh đăng nhập thành công
      setLoginAnim({
        name: finalUser.name,
        isMaster: finalIsMaster,
        role: finalUser.role,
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
  const handleLogout = () => {
    try {
      localStorage.removeItem('agritech_current_user');
    } catch { }
    setUser({
      name: "",
      email: "",
      role: "Guest",
      loggedIn: false,
    });
    setAuthForm({ name: '', email: '', pass: '' });
    setAuthError(null);
    setAuthModalOpen(false);
    showToast(lang === 'en' ? "Signed out of the system!" : "Đã đăng xuất khỏi hệ thống!");
    navigate('overview');
  };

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
    try { localStorage.setItem('agritech_current_user', JSON.stringify(adminUser)); } catch { }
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
      formData.append("crop_name", "Lúa");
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
                showToast(isVid
                  ? (lang === 'en' ? "Video AI diagnostic completed successfully!" : "Chẩn đoán video AI hoàn tất thành công!")
                  : (lang === 'en' ? "AI analysis completed successfully!" : "Phân tích AI hoàn tất thành công!"));
                try {
                  if (window.confetti) {
                    window.confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
                  }
                } catch {}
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
        showToast(isVid
          ? (lang === 'en' ? "Video AI diagnostic completed successfully!" : "Chẩn đoán video AI hoàn tất thành công!")
          : (lang === 'en' ? "AI analysis completed successfully!" : "Phân tích AI hoàn tất thành công!"));
        return;
      } else {
        const errData = await syncRes.json().catch(() => ({}));
        showToast(errData.detail || (lang === 'en' ? "Failed to analyze media. Please check the file!" : "Không thể phân tích tệp. Vui lòng kiểm tra lại file!"));
      }
    } catch {
      showToast(lang === 'en' ? "Connection error to AI diagnostic server. Please verify backend!" : "Lỗi kết nối tới máy chủ AI chẩn đoán. Vui lòng kiểm tra lại dịch vụ backend!");
    }
    setIsAnalyzing(false);
    setActiveTask(null);
  };

  // ── Chatbot Send Message ───────────────────────────────────────────────────
  const handleSendChat = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const userText = chatInput.trim();
    setChatInput('');

    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    const newMsgs = [...chatMessages, { role: "user", time: timeStr, text: userText }];

    // Intelligent agriculture reply
    let reply = "";
    const lower = userText.toLowerCase();
    if (lang === 'en') {
      reply = "Based on agronomic pathology and cultivation protocols:\n";
      if (lower.includes("rice") || lower.includes("blast") || lower.includes("brown spot") || lower.includes("lúa") || lower.includes("đốm nâu")) {
        reply += "1. Rice blast or brown spot symptoms: Immediately stop nitrogen (Urea) fertilization and maintain paddy water depth at 3-5cm.\n2. Alternate systemic fungicides such as Tricyclazole (Beam 75WP) or Azoxystrobin (Amistar Top 325SC).\n3. Supplement Potassium and Silicon-rich foliar fertilizers to reinforce leaf epidermal cell walls.";
      } else if (lower.includes("tomato") || lower.includes("curl") || lower.includes("leaf") || lower.includes("cà chua") || lower.includes("xoăn")) {
        reply += "1. Early/late blight on tomato: Spray copper-based fungicides or Mancozeb (Antracol 70WP, Ridomil Gold).\n2. If leaf curl is caused by whiteflies transmitting virus: Apply Thiamethoxam (Actara 25WG) to eliminate vector insects and rogue heavily infected plants.";
      } else if (lower.includes("pesticide") || lower.includes("spray") || lower.includes("dosage") || lower.includes("rights") || lower.includes("thuốc")) {
        reply += "The 4 Rights principles for pesticide application:\n• Right product: Match active ingredient to specific fungal, bacterial, or insect pest.\n• Right dosage: Strictly follow manufacturer dilution tables; do not overdose.\n• Right time: Spray at initial symptom onset, during cool early mornings or late afternoons.\n• Right method: Thoroughly mist both upper and lower foliage, adhering to pre-harvest intervals.";
      } else {
        reply += "1. Inspect both upper and lower leaf surfaces for necrotic lesions, chlorotic halos, or fungal spores.\n2. You can upload an image of the leaf to 'AI Vision Scanner' for automatic recognition and comprehensive treatment prescriptions.";
      }
    } else {
      reply = "Dựa trên cơ sở dữ liệu bệnh học và quy trình canh tác:\n";
      if (lower.includes("lúa") || lower.includes("đốm nâu") || lower.includes("đạo ôn")) {
        reply += "1. Triệu chứng đốm nâu hoặc đạo ôn lá: Ngưng ngay phân đạm đơn (Urê), giữ mực nước ruộng 3-5cm.\n2. Phun luân phiên thuốc nấm nội hấp như Amistar Top 325SC hoặc Beam 75WP.\n3. Bổ sung Kali và phân bón lá giàu Silic để cứng tế bào biểu bì lá.";
      } else if (lower.includes("cà chua") || lower.includes("cháy lá") || lower.includes("xoăn")) {
        reply += "1. Bệnh cháy lá sớm/sương mai: Phun thuốc gốc đồng hoặc hoạt chất Mancozeb (Antracol 70WP, Ridomil Gold).\n2. Nếu xoăn lá do bọ phấn trắng chích hút truyền virus: Sử dụng Actara 25WG diệt môi giới và nhổ bỏ cây bệnh nặng.";
      } else if (lower.includes("thuốc") || lower.includes("phun") || lower.includes("liều")) {
        reply += "Nguyên tắc 4 đúng khi dùng thuốc BVTV:\n• Đúng thuốc: Chọn đúng đối tượng nấm khuẩn hay sâu hại.\n• Đúng liều lượng: Đọc kỹ hướng dẫn trên bao bì, không tự ý tăng liều.\n• Đúng lúc: Phun khi vết bệnh chớm xuất hiện, lúc sáng sớm hoặc chiều mát.\n• Đúng cách: Phun ướt đều 2 mặt lá và tán cây, tuân thủ thời gian cách ly.";
      } else {
        reply += "1. Bạn hãy kiểm tra vết bệnh ở mặt trên và mặt dưới lá để xem có quầng vàng hay ổ bào tử không.\n2. Có thể tải ảnh lá cây vào chức năng 'Chẩn Đoán AI' để hệ thống nhận diện tự động và trích xuất phác đồ điều trị chính xác.";
      }
    }

    newMsgs.push({ role: "ai", time: timeStr, text: reply });
    setChatMessages(newMsgs);
  };

  // ── Render Page Components ─────────────────────────────────────────────────
  const renderContent = () => {
    switch (currentPage) {
      // ── TRANG TỔNG QUAN (Trang đầu tiên khi mở web) ──
      case 'overview':
      case 'home':
        return (
          <div>
            {/* Hero Banner */}
            <div className="dark-card" style={{ marginBottom: 24, padding: '36px 32px', background: 'linear-gradient(135deg, rgba(8,26,17,0.95) 0%, rgba(13,38,26,0.85) 100%)' }}>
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
                    <button className="btn-dark" onClick={() => navigate('user')}>{t.btnUser}</button>
                    {(user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL && (
                      <button className="btn-dark" onClick={() => navigate('admin')}>{t.btnAdmin}</button>
                    )}
                  </div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 20, padding: 22 }}>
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
                      <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)' }}>{Object.keys(diseases).length}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {lang === 'en' ? 'Pathologies in PlantDoc Library' : 'Chứng bệnh trong thư viện PlantDoc'}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 14 }}>
                      <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)' }}>26</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {lang === 'en' ? 'AI Disease Classes Supported' : 'Lớp bệnh cây trồng được hỗ trợ'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>



            {/* AI Workflow steps */}
            <div className="dark-card">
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
                    {activeModelInfo.has_custom_model ? (lang === 'en' ? '🎯 Custom Model (best.pt)' : '🎯 Model riêng (best.pt)') : (lang === 'en' ? '📦 Base Model (YOLO26n)' : '📦 Model nền (YOLO26n)')}: {activeModelInfo.active_model}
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
                <div>
                  {scanResult ? (
                    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 18, padding: 20 }}>
                      <div className="tag-eyebrow">
                        {lang === 'en' ? 'CLINICAL DIAGNOSTIC REPORT' : 'BÁO CÁO CHẨN ĐOÁN LÂM SÀNG'}
                      </div>
                      <h3 style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)', marginBottom: 6 }}>
                        {scanResult.disease_info?.disease_name || (lang === 'en' ? "Leaf Disease Detected" : "Phát hiện bệnh lá")}
                      </h3>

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

                      {scanResult.annotated_image && (
                        <div style={{ marginBottom: 14 }}>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>
                            {scanResult.is_video ? (lang === 'en' ? 'REPRESENTATIVE KEYFRAME WITH DETECTED LESIONS:' : 'KHUNG HÌNH TIÊU BIỂU KHOANH VÙNG BỆNH:') : (lang === 'en' ? 'AI DETECTED LESIONS:' : 'KHOANH VÙNG BỆNH TỔN THƯƠNG:')}
                          </div>
                          <img
                            src={`data:image/jpeg;base64,${scanResult.annotated_image}`}
                            alt="AI Detection"
                            style={{ width: '100%', maxHeight: 240, objectFit: 'contain', borderRadius: 10, border: '1px solid rgba(52, 211, 153, 0.4)', background: '#000' }}
                          />
                        </div>
                      )}

                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                        <span className="pill-badge">
                          {lang === 'en' ? `CONFIDENCE: ${scanResult.confidence}%` : `ĐỘ TIN CẬY: ${scanResult.confidence}%`}
                        </span>
                        <span className="pill-badge warn">
                          {lang === 'en' ? `SEVERITY: ${scanResult.disease_info?.severity || "Moderate"}` : `MỨC ĐỘ: ${scanResult.disease_info?.severity || "Trung bình"}`}
                        </span>
                        <span className="pill-badge">
                          {lang === 'en' ? `SPREAD: ${scanResult.disease_info?.spread_speed || "Fast"}` : `LÂY LAN: ${scanResult.disease_info?.spread_speed || "Nhanh"}`}
                        </span>
                      </div>

                      <div style={{ fontSize: 13, color: 'var(--text-light)', marginBottom: 6 }}>
                        <strong>{lang === 'en' ? 'Identified Crop:' : 'Cây trồng nhận diện:'}</strong> <span style={{ color: 'var(--neon)', fontWeight: 700 }}>{scanResult.crop_name || scanResult.class_name?.split('___')[0] || (lang === 'en' ? "Apple" : "Táo")}</span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-light)', marginBottom: 12 }}>
                        <strong>{lang === 'en' ? 'Causative Pathogen:' : 'Tác nhân gây bệnh:'}</strong> {scanResult.disease_info?.pathogen || (lang === 'en' ? "Under analysis" : "Đang xác định")}
                      </div>

                      <div style={{ background: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 12, marginBottom: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--neon)', marginBottom: 6 }}>
                          {lang === 'en' ? 'Recommended Treatment Regimen:' : 'Phác đồ điều trị khuyến nghị:'}
                        </div>
                        {scanResult.disease_info?.treatment?.length > 0 ? (
                          <ul style={{ paddingLeft: 18, fontSize: 12, color: 'var(--text-muted)' }}>
                            {scanResult.disease_info.treatment.map((t, idx) => <li key={idx} style={{ marginBottom: 4 }}>{t}</li>)}
                          </ul>
                        ) : (
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {lang === 'en' ? 'Continue with standard crop maintenance.' : 'Tiếp tục duy trì quy trình chăm sóc hiện tại.'}
                          </div>
                        )}
                      </div>

                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
                        <strong>{lang === 'en' ? 'Preventive Measures:' : 'Biện pháp phòng ngừa:'}</strong> {scanResult.disease_info?.prevention || (lang === 'en' ? 'Sanitize field and isolate infected crop batches.' : 'Vệ sinh đồng ruộng và cách ly cây bệnh.')}
                      </div>

                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <button className="btn-neon" style={{ fontSize: 11, padding: '8px 14px' }} onClick={() => navigate('recommend')}>
                          {lang === 'en' ? '🩺 View Detailed Regimen' : '🩺 Xem Phác Đồ Chi Tiết'}
                        </button>
                        <button className="btn-dark" style={{ fontSize: 11, padding: '8px 14px' }} onClick={() => navigate('chatbot')}>
                          {lang === 'en' ? '💬 Consult AI Advisor' : '💬 Hỏi Cố Vấn AI'}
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
                            {lang === 'en' ? '3. YOLO26' : '3. YOLO26 AI'}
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
              <div className="tag-eyebrow">{lang === 'en' ? 'SUGGESTED PROMPTS' : 'PROMPT GỢI Ý'}</div>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 12 }}>
                {lang === 'en' ? 'Common Questions' : 'Câu hỏi thường gặp'}
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {samplePrompts.map((q, idx) => (
                  <div
                    key={idx}
                    onClick={() => { setChatInput(q); }}
                    style={{ padding: 10, borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', fontSize: 12, cursor: 'pointer' }}
                  >
                    💬 {q}
                  </div>
                ))}
              </div>
            </div>

            <div className="cream-shell" style={{ display: 'flex', flexDirection: 'column', minHeight: 560 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, borderBottom: '1px solid var(--border-light)', marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-dark)' }}>AgroPro AI Advisor</div>
                  <div style={{ fontSize: 11, color: 'var(--text-dark-muted)' }}>
                    {lang === 'en' ? 'Online Agronomic & Plant Protection Consultation' : 'Tư vấn kỹ thuật nông nghiệp trực tuyến'}
                  </div>
                </div>
                <button
                  className="btn-dark"
                  style={{ padding: '6px 12px', fontSize: 11, background: '#102a1e' }}
                  onClick={() => setChatMessages([])}
                >
                  {lang === 'en' ? 'Clear History' : 'Xóa Lịch Sử'}
                </button>
              </div>

              {/* Chat Message List */}
              <div style={{ flex: 1, overflowY: 'auto', maxHeight: 380, display: 'flex', flexDirection: 'column', gap: 12, paddingRight: 6, marginBottom: 14 }}>
                {chatMessages.map((m, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div
                      style={{
                        maxWidth: '82%',
                        padding: '12px 16px',
                        borderRadius: m.role === 'user' ? '16px 16px 2px 16px' : '16px 16px 16px 2px',
                        background: m.role === 'user' ? '#1fd675' : '#fff',
                        color: m.role === 'user' ? '#042414' : 'var(--text-dark)',
                        fontSize: 13,
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                        whiteSpace: 'pre-line'
                      }}
                    >
                      <div style={{ fontSize: 9, opacity: 0.7, marginBottom: 4, fontWeight: 700 }}>
                        {m.role === 'user' ? (lang === 'en' ? 'YOU' : 'BẠN') : 'AGROPRO AI'} · {m.time}
                      </div>
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>

              {/* Chat Input Form */}
              <form onSubmit={handleSendChat} style={{ display: 'flex', gap: 8, background: '#fff', padding: 8, borderRadius: 14, border: '1px solid var(--border-light)' }}>
                <input
                  className="input-field"
                  style={{ border: 'none', background: 'transparent' }}
                  placeholder={lang === 'en' ? "Ask a question about crops, pests, diseases, or fertilizer..." : "Nhập câu hỏi về cây trồng, sâu bệnh hoặc phân bón..."}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  required
                />
                <button type="submit" className="btn-neon" style={{ padding: '0 16px', borderRadius: 10 }}>
                  {lang === 'en' ? 'Send' : 'Gửi'}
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

            {/* Disease Selector Dropdown / Pills if diseases exist */}
            {Object.keys(diseases).length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
                {Object.keys(diseases).slice(0, 8).map(k => (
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
                  <button className="btn-dark" onClick={() => window.print()}>
                    {lang === 'en' ? '🖨️ Print Regimen' : '🖨️ In Phác Đồ'}
                  </button>
                  <button className="btn-dark" onClick={() => navigate('pesticide')}>
                    {lang === 'en' ? '🧪 Search Pesticides →' : '🧪 Tra Cứu Thuốc Phù Hợp →'}
                  </button>
                </div>
              </div>
            )}
          </div>
        );

      // ── THUỐC BVTV & BẢN ĐỒ ──
      case 'pesticide':
        const filteredPest = pesticides.filter(p => {
          const matchQ = !pesticideSearch || p.name.toLowerCase().includes(pesticideSearch.toLowerCase()) || p.ingredient.toLowerCase().includes(pesticideSearch.toLowerCase());
          const matchType = pesticideTypeFilter === 'ALL' || p.type === pesticideTypeFilter;
          return matchQ && matchType;
        });

        return (
          <div className="cream-shell">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
              <div>
                <div className="tag-eyebrow">
                  {lang === 'en' ? 'PESTICIDES & PEST MAP' : 'THƯ VIỆN THUỐC BVTV & BẢN ĐỒ'}
                </div>
                <h2 style={{ fontSize: 32, fontWeight: 800 }}>
                  {lang === 'en' ? 'Pesticides & Plant Protection Catalog' : 'Tra cứu thuốc bảo vệ thực vật'}
                </h2>
              </div>
              <select
                className="input-field"
                style={{ width: 220 }}
                value={mapRegion}
                onChange={(e) => {
                  setMapRegion(e.target.value);
                  showToast(lang === 'en' ? `Switched map region: ${e.target.value}` : `Bản đồ chuyển vùng: ${e.target.value}`);
                }}
              >
                <option value="Toàn quốc">{lang === 'en' ? 'Map: Nationwide' : 'Bản đồ: Toàn quốc'}</option>
                <option value="Hà Nội">{lang === 'en' ? 'Map: Hanoi Region' : 'Bản đồ: Hà Nội'}</option>
                <option value="Đà Nẵng">{lang === 'en' ? 'Map: Da Nang Region' : 'Bản đồ: Đà Nẵng'}</option>
                <option value="Đồng Tháp">{lang === 'en' ? 'Map: Mekong Delta (Dong Thap)' : 'Bản đồ: Đồng Tháp'}</option>
              </select>
            </div>

            {/* Filter & Search Bar */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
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
                {lang === 'en' ? 'Insecticides' : 'Trừ Sâu'}
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, alignItems: 'start' }}>
              <div>
                {filteredPest.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '56px 20px', background: '#fff', borderRadius: 16, border: '1px dashed var(--border-light)' }}>
                    <div style={{ fontSize: 44, marginBottom: 12 }}>🧪</div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-dark)', marginBottom: 6 }}>
                      {lang === 'en' ? 'No Pesticides in Catalog' : 'Chưa có dữ liệu thuốc BVTV'}
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--text-dark-muted)', maxWidth: 440, margin: '0 auto 16px' }}>
                      {lang === 'en'
                        ? 'The pesticide catalog is currently empty. Use the form on the right to add new pesticides or upload a dataset.'
                        : 'Danh mục thuốc bảo vệ thực vật hiện đang trống. Bạn có thể sử dụng biểu mẫu bên cạnh để thêm thuốc mới hoặc tải file dữ liệu lên hệ thống.'}
                    </p>
                  </div>
                ) : (
                  <div className="grid-2" style={{ gap: 14 }}>
                    {filteredPest.map(item => (
                      <div key={item.id} className="cream-card">
                        <span className="pill-badge" style={{ background: '#f0f0eb', color: 'var(--text-dark)', marginBottom: 8 }}>
                          {item.type === 'THUỐC TRỪ NẤM' ? (lang === 'en' ? 'FUNGICIDE' : 'THUỐC TRỪ NẤM') : (item.type === 'THUỐC TRỪ SÂU' ? (lang === 'en' ? 'INSECTICIDE' : 'THUỐC TRỪ SÂU') : item.type)}
                        </span>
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
                          style={{ padding: '6px 12px', fontSize: 11, background: '#102a1e' }}
                          onClick={() => showToast(lang === 'en' ? `Viewing dosage instructions for ${item.name}` : `Xem chi tiết liều dùng ${item.name}`)}
                        >
                          {lang === 'en' ? 'Dosage Guidelines →' : 'Hướng dẫn liều lượng →'}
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
                    <div>
                      {lang === 'en'
                        ? <>1. <strong>Right product:</strong> Select the correct formulation targeted at the pest or pathogen.</>
                        : <>1. <strong>Đúng thuốc:</strong> Lựa chọn đúng loại thuốc đặc trị đối tượng dịch hại.</>}
                    </div>
                    <div>
                      {lang === 'en'
                        ? <>2. <strong>Right time:</strong> Spray when pest larvae newly hatch or lesion spots first appear.</>
                        : <>2. <strong>Đúng lúc:</strong> Phun khi sâu non mới nở hoặc vết bệnh chớm phát sinh.</>}
                    </div>
                    <div>
                      {lang === 'en'
                        ? <>3. <strong>Right concentration & dosage:</strong> Dilute accurately following manufacturer specifications.</>
                        : <>3. <strong>Đúng nồng độ & liều lượng:</strong> Pha chuẩn theo khuyến cáo nhà sản xuất.</>}
                    </div>
                    <div>
                      {lang === 'en'
                        ? <>4. <strong>Right method:</strong> Wet foliage evenly, avoid spraying under scorching midday sun.</>
                        : <>4. <strong>Đúng cách:</strong> Phun ướt đều tán lá, tránh phun lúc trưa nắng gắt.</>}
                    </div>
                  </div>
                </div>

                <div className="cream-card">
                  <div className="tag-eyebrow">
                    {lang === 'en' ? 'ADD NEW PESTICIDE TO CATALOG' : 'THÊM THUỐC MỚI VÀO DANH MỤC'}
                  </div>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!newPestForm.name) return;
                    setPesticides([{ id: Date.now(), ...newPestForm, type: "THUỐC TRỪ NẤM", isolation: lang === 'en' ? "7 days" : "7 ngày", desc: lang === 'en' ? "Newly added formulation." : "Thuốc mới bổ sung." }, ...pesticides]);
                    setNewPestForm({ name: '', ingredient: '', crops: '', target: '' });
                    showToast(lang === 'en' ? "Added new pesticide successfully!" : "Đã thêm thuốc mới thành công!");
                  }} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input className="input-field" placeholder={lang === 'en' ? "Pesticide name" : "Tên thuốc"} value={newPestForm.name} onChange={(e) => setNewPestForm({ ...newPestForm, name: e.target.value })} required />
                    <input className="input-field" placeholder={lang === 'en' ? "Active ingredient" : "Hoạt chất"} value={newPestForm.ingredient} onChange={(e) => setNewPestForm({ ...newPestForm, ingredient: e.target.value })} required />
                    <input className="input-field" placeholder={lang === 'en' ? "Target crops" : "Cây áp dụng"} value={newPestForm.crops} onChange={(e) => setNewPestForm({ ...newPestForm, crops: e.target.value })} required />
                    <input className="input-field" placeholder={lang === 'en' ? "Target pest/disease" : "Đối tượng phòng trừ"} value={newPestForm.target} onChange={(e) => setNewPestForm({ ...newPestForm, target: e.target.value })} required />
                    <button type="submit" className="btn-neon" style={{ marginTop: 4 }}>
                      {lang === 'en' ? '+ Add Pesticide' : '+ Thêm Thuốc'}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        );

      // ── CỘNG ĐỒNG NÔNG NGHIỆP ──
      case 'community':
        const filteredPosts = posts.filter(p => communityFilter === 'ALL' || p.category === communityFilter);
        return (
          <div className="cream-shell">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
              <div>
                <div className="tag-eyebrow">
                  {lang === 'en' ? 'CULTIVATION FORUM' : 'DIỄN ĐÀN CANH TÁC'}
                </div>
                <h2 style={{ fontSize: 32, fontWeight: 800 }}>
                  {lang === 'en' ? 'Grower & Agronomist Community' : 'Cộng đồng nhà vườn & kỹ sư'}
                </h2>
              </div>
            </div>

            {/* Filter Pills */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
              {[
                { key: 'ALL', label: lang === 'en' ? 'All Topics' : 'Tất Cả' },
                { key: 'KỸ THUẬT', label: lang === 'en' ? 'Techniques' : 'Kỹ thuật' },
                { key: 'SÂU BỆNH', label: lang === 'en' ? 'Pests & Diseases' : 'Sâu bệnh' },
                { key: 'KINH NGHIỆM', label: lang === 'en' ? 'Experience' : 'Kinh nghiệm' }
              ].map(c => (
                <button
                  key={c.key}
                  onClick={() => setCommunityFilter(c.key)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 999,
                    border: 'none',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: communityFilter === c.key ? '#1fd675' : '#f0f0ea',
                    color: communityFilter === c.key ? '#042012' : 'var(--text-dark-muted)'
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, alignItems: 'start' }}>
              {/* Post List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {filteredPosts.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '56px 20px', background: '#fff', borderRadius: 16, border: '1px dashed var(--border-light)' }}>
                    <div style={{ fontSize: 44, marginBottom: 12 }}>💬</div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-dark)', marginBottom: 6 }}>
                      {lang === 'en' ? 'No community posts yet' : 'Chưa có bài viết nào trong cộng đồng'}
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--text-dark-muted)', maxWidth: 440, margin: '0 auto' }}>
                      {lang === 'en'
                        ? 'Be the first to share farming experience or ask questions in the form on the right.'
                        : 'Hãy là người đầu tiên đăng bài chia sẻ kinh nghiệm canh tác hoặc đặt câu hỏi ở khung bên phải.'}
                    </p>
                  </div>
                ) : (
                  filteredPosts.map(p => (
                    <div key={p.id} className="cream-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-dark-muted)', marginBottom: 4 }}>
                        <span style={{ fontWeight: 700, color: '#0d8a4e' }}>{p.category} · {p.author}</span>
                        <span>{p.time}</span>
                      </div>
                      <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 6, cursor: 'pointer' }} onClick={() => setActivePostModal(p)}>
                        {p.title}
                      </h3>
                      <p style={{ fontSize: 13, color: 'var(--text-dark-muted)', marginBottom: 10 }}>{p.content}</p>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ padding: '3px 10px', borderRadius: 999, background: '#e6f7ee', color: '#0d8a4e', fontSize: 11, fontWeight: 600 }}>{p.tag}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <button
                            style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontWeight: 700 }}
                            onClick={() => {
                              setPosts(posts.map(x => x.id === p.id ? { ...x, votes: x.votes + 1 } : x));
                            }}
                          >
                            ▲ {p.votes}
                          </button>
                          <button
                            className="btn-dark"
                            style={{ padding: '4px 10px', fontSize: 11, background: '#102a1e' }}
                            onClick={() => setActivePostModal(p)}
                          >
                            💬 {p.comments.length} {lang === 'en' ? 'Comments' : 'Bình luận'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Create Post Form */}
              <div className="cream-card">
                <div className="tag-eyebrow">
                  {lang === 'en' ? 'CREATE NEW POST' : 'TẠO BÀI VIẾT MỚI'}
                </div>
                <form onSubmit={(e) => {
                  e.preventDefault();
                  if (!newPostTitle.trim() || !newPostContent.trim()) return;
                  setPosts([
                    {
                      id: Date.now(),
                      category: newPostCat,
                      author: `u/${user.name}`,
                      time: lang === 'en' ? "Just now" : "Vừa xong",
                      title: newPostTitle.trim(),
                      content: newPostContent.trim(),
                      tag: "#agri",
                      votes: 1,
                      comments: []
                    },
                    ...posts
                  ]);
                  setNewPostTitle('');
                  setNewPostContent('');
                  showToast(lang === 'en' ? "Published new post!" : "Đã đăng bài viết mới!");
                }} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input
                    className="input-field"
                    placeholder={lang === 'en' ? "Title of question / experience..." : "Tiêu đề câu hỏi / kinh nghiệm..."}
                    value={newPostTitle}
                    onChange={(e) => setNewPostTitle(e.target.value)}
                    required
                  />
                  <textarea
                    className="input-field"
                    rows={3}
                    placeholder={lang === 'en' ? "Detailed explanation / observation..." : "Nội dung chi tiết..."}
                    value={newPostContent}
                    onChange={(e) => setNewPostContent(e.target.value)}
                    required
                  />
                  <select className="input-field" value={newPostCat} onChange={(e) => setNewPostCat(e.target.value)}>
                    <option value="KỸ THUẬT">{lang === 'en' ? 'Techniques' : 'Kỹ thuật'}</option>
                    <option value="SÂU BỆNH">{lang === 'en' ? 'Pests & Diseases' : 'Sâu bệnh'}</option>
                    <option value="KINH NGHIỆM">{lang === 'en' ? 'Experience' : 'Kinh nghiệm'}</option>
                  </select>
                  <button type="submit" className="btn-neon">
                    {lang === 'en' ? 'Publish Post' : 'Đăng Bài Viết'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        );

      // ── THƯ VIỆN PLANTDOC (Dữ liệu thực từ diseases.json) ──
      case 'library':
        const diseaseList = Object.keys(diseases).map(k => ({ key: k, ...diseases[k] }));
        const cropsList = ["ALL", ...new Set(diseaseList.map(d => d.key.split('___')[0]))];

        const filteredDiseases = diseaseList.filter(d => {
          const matchQ = !librarySearch || d.disease_name.toLowerCase().includes(librarySearch.toLowerCase()) || d.pathogen.toLowerCase().includes(librarySearch.toLowerCase());
          const matchCrop = selectedCropCategory === 'ALL' || d.key.startsWith(selectedCropCategory);
          return matchQ && matchCrop;
        });

        return (
          <div className="dark-card">
            <div className="tag-eyebrow">
              {lang === 'en' ? 'PLANTDOC ENCYCLOPEDIA' : 'THƯ VIỆN BỆNH CÂY TRỒNG PLANTDOC'}
            </div>
            <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 8 }}>
              {lang === 'en' ? 'Agricultural Pathology Dictionary' : 'Từ điển tra cứu bệnh nông nghiệp'}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 18 }}>
              {lang === 'en'
                ? 'Search pathology details, visual symptoms, and treatment protocols from the PlantDoc database.'
                : 'Hệ thống tra cứu thông tin bệnh học, triệu chứng và phác đồ điều trị khi nạp tệp dữ liệu PlantDoc.'}
            </p>

            {/* Crop Category Filter & Search */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
              <input
                className="input-field"
                style={{ maxWidth: 340 }}
                placeholder={lang === 'en' ? "🔍 Search by disease, crop, or symptoms..." : "🔍 Tìm theo tên bệnh, loại cây hoặc triệu chứng..."}
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
              />
              <select
                className="input-field"
                style={{ width: 180 }}
                value={selectedCropCategory}
                onChange={(e) => setSelectedCropCategory(e.target.value)}
              >
                <option value="ALL">{lang === 'en' ? 'All Crop Species' : 'Tất cả cây trồng'}</option>
                {cropsList.filter(c => c !== 'ALL').map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {filteredDiseases.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '56px 20px', background: 'rgba(255,255,255,0.02)', borderRadius: 16, border: '1px dashed var(--border-dark)' }}>
                <div style={{ fontSize: 44, marginBottom: 12 }}>📚</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-light)', marginBottom: 6 }}>
                  {lang === 'en' ? 'PlantDoc pathology library currently has no data' : 'Thư viện bệnh học PlantDoc hiện chưa có dữ liệu'}
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 460, margin: '0 auto' }}>
                  {lang === 'en'
                    ? 'No pathology dataset has been loaded yet. Pathogen catalogs, symptoms, and treatment protocols will appear here.'
                    : 'Chưa có tệp dữ liệu bệnh học nào được nạp. Danh mục bệnh học, tác nhân và phác đồ điều trị sẽ tự động hiển thị tại đây khi bạn cung cấp tệp dữ liệu hoặc tệp cấu hình bệnh cây.'}
                </p>
              </div>
            ) : (
              <div className="grid-3" style={{ gap: 14 }}>
                {filteredDiseases.map(d => (
                  <div key={d.key} className="disease-card">
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--neon)', textTransform: 'uppercase', marginBottom: 4 }}>
                        {d.key.split('___')[0]}
                      </div>
                      <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>{d.disease_name}</h3>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                        <strong>{lang === 'en' ? 'Pathogen:' : 'Tác nhân:'}</strong> {d.pathogen}
                      </div>
                      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                        <span className="pill-badge warn" style={{ fontSize: 10 }}>{d.severity}</span>
                        <span className="pill-badge" style={{ fontSize: 10 }}>{lang === 'en' ? 'Spread:' : 'Lây lan:'} {d.spread_speed}</span>
                      </div>
                    </div>
                    <button
                      className="btn-dark"
                      style={{ padding: '6px 12px', fontSize: 11 }}
                      onClick={() => setSelectedDiseaseModal(d)}
                    >
                      {lang === 'en' ? 'View Regimen Details →' : 'Xem Chi Tiết Phác Đồ →'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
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
                  {isMaster ? (t.shortcutsAdminDesc || 'Quản lý toàn diện người dùng, cấu hình mô hình YOLO26 và hệ thống') : (t.shortcutsUserDesc || 'Chẩn đoán AI PlantDoc, phác đồ điều trị và cố vấn nông nghiệp')}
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
                  onClick={handleLogout}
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
                    onClick={handleLogout}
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
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-dark-muted)' }}>{t.postsCount || (lang === 'en' ? "COMMUNITY POSTS" : "BÀI VIẾT DIỄN ĐÀN")}</div>
                <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>
                  {posts.filter(p => p.author && p.author.includes(targetDisplayName)).length || 1}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-dark-muted)', marginTop: 2 }}>{lang === 'en' ? 'Community contributions' : 'Đóng góp cộng đồng'}</div>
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
                      {lang === 'en' ? 'Sample: Rice leaf · AI YOLO26 Confidence: 94.2% · Regimen: Tricyclazole' : 'Mẫu chụp: Lá lúa · Độ tin cậy AI YOLO26: 94.2% · Phác đồ: Tricyclazole'}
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
                      {lang === 'en' ? 'Sample: Tomato leaf · AI YOLO26 Confidence: 88.7% · Regimen: Difenoconazole' : 'Mẫu chụp: Lá cà chua · Độ tin cậy AI YOLO26: 88.7% · Phác đồ: Difenoconazole'}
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
                  👥 {lang === 'en' ? `Users (${usersList.filter(u => !u.is_master_admin).length})` : `Người dùng (${usersList.filter(u => !u.is_master_admin).length})`}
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
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'YOLO26 Core Engine' : 'Động cơ YOLO26 Core'}</div>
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
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: '#6ee7b7' }}>YOLO26 & Gemini AI</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'Analyzes 26 crop disease classes' : 'Phân tích 26 chứng bệnh cây'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'SMTP GMAIL GATEWAY' : 'HÒM THƯ SMTP GMAIL'}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: '#93c5fd' }}>{lang === 'en' ? 'Verified App Pass' : 'Đã xác thực App Pass'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{lang === 'en' ? 'Automated welcome & advisory dispatch' : 'Tự động gửi email kích hoạt'}</div>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', borderRadius: 14, padding: 16 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lang === 'en' ? 'DATABASE ENGINE' : 'CƠ SỞ DỮ LIỆU'}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: '#fef08a' }}>{lang === 'en' ? '10 Clean Data Tables' : '10 Bảng dữ liệu sạch'}</div>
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
                        {lang === 'en' ? 'Scan and reload weights (best.pt / yolo26n.pt) and inspect YOLO26 Vision Engine status.' : 'Quét và nạp lại trọng số best.pt / yolo26n.pt và kiểm tra trạng thái YOLO26 Vision Engine.'}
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
              {loginAnim.isMaster ? '👑' : '🌿'}
            </div>
            <div className="login-anim-badge">
              {loginAnim.isMaster ? 'MASTER ADMINISTRATOR' : (lang === 'en' ? 'AUTHENTICATION SUCCESSFUL' : 'XÁC THỰC THÀNH CÔNG')}
            </div>
            <h2 className="login-anim-title">
              {loginAnim.isMaster
                ? (lang === 'en' ? `Welcome Administrator ${loginAnim.name}!` : `Xin chào Quản trị viên ${loginAnim.name}!`)
                : (lang === 'en' ? `Welcome back, ${loginAnim.name}!` : `Chào mừng ${loginAnim.name} trở lại!`)}
            </h2>
            <p className="login-anim-subtitle">
              {loginAnim.isMaster
                ? (lang === 'en' ? 'Starting AgriTech Supervisory & Agricultural OS...' : 'Đang khởi động Hệ thống Giám sát & Quản trị Nông nghiệp AgriTech...')
                : (lang === 'en' ? 'Connecting AI PlantDoc diagnostic engine & advisor...' : 'Đang kết nối hệ thống chẩn đoán AI PlantDoc & cố vấn nông nghiệp...')}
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

        <div className="nav-center">
          <button
            className="nav-switcher-btn"
            onClick={(e) => { e.stopPropagation(); setNavDropdownOpen(!navDropdownOpen); }}
          >
            <span style={{ fontSize: 15, color: 'var(--neon)' }}>☰</span>
            <div>
              <span className="nav-switcher-label">{t.navLabel}</span>
              <span className="nav-switcher-current">{t.tabs[currentPage] || (currentPage === 'profile' ? (lang === 'en' ? 'Personal Profile' : 'Hồ Sơ Cá Nhân') : (lang === 'en' ? 'Overview' : "Tổng Quan"))}</span>
            </div>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 6 }}>▼</span>
          </button>
          <div className={`nav-dropdown ${navDropdownOpen ? 'open' : ''}`}>
            {Object.keys(t.tabs).map(k => {
              if (k === 'admin' && (user.email || '').trim().toLowerCase() !== MASTER_ADMIN_EMAIL) {
                return null;
              }
              return (
                <button
                  key={k}
                  className={`nav-drop-item ${currentPage === k ? 'active' : ''}`}
                  onClick={() => navigate(k)}
                >
                  <span>{t.tabs[k]}</span>
                  <span style={{ fontSize: 11, opacity: 0.7 }}>→</span>
                </button>
              );
            })}
            {user.loggedIn && (
              <button
                className={`nav-drop-item ${currentPage === 'profile' ? 'active' : ''}`}
                onClick={() => navigate('profile')}
              >
                <span>{t.tabs.profile || (lang === 'en' ? '🪪 Personal Profile' : '🪪 Hồ Sơ Cá Nhân (Profile)')}</span>
                <span style={{ fontSize: 11, opacity: 0.7 }}>→</span>
              </button>
            )}
          </div>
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
              onClick={handleLogout}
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
        <div className="quick-module-strip">
          {Object.keys(t.tabs).map(k => {
            if (k === 'admin' && (user.email || '').trim().toLowerCase() !== MASTER_ADMIN_EMAIL) {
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
                {k === 'community' && '👥 '}
                {k === 'library' && '📚 '}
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

        {/* Dynamic Page Content */}
        {renderContent()}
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

      {/* ── Disease Detail Modal in Library ───────────────────────────────────── */}
      {selectedDiseaseModal && (
        <div className="modal-backdrop" onClick={() => setSelectedDiseaseModal(null)}>
          <div className="modal-box wide" onClick={(e) => e.stopPropagation()}>
            <button className="close-x" onClick={() => setSelectedDiseaseModal(null)}>✕</button>
            <div className="tag-eyebrow">{lang === 'en' ? 'PLANTDOC LIBRARY · TREATMENT REGIMEN' : 'THƯ VIỆN PLANTDOC · PHÁC ĐỒ ĐIỀU TRỊ'}</div>
            <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--neon)', marginBottom: 8 }}>
              {selectedDiseaseModal.disease_name}
            </h2>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <span className="pill-badge warn">{lang === 'en' ? 'Severity:' : 'Mức độ:'} {selectedDiseaseModal.severity}</span>
              <span className="pill-badge">{lang === 'en' ? 'Spread:' : 'Lây lan:'} {selectedDiseaseModal.spread_speed}</span>
            </div>
            <p style={{ fontSize: 13, marginBottom: 10 }}>
              <strong>{lang === 'en' ? 'Pathogen:' : 'Tác nhân:'}</strong> {selectedDiseaseModal.pathogen}
            </p>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 14, borderRadius: 12, marginBottom: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--neon)', marginBottom: 6 }}>
                {lang === 'en' ? 'Prescribed treatment regimen:' : 'Phác đồ thuốc đặc trị:'}
              </div>
              <ul style={{ paddingLeft: 20, fontSize: 13 }}>
                {selectedDiseaseModal.treatment?.map((t, idx) => <li key={idx} style={{ marginBottom: 4 }}>{t}</li>)}
              </ul>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
              <strong>{lang === 'en' ? 'Preventive measures:' : 'Biện pháp phòng ngừa:'}</strong> {selectedDiseaseModal.prevention}
            </p>
            <button className="btn-neon" onClick={() => setSelectedDiseaseModal(null)}>
              {lang === 'en' ? 'Close' : 'Đóng'}
            </button>
          </div>
        </div>
      )}

      {/* ── Post Detail Modal in Community ───────────────────────────────────── */}
      {activePostModal && (
        <div className="modal-backdrop" onClick={() => setActivePostModal(null)}>
          <div className="modal-box light wide" onClick={(e) => e.stopPropagation()}>
            <button className="close-x" onClick={() => setActivePostModal(null)}>✕</button>
            <div style={{ background: '#102a1e', color: '#fff', padding: 16, borderRadius: 14, marginBottom: 14 }}>
              <div style={{ fontSize: 10, color: 'var(--neon)', fontWeight: 700 }}>{activePostModal.category} · {activePostModal.author}</div>
              <h3 style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>{activePostModal.title}</h3>
            </div>
            <p style={{ fontSize: 14, marginBottom: 14 }}>{activePostModal.content}</p>

            <form onSubmit={(e) => {
              e.preventDefault();
              if (!commentInput.trim()) return;
              const commentTime = lang === 'en' ? "Just now" : "Vừa xong";
              setPosts(posts.map(p => p.id === activePostModal.id ? {
                ...p,
                comments: [...p.comments, { author: `u/${user.name}`, time: commentTime, text: commentInput.trim() }]
              } : p));
              setActivePostModal({
                ...activePostModal,
                comments: [...activePostModal.comments, { author: `u/${user.name}`, time: commentTime, text: commentInput.trim() }]
              });
              setCommentInput('');
              showToast(lang === 'en' ? "Comment sent!" : "Đã gửi bình luận!");
            }} style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
              <input className="input-field" placeholder={lang === 'en' ? "Write a response or farming experience..." : "Viết phản hồi hoặc kinh nghiệm..."} value={commentInput} onChange={(e) => setCommentInput(e.target.value)} required />
              <button type="submit" className="btn-dark" style={{ background: '#102a1e' }}>
                {lang === 'en' ? 'Send' : 'Gửi'}
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 200, overflowY: 'auto' }}>
              {activePostModal.comments.map((c, i) => (
                <div key={i} style={{ padding: 10, borderRadius: 8, background: '#f5f5f0', fontSize: 12 }}>
                  <strong>{c.author}</strong> <span style={{ color: 'var(--text-dark-muted)' }}>· {c.time}:</span> {c.text}
                </div>
              ))}
            </div>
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
                  onClick={handleLogout}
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

      {/* ── Global Toast ──────────────────────────────────────────────────────── */}
      {toast && (
        <div className="toast-box" style={{ display: 'block' }}>
          {toast}
        </div>
      )}
    </div>
  );
}
