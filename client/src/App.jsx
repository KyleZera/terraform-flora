import React, { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import './App.css';
import localDiseasesData from './diseases.json';
import ConfirmDialogModal from './components/ConfirmDialogModal';
import OverviewPage from './pages/OverviewPage';
import { AboutPage, TechnologyPage, ContactPage } from './pages/InfoPages';
import AuthGatePage from './pages/AuthGatePage';

// Lazy-loaded pages & heavy modals (code-splitting để tối ưu tốc độ tải ban đầu)
const ClinicalReportModal = lazy(() => import('./components/ClinicalReportModal'));
const PesticideDosingModal = lazy(() => import('./components/PesticideDosingModal'));
const PesticideDetailModal = lazy(() => import('./components/PesticideDetailModal'));
const ThesisAnalyticsDashboard = lazy(() => import('./components/ThesisAnalyticsDashboard'));
const ScannerPage = lazy(() => import('./pages/ScannerPage'));
const ChatbotPage = lazy(() => import('./pages/ChatbotPage'));
const RecommendPage = lazy(() => import('./pages/RecommendPage'));
const PesticidePage = lazy(() => import('./pages/PesticidePage'));
const StorePage = lazy(() => import('./pages/StorePage'));
const CommunityPage = lazy(() => import('./pages/CommunityPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const UserPortalPage = lazy(() => import('./pages/UserPortalPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
import {
  API_BASE_URL,
  MASTER_ADMIN_EMAIL,
  CURRENT_YEAR,
  INACTIVITY_TIMEOUT_MS,
  DEFAULT_MASTER_BIO_VI,
  DEFAULT_FARMER_BIO_VI,
} from './constants/config';
import { I18N } from './constants/i18n';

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
      return { name: '', email: remembered, pass: '', confirmPass: '' };
    } catch {
      return { name: '', email: '', pass: '', confirmPass: '' };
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

  const compressAvatarFile = (file, maxDim = 256, quality = 0.82) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('File read error'));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => resolve(ev.target.result);
        img.onload = () => {
          try {
            const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(ev.target.result);
              return;
            }
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', quality));
          } catch {
            resolve(ev.target.result);
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

  const processAvatarFile = async (file) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast(lang === 'en' ? 'Please select an image file (JPG, PNG, WebP)!' : 'Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP)!');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast(lang === 'en' ? 'Image size cannot exceed 10MB!' : 'Dung lượng ảnh không được vượt quá 10MB!');
      return;
    }

    try {
      const base64Data = await compressAvatarFile(file, 256, 0.82);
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

      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/profile/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          email: user.email,
          display_name: user.displayName || user.name,
          pronouns: user.pronouns,
          bio: user.bio,
          avatar: base64Data
        })
      });
      if (res.ok) {
        showToast(lang === 'en' ? '✅ Avatar updated & synced to server!' : '✅ Đã cập nhật và lưu ảnh đại diện thành công!');
      } else {
        const errData = await res.json().catch(() => ({}));
        showToast(errData.detail || (lang === 'en' ? '⚠️ Saved locally, server sync failed.' : '⚠️ Đã lưu tạm trên máy, đồng bộ máy chủ thất bại.'));
      }
    } catch (err) {
      console.warn('Error syncing avatar to server:', err);
      showToast(lang === 'en' ? '⚠️ Could not sync avatar to server.' : '⚠️ Không thể đồng bộ ảnh đại diện lên máy chủ.');
    }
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

  const quotaUserKey = user?.email || user?.id || 'guest';
  const getTodayScanCount = useCallback(() => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const key = `agri_scan_quota_${quotaUserKey}_${today}`;
      return parseInt(localStorage.getItem(key) || '0', 10);
    } catch {
      return 0;
    }
  }, [quotaUserKey]);

  const [dailyScanCount, setDailyScanCount] = useState(getTodayScanCount);
  const currentQuotaKey = `${quotaUserKey}:${user.role || ''}`;
  const [prevQuotaKey, setPrevQuotaKey] = useState(currentQuotaKey);
  if (currentQuotaKey !== prevQuotaKey) {
    setPrevQuotaKey(currentQuotaKey);
    setDailyScanCount(getTodayScanCount());
  }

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

  const [scanCropHint, setScanCropHint] = useState('rice');

  // ── Diagnosis History States ───────────────────────────────────────────────
  const [diagnosisHistory, setDiagnosisHistory] = useState([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [historyCropFilter, setHistoryCropFilter] = useState('ALL');

  // ── Module 2: Cố Vấn AI (AgriTech AI Advisor) & Lịch Sử Phiên Chat ────────
  const chatListRef = useRef(null);
  const chatbotWorkspaceRef = useRef(null);

  const chatUserKey = (user?.loggedIn && user?.email ? user.email : 'guest').trim().toLowerCase();
  const buildWelcomeChatSessions = useCallback((targetLang) => {
    const defaultId = 'session_' + Date.now();
    return [
      {
        id: defaultId,
        title: targetLang === 'en' ? 'Welcome Session' : '🌾 Chào mừng AgriTech AI',
        updatedAt: Date.now(),
        messages: [
          {
            role: "ai",
            time: "AI",
            provider: "AgriTech AI",
            text: targetLang === 'en'
              ? "🌾 **Hello! I am AgriTech AI Advisor**, your intelligent agronomic consultant.\n\nI can converse naturally about your crops, diagnose leaf symptoms, advise on the 4 Rights pesticide principles, formulate NPK and organic fertilization, or answer any farm management questions.\n\nWhat would you like to explore today?"
              : "🌾 **Kính chào bà con! Tôi là AgriTech AI Advisor** — Cố vấn Nông nghiệp Thông minh của nền tảng AgriTech.\n\nTôi đồng hành cùng bà con trong mọi mùa vụ: tư vấn phòng trừ sâu bệnh, hướng dẫn dùng thuốc BVTV 4 đúng, kỹ thuật bón phân NPK/hữu cơ, cân chỉnh dinh dưỡng và thời tiết nông học.\n\nHôm nay ruộng vườn của bà con đang gặp vấn đề gì cần tư vấn?"
          }
        ]
      }
    ];
  }, []);

  // Quản lý danh sách các phiên hội thoại tách riêng theo từng tài khoản User
  const [chatSessions, setChatSessions] = useState(() => {
    const initKey = `agritech_chat_sessions_${chatUserKey}`;
    try {
      const saved = localStorage.getItem(initKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { }
    return buildWelcomeChatSessions(localStorage.getItem('agritech_lang') || 'vi');
  });

  const [activeSessionId, setActiveSessionId] = useState(() => {
    try {
      const saved = localStorage.getItem(`agritech_active_chat_session_${chatUserKey}`);
      if (saved) return saved;
    } catch { }
    return 'session_default';
  });
  const chatAbortControllerRef = useRef(null);
  const prevChatUserKeyRef = useRef(chatUserKey);
  const [chatInput, setChatInput] = useState('');
  const [currentChatContext, setCurrentChatContext] = useState(null);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState(null);
  const typingTimerRef = useRef(null);
  const streamingSessionRef = useRef(null);
  const streamingFullTextRef = useRef(null);
  const streamingTimeStrRef = useRef(null);
  const streamingProviderRef = useRef(null);

  // Phiên chat hiện tại đang được chọn (tự động fallback sang phiên đầu tiên nếu lệch ID)
  const activeSession = useMemo(() => {
    return chatSessions.find(s => s.id === activeSessionId) || chatSessions[0] || null;
  }, [chatSessions, activeSessionId]);
  const resolvedActiveSessionId = activeSession?.id || activeSessionId;

  // Chuyển danh sách lịch sử chat khi đổi tài khoản đăng nhập (cô lập từng User)
  useEffect(() => {
    if (prevChatUserKeyRef.current === chatUserKey) return;
    prevChatUserKeyRef.current = chatUserKey;
    const storageKey = `agritech_chat_sessions_${chatUserKey}`;
    const activeKey = `agritech_active_chat_session_${chatUserKey}`;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setChatSessions(parsed);
          setActiveSessionId(localStorage.getItem(activeKey) || parsed[0].id);
          return;
        }
      }
    } catch { }
    const fresh = buildWelcomeChatSessions(lang);
    setChatSessions(fresh);
    setActiveSessionId(fresh[0].id);
  }, [chatUserKey, lang, buildWelcomeChatSessions]);

  // Tự động lưu chat sessions và activeSessionId theo từng User vào localStorage
  useEffect(() => {
    try {
      localStorage.setItem(`agritech_chat_sessions_${chatUserKey}`, JSON.stringify(chatSessions));
    } catch { }
  }, [chatSessions, chatUserKey]);

  // Đồng bộ tải lịch sử phiên chat từ bảng chat_sessions trên Supabase khi đăng nhập
  useEffect(() => {
    if (!user?.loggedIn) return undefined;
    const token = localStorage.getItem('agritech_access_token') || '';
    if (!token) return undefined;
    let cancelled = false;
    fetch(`${API_BASE_URL}/api/ai/chat/sessions`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.sessions) || data.sessions.length === 0) return;
        const mapped = data.sessions.map((s) => ({
          id: String(s.id),
          title: s.title || 'Cuộc trò chuyện',
          updatedAt: s.updated_at ? new Date(s.updated_at).getTime() : Date.now(),
          messages: Array.isArray(s.messages) ? s.messages : [],
        })).filter((s) => s.messages.length > 0);
        if (mapped.length > 0) {
          setChatSessions(mapped);
          setActiveSessionId(mapped[0].id);
        }
      })
      .catch(() => { });
    return () => { cancelled = true; };
  }, [user?.loggedIn, chatUserKey]);

  // Tự động đồng bộ phiên chat đang mở lên Supabase (debounce 1.2s, chỉ lưu khi có hội thoại thật)
  useEffect(() => {
    if (!user?.loggedIn || !activeSession || !Array.isArray(activeSession.messages) || activeSession.messages.length <= 1) {
      return undefined;
    }
    const token = localStorage.getItem('agritech_access_token') || '';
    if (!token) return undefined;
    const t = setTimeout(() => {
      fetch(`${API_BASE_URL}/api/ai/chat/sessions/${encodeURIComponent(activeSession.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: activeSession.title || 'Cuộc trò chuyện mới',
          messages: activeSession.messages,
          context_snapshot: scanResult ? { disease: scanResult.disease_name || '', confidence: scanResult.confidence || 0 } : {},
          diagnosis_id: scanResult?.record_id || null,
        }),
      }).catch(() => { });
    }, 1200);
    return () => clearTimeout(t);
  }, [user?.loggedIn, activeSession, scanResult]);

  useEffect(() => {
    try {
      localStorage.setItem(`agritech_active_chat_session_${chatUserKey}`, resolvedActiveSessionId);
    } catch { }
  }, [resolvedActiveSessionId, chatUserKey]);

  const chatMessages = useMemo(() => {
    return activeSession?.messages || [];
  }, [activeSession]);

  // Hàm cập nhật tin nhắn cho phiên chat đang kích hoạt (Tự động đặt tên theo câu hỏi đầu tiên)
  const setChatMessages = useCallback((updater) => {
    setChatSessions((prevSessions) => {
      let targetId = resolvedActiveSessionId;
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
  }, [resolvedActiveSessionId]);

  // Bắt đầu phiên chat mới
  const handleCreateNewChatSession = () => {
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
  };

  // Xóa phiên chat khỏi danh sách
  const handleDeleteChatSession = (e, sessionId) => {
    e.stopPropagation();
    let nextActiveId = null;
    setChatSessions((prev) => {
      const remaining = prev.filter(s => s.id !== sessionId);
      if (remaining.length === 0) {
        const freshId = 'session_' + Date.now();
        nextActiveId = freshId;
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
        return [freshSession];
      }
      if (sessionId === resolvedActiveSessionId) {
        nextActiveId = remaining[0].id;
      }
      return remaining;
    });
    if (nextActiveId) {
      setActiveSessionId(nextActiveId);
    }
    if (user?.loggedIn) {
      const token = localStorage.getItem('agritech_access_token') || '';
      if (token) {
        fetch(`${API_BASE_URL}/api/ai/chat/sessions/${encodeURIComponent(sessionId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => { });
      }
    }
  };

  // Đổi tên phiên chat
  const handleRenameChatSession = (sessionId, newTitle) => {
    const clean = (newTitle || '').trim();
    if (!clean) return;
    setChatSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, title: clean, updatedAt: Date.now() } : s))
    );
  };

  // Dừng câu trả lời AI đang chạy (Abort fetch hoặc dừng typewriter)
  const handleStopChat = () => {
    if (chatAbortControllerRef.current) {
      try { chatAbortControllerRef.current.abort(); } catch { }
      chatAbortControllerRef.current = null;
    }
    if (typingTimerRef.current) {
      clearInterval(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (streamingMessage && streamingMessage.text && streamingSessionRef.current) {
      const targetId = streamingSessionRef.current;
      const partialText = streamingMessage.text;
      const timeStr = streamingMessage.time || 'AI';
      const provider = streamingMessage.provider || 'AgriTech AI Advisor';
      setChatSessions((prev) => prev.map((s) => (
        s.id === targetId
          ? { ...s, updatedAt: Date.now(), messages: [...(s.messages || []), { role: 'ai', time: timeStr, text: partialText, provider }] }
          : s
      )));
    }
    streamingSessionRef.current = null;
    streamingFullTextRef.current = null;
    streamingTimeStrRef.current = null;
    streamingProviderRef.current = null;
    setStreamingMessage(null);
    setIsChatLoading(false);
  };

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
        name: "Beam 75 WP",
        ingredient: "Tricyclazole (min 95%)",
        type: "THUỐC TRỪ NẤM",
        crops: "Lúa (Rice)",
        isolation: "14 ngày (14 days)",
        target: "Đặc trị đạo ôn lá, đạo ôn cổ bông hại lúa",
        desc: "Thuốc trừ nấm nội hấp đặc hiệu theo danh mục Cục BVTV, phòng trừ triệt để bệnh đạo ôn."
      },
      {
        id: 2,
        name: "Vectra 200 EC",
        ingredient: "Bromuconazole (min 96%)",
        type: "THUỐC TRỪ NẤM",
        crops: "Lúa (Rice)",
        isolation: "14 ngày (14 days)",
        target: "Đốm nâu, đạo ôn, khô vằn hại lúa",
        desc: "Thuốc đăng ký chính thức trong danh mục đặc trị đốm nâu và đạo ôn hại lúa."
      },
      {
        id: 3,
        name: "Starner 20 WP",
        ingredient: "Oxolinic acid (min 93%)",
        type: "THUỐC TRỪ VI KHUẨN",
        crops: "Lúa (Rice)",
        isolation: "7 ngày (7 days)",
        target: "Đặc trị bạc lá, cháy bìa lá vi khuẩn hại lúa",
        desc: "Thuốc đặc trị vi khuẩn Xanthomonas oryzae gây bạc lá lúa theo danh mục Cục BVTV."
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

  const getAuthHeaders = (includeJson = false) => {
    const token = localStorage.getItem('agritech_access_token') || '';
    return {
      ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  // ── Fetch Admin Users from Backend / Supabase ─────────────────────────────
  const fetchAdminUsers = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/users`, {
        headers: getAuthHeaders(false)
      });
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
              bio: 'Quản trị viên tối cao hệ thống AgriTech OS. Giám sát dữ liệu nông nghiệp thông minh và điều phối mô hình chẩn đoán AI bệnh lá lúa.',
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
              if (!currentInMapped.is_master_admin && currentInMapped.status === 'Đã khóa') {
                setTimeout(() => handleLogoutRef.current('locked'), 0);
                return prev;
              }
              const updated = {
                ...prev,
                name: currentInMapped.displayName || currentInMapped.name || prev.name,
                displayName: currentInMapped.displayName || prev.displayName,
                pronouns: currentInMapped.pronouns || prev.pronouns,
                bio: currentInMapped.bio || prev.bio,
                role: currentInMapped.role || prev.role,
                status: currentInMapped.status || prev.status,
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
      const res = await fetch(`${API_BASE_URL}/api/admin/audit-logs`, {
        headers: getAuthHeaders(false)
      });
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
        headers: getAuthHeaders(true),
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
      const res = await fetch(`${API_BASE_URL}/api/ai/reload-model`, {
        method: 'POST',
        headers: getAuthHeaders(false)
      });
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
    const fetchHealthWithRetry = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/health`, { method: 'GET' });
        if (res.ok) return res;
      } catch { }
      await new Promise((r) => setTimeout(r, 1200));
      return fetch(`${API_BASE_URL}/api/health`, { method: 'GET' });
    };

    const checkApi = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await fetchHealthWithRetry();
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
          try {
            const savedRaw = localStorage.getItem('agritech_current_user');
            const savedParsed = savedRaw ? JSON.parse(savedRaw) : null;
            if (savedParsed && savedParsed.loggedIn) {
              const isMasterEmail = (savedParsed.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL;
              const token = localStorage.getItem('agritech_access_token') || '';
              if (token) {
                const meRes = await fetch(`${API_BASE_URL}/api/auth/me`, {
                  headers: { Authorization: `Bearer ${token}` }
                });
                if (!isMasterEmail && meRes.status === 403) {
                  handleLogoutRef.current('locked');
                } else if (!isMasterEmail && meRes.status === 401) {
                  handleLogoutRef.current('expired');
                } else if (meRes.ok) {
                  const meData = await meRes.json();
                  const meUser = meData?.user;
                  if (meUser) {
                    const normRole = isMasterEmail
                      ? 'Admin'
                      : ((meUser.role || '').toLowerCase() === 'expert' ? 'Expert' : 'User');
                    const syncedAvatar = meUser.avatar || meUser.avatar_url || '';
                    setUser(prev => {
                      if (!prev.loggedIn) return prev;
                      const finalAvatar = syncedAvatar || prev.avatar;
                      const synced = {
                        ...prev,
                        id: meUser.id || prev.id,
                        name: meUser.display_name || meUser.full_name || prev.name,
                        displayName: meUser.display_name || meUser.full_name || prev.displayName,
                        pronouns: meUser.pronouns || prev.pronouns,
                        bio: meUser.bio || prev.bio,
                        avatar: finalAvatar,
                        role: normRole,
                        status: 'Hoạt động'
                      };
                      try {
                        localStorage.setItem('agritech_current_user', JSON.stringify(synced));
                        const eKey = (synced.email || '').trim().toLowerCase();
                        if (finalAvatar && eKey) {
                          localStorage.setItem(`agritech_avatar_${eKey}`, finalAvatar);
                          if (isMasterEmail) localStorage.setItem('agritech_avatar_master', finalAvatar);
                        }
                      } catch { }
                      return synced;
                    });
                  }
                }
              }
            }
          } catch { }
        } else {
          setApiOnline(false);
        }
      } catch {
        setApiOnline(false);
      }
    };
    checkApi();
    const timer = setInterval(checkApi, 60000);
    return () => clearInterval(timer);
  }, []);

  // ── Shop Real-Time WebSocket (/ws/shop) ───────────────────────────────────
  const wsUserRef = useRef(user);
  const wsLangRef = useRef(lang);
  useEffect(() => {
    wsUserRef.current = user;
    wsLangRef.current = lang;
  }, [user, lang]);

  useEffect(() => {
    let ws = null;
    let reconnectTimer = null;
    let pingTimer = null;
    let stopped = false;

    const getWsUrl = () => {
      const token = localStorage.getItem('agritech_access_token') || '';
      const q = token ? `?token=${encodeURIComponent(token)}` : '';
      if (API_BASE_URL) {
        return API_BASE_URL.replace(/^http/i, 'ws') + '/ws/shop' + q;
      }
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${proto}//${window.location.host}/ws/shop${q}`;
    };

    const STATUS_VI = {
      pending: 'Chờ xác nhận',
      processing: 'Đang chuẩn bị',
      shipping: 'Đang giao hàng',
      completed: 'Hoàn thành',
      cancelled: 'Đã hủy',
    };

    const connect = () => {
      if (stopped) return;
      try {
        ws = new WebSocket(getWsUrl());
      } catch {
        reconnectTimer = setTimeout(connect, 5000);
        return;
      }

      ws.onopen = () => {
        pingTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send('ping');
          }
        }, 25000);
      };

      ws.onmessage = (ev) => {
        if (!ev.data || ev.data === 'pong') return;
        try {
          const msg = JSON.parse(ev.data);
          if (!msg || !msg.event || msg.event === 'connected') return;
          window.dispatchEvent(new CustomEvent('agritech:shop-ws', { detail: msg }));

          const curUser = wsUserRef.current;
          const isEn = wsLangRef.current === 'en';
          if (!curUser?.loggedIn) return;
          const d = msg.data || {};

          if (msg.event === 'NEW_ORDER_CREATED') {
            showToast(
              isEn
                ? `📦 New order ${d.order_code || ''} from ${d.customer_name || 'Customer'}!`
                : `📦 Đơn hàng mới ${d.order_code || ''} từ ${d.customer_name || 'Khách hàng'}!`
            );
          } else if (msg.event === 'LOW_STOCK_ALERT') {
            showToast(
              isEn
                ? `⚠️ Low stock alert: "${d.name || ''}" only has ${d.stock ?? 0} left!`
                : `⚠️ Cảnh báo sắp hết hàng: "${d.name || ''}" chỉ còn ${d.stock ?? 0} sản phẩm!`
            );
          } else if (msg.event === 'ORDER_STATUS_UPDATED') {
            const stLabel = isEn ? (d.status || '') : (STATUS_VI[d.status] || d.status || '');
            showToast(
              isEn
                ? `🚚 Order ${d.order_code || ''} updated: ${stLabel}`
                : `🚚 Đơn hàng ${d.order_code || ''} vừa cập nhật: ${stLabel}`
            );
          }
        } catch { }
      };

      ws.onclose = () => {
        if (pingTimer) clearInterval(pingTimer);
        if (!stopped) reconnectTimer = setTimeout(connect, 5000);
      };

      ws.onerror = () => {
        try { ws.close(); } catch { }
      };
    };

    connect();
    return () => {
      stopped = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (ws) {
        try { ws.close(); } catch { }
      }
    };
    // Kết nối lại khi đăng nhập/đăng xuất để Server phân đúng kênh (guest / user / admin_store)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.loggedIn, user.email]);

  useEffect(() => {
    if (currentPage === 'admin') {
      const timer = setTimeout(() => {
        fetchAdminUsers();
        fetchAuditLogs();
      }, 0);
      return () => clearTimeout(timer);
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
      const timer = setTimeout(() => {
        fetchBackendPesticides();
        fetchBackendMapZones(mapRegion);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [currentPage, mapRegion]);

  // ── Diagnosis History Handlers & Sync ──────────────────────────────────────
  const fetchDiagnosisHistory = async (targetUser = user) => {
    if (!targetUser || !targetUser.loggedIn) {
      setDiagnosisHistory([]);
      return;
    }
    setIsHistoryLoading(true);
    try {
      const isMaster = (targetUser.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL;
      const uid = targetUser.id || '';
      const url = (!isMaster && uid)
        ? `${API_BASE_URL}/api/diagnoses?limit=20&user_id=${encodeURIComponent(uid)}`
        : `${API_BASE_URL}/api/diagnoses?limit=20`;
      const res = await fetch(url);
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
    const timer = setTimeout(() => {
      fetchDiagnosisHistory(user);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.loggedIn, user.id, user.email]);

  useEffect(() => {
    if (currentPage === 'scanner' || currentPage === 'user') {
      const timer = setTimeout(() => {
        fetchDiagnosisHistory(user);
      }, 0);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    const normalizedTreatment = Array.isArray(item.treatment)
      ? item.treatment
      : (typeof item.treatment === 'string' && item.treatment.trim()
          ? item.treatment.split('\n').map(s => s.trim()).filter(Boolean)
          : []);
    const restored = {
      ...item,
      crop_name: item.crop_name || (item.class_name ? item.class_name.split(/_{2,3}/)[0] : 'Lúa'),
      disease_name: item.disease_name || 'Bệnh lá lúa',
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
      treatment: normalizedTreatment,
      disease_info: {
        disease_name: item.disease_name || 'Bệnh lá lúa',
        severity: item.severity || 'Trung bình',
        pathogen: item.pathogen || 'Nấm / Vi khuẩn mô lá',
        spread_speed: item.spread_speed || 'Trung bình',
        treatment: normalizedTreatment,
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
    const cropTitle = item?.crop_name || (item?.class_name ? item.class_name.split(/_{2,3}/)[0] : '');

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
          const token = localStorage.getItem('agritech_access_token') || '';
          const res = await fetch(`${API_BASE_URL}/api/diagnoses/${itemId}`, {
            method: 'DELETE',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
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
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/pesticides/seed`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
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
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/map/zones/seed`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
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

      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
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
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/pesticides`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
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
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/map/zones`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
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
          const token = localStorage.getItem('agritech_access_token') || '';
          const res = await fetch(`${API_BASE_URL}/api/map/zones/${zoneId}`, {
            method: 'DELETE',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });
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
    const cropName = diagItem.crop_name || (diagItem.class_name ? diagItem.class_name.split(/_{2,3}/)[0] : selectedCrop) || 'Lúa';
    const diseaseName = diagItem.disease_info?.disease_name || diagItem.disease_name || 'Bệnh lá lúa';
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
    const rawTreatmentList = diagItem.disease_info?.treatment ?? diagItem.treatment;
    const treatmentList = Array.isArray(rawTreatmentList)
      ? rawTreatmentList
      : (typeof rawTreatmentList === 'string' && rawTreatmentList.trim()
          ? rawTreatmentList.split('\n').map(s => s.trim()).filter(Boolean)
          : []);
    let suggestedDrug = diagItem.recommended_pesticide || 'Amistar Top 325 SC';
    if (treatmentList.length > 0) {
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
        crop: mapReportModal.crop || 'Lúa',
        disease: mapReportModal.disease || 'Bệnh lá lúa',
        severity: mapReportModal.severity || 'Cao',
        affected_area_ha: parseFloat(mapReportModal.affected_area_ha) || 5.0,
        recommended_pesticide: mapReportModal.recommended_pesticide || 'Amistar Top 325 SC',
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
        headers: getAuthHeaders(true),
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
        headers: getAuthHeaders(true),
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
            method: 'DELETE',
            headers: getAuthHeaders(false)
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
      const token = localStorage.getItem('agritech_access_token') || '';
      await fetch(`${API_BASE_URL}/api/profile/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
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

  // ── Handle Change Password for Logged-in User ──────────────────────────────
  const handleChangeUserPassword = async ({ currentPassword, newPassword, confirmPassword }) => {
    const cur = (currentPassword || '').trim();
    const next = (newPassword || '').trim();
    const conf = (confirmPassword || '').trim();

    if (!cur) {
      return { ok: false, message: lang === 'en' ? 'Please enter your current password.' : 'Vui lòng nhập mật khẩu hiện tại.' };
    }
    if (next.length < 6) {
      return { ok: false, message: lang === 'en' ? 'New password must be at least 6 characters.' : 'Mật khẩu mới phải có tối thiểu 6 ký tự.' };
    }
    if (next !== conf) {
      return { ok: false, message: lang === 'en' ? 'Confirm password does not match.' : 'Mật khẩu xác nhận không khớp.' };
    }
    try {
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          email: user.email,
          current_password: cur,
          new_password: next
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errMsg = data.detail || data.message || (lang === 'en' ? 'Failed to change password.' : 'Đổi mật khẩu thất bại.');
        showToast(errMsg);
        return { ok: false, message: errMsg };
      }
      const okMsg = lang === 'en' ? '✅ Password updated successfully!' : '✅ Đổi mật khẩu thành công!';
      showToast(okMsg);
      return { ok: true, message: okMsg };
    } catch {
      const netMsg = lang === 'en' ? 'Cannot connect to server.' : 'Không thể kết nối máy chủ.';
      showToast(netMsg);
      return { ok: false, message: netMsg };
    }
  };

  // ── Handle Auth Register / Login ───────────────────────────────────────────
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError(null);
    const isRegister = authTab === 'register';
    const endpoint = isRegister ? `${API_BASE_URL}/api/auth/register` : `${API_BASE_URL}/api/auth/login`;
    const cleanEmail = (authForm.email || '').trim().toLowerCase();
    const cleanPass = (authForm.pass || '').trim();
    const cleanConfirmPass = (authForm.confirmPass || '').trim();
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
    if (isRegister && cleanPass.length < 6) {
      setAuthError(lang === 'en' ? "Registration password must have at least 6 characters." : "Mật khẩu đăng ký phải có tối thiểu 6 ký tự.");
      return;
    }
    if (isRegister && cleanPass !== cleanConfirmPass) {
      setAuthError(lang === 'en' ? "Passwords do not match. Please re-enter!" : "Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại!");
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
      const normalizedRole = finalIsMaster
        ? 'Admin'
        : ((resUser.role || data.role || '').toLowerCase() === 'expert' ? 'Expert' : 'User');

      const finalUser = {
        id: resUser.id || (finalIsMaster ? 'usr-master' : String(Date.now())),
        name: finalName,
        displayName: finalName,
        pronouns: existingPronouns || (finalIsMaster ? 'He' : ''),
        bio: existingBio || (finalIsMaster ? DEFAULT_MASTER_BIO_VI : DEFAULT_FARMER_BIO_VI),
        avatar: existingAvatar,
        email: resUser.email || cleanEmail,
        role: normalizedRole,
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

      // 1. Cập nhật thông tin đăng nhập người dùng hiện tại & lưu JWT token
      setUser(finalUser);
      try {
        localStorage.setItem('agritech_current_user', JSON.stringify(finalUser));
        localStorage.setItem('agritech_remembered_email', finalUser.email);
        localStorage.setItem('agritech_last_activity', Date.now().toString());
        const jwtToken = data.access_token || data.token || '';
        if (jwtToken) {
          localStorage.setItem('agritech_access_token', jwtToken);
        }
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

      // 3. Nếu là Admin, đồng bộ danh sách user hệ thống
      if (finalIsMaster) {
        setUsersList(prev => {
          const exists = prev.some(u => (u.email || '').trim().toLowerCase() === finalUser.email);
          const updated = exists
            ? prev.map(u => (u.email || '').trim().toLowerCase() === finalUser.email ? { ...u, ...finalUser } : u)
            : [finalUser, ...prev];
          try { localStorage.setItem('agritech_users', JSON.stringify(updated)); } catch { }
          return updated;
        });
        setTimeout(fetchAdminUsers, 1600);
      }

      setAuthModalOpen(false);
      setAuthForm({ name: '', email: '', pass: '', confirmPass: '' });
      setAuthError(null);
      showToast(isRegister
        ? (lang === 'en' ? `Registration successful! Welcome ${finalUser.name}.` : `Đăng ký thành công! Tài khoản ${finalUser.email} đã được kích hoạt.`)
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
  const handleLogout = (reason = false) => {
    try {
      localStorage.removeItem('agritech_current_user');
      localStorage.removeItem('agritech_last_activity');
      localStorage.removeItem('agritech_access_token');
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
    setScanResult(null);
    setSelectedFile(null);
    setPreviewUrl(null);
    setClinicalModalOpen(false);
    setDiagnosisHistory([]);
    setInspectingUser(null);
    setAuthForm({ name: '', email: '', pass: '', confirmPass: '' });
    setAuthError(null);
    setAuthModalOpen(false);
    if (reason === 'locked') {
      showToast(lang === 'en'
        ? "Your account has been locked by an Administrator."
        : "Tài khoản của bạn đã bị Quản trị viên tạm khóa. Vui lòng liên hệ hỗ trợ!");
    } else if (reason === 'expired') {
      showToast(lang === 'en'
        ? "Your session has expired. Please sign in again!"
        : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!");
    } else if (reason === true) {
      showToast(lang === 'en'
        ? "Session expired due to inactivity. Please sign in again!"
        : "Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại!");
    } else {
      showToast(lang === 'en' ? "Signed out of the system!" : "Đã đăng xuất khỏi hệ thống!");
    }
    navigate('overview');
  };

  const handleLogoutRef = useRef(handleLogout);
  useEffect(() => {
    handleLogoutRef.current = handleLogout;
  });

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
            handleLogoutRef.current(true);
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
      const quickRes = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: MASTER_ADMIN_EMAIL, password: '123456', name: 'KyleZera', role: 'admin', is_quick_admin: true })
      });
      if (quickRes.ok) {
        const quickData = await quickRes.json().catch(() => ({}));
        const jwtToken = quickData.access_token || quickData.token || '';
        if (jwtToken) {
          localStorage.setItem('agritech_access_token', jwtToken);
        }
        const srvUser = quickData.user || {};
        if (srvUser.id) adminUser.id = srvUser.id;
        if (srvUser.display_name || srvUser.full_name) {
          adminUser.name = srvUser.display_name || srvUser.full_name;
          adminUser.displayName = adminUser.name;
        }
        if (srvUser.pronouns) adminUser.pronouns = srvUser.pronouns;
        if (srvUser.bio) adminUser.bio = srvUser.bio;
        if (srvUser.avatar || srvUser.avatar_url) {
          adminUser.avatar = srvUser.avatar || srvUser.avatar_url;
          try {
            localStorage.setItem(`agritech_avatar_${MASTER_ADMIN_EMAIL}`, adminUser.avatar);
            localStorage.setItem('agritech_avatar_master', adminUser.avatar);
          } catch { }
        }
      }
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

  // ── File Upload & Leaf Image Analysis ──────────────────────────────────────
  const handleFileChange = (file) => {
    if (!file) return;
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setScanResult(null);
    showToast(lang === 'en' ? `Image loaded: ${file.name}` : `Đã tải ảnh: ${file.name}`);
  };

  const triggerAnalyze = async () => {
    // Kiểm tra Quota chẩn đoán với tài khoản Nông dân (User)
    if (!isUserExpertOrAdmin && dailyScanCount >= USER_DAILY_SCAN_LIMIT) {
      showToast(lang === 'en'
        ? "⚠️ You have reached your limit of 10 free scans today! Upgrade to Expert for unlimited scans."
        : "⚠️ Bạn đã dùng hết 10 lượt chẩn đoán miễn phí hôm nay! Hãy nâng cấp tài khoản Expert để quét không giới hạn.");
      return;
    }

    if (!selectedFile) {
      showToast(lang === 'en' ? "Please select or upload a crop leaf image before analyzing!" : "Vui lòng chọn hoặc tải lên tệp ảnh lá cây từ thiết bị trước khi phân tích!");
      return;
    }
    setIsAnalyzing(true);
    setScanResult(null);
    setActiveTask({
      task_id: "init",
      progress: 10,
      step: "queued",
      message: lang === 'en' ? "Queuing leaf image diagnostic task..." : "Đang đưa ảnh lá vào hàng đợi xử lý ngầm..."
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
                showToast(lang === 'en' ? "AI analysis completed successfully!" : "Phân tích AI hoàn tất thành công!");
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
        showToast(lang === 'en' ? "AI analysis completed successfully!" : "Phân tích AI hoàn tất thành công!");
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
    const controller = new AbortController();
    chatAbortControllerRef.current = controller;

    try {
      const [res] = await Promise.all([
        fetch(`${API_BASE_URL}/api/ai/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            message: userText,
            context: customContext || currentChatContext || (lang === 'en' ? "Rice Cultivation & Pathology in Vietnam" : "Canh tác và Bảo vệ Thực vật Cây Lúa Việt Nam"),
            mode: "summary",
            lang: lang || 'vi',
            history: historyPayload
          })
        }),
        minTypingDelay
      ]);
      chatAbortControllerRef.current = null;

      if (res.ok) {
        const data = await res.json();
        const replyText = data.reply || (lang === 'en' ? "No reply from AI." : "Không nhận được phản hồi từ AI.");
        setIsChatLoading(false);
        streamAiMessage(replyText, timeStr, data.provider || "AgriTech AI Advisor", activeSessionId);
        return;
      }
    } catch (err) {
      chatAbortControllerRef.current = null;
      if (err && err.name === 'AbortError') {
        setIsChatLoading(false);
        return;
      }
      console.warn("API AI Chat failed, falling back to local KB:", err);
      await minTypingDelay;
    }

    // Intelligent agriculture reply fallback (offline)
    let reply = "";
    const lower = userText.toLowerCase();
    if (lang === 'en') {
      reply = "Based on rice pathology and agronomic protocols:\n";
      if (lower.includes("bacterial") || lower.includes("blight") || lower.includes("bạc lá") || lower.includes("cháy bìa")) {
        reply += "1. Rice Bacterial Leaf Blight (Xanthomonas oryzae) protocol:\n• Immediate care: Stop nitrogen (Urea) fertilization immediately and avoid deep flooding.\n• Chemical control: Spray Bronopol (Totan 200WP), Kasugamycin (Kasumin 2SL), or Oxolinic acid (Starner 20WP) early morning.";
      } else if (lower.includes("rice") || lower.includes("blast") || lower.includes("brown spot") || lower.includes("hispa") || lower.includes("lúa") || lower.includes("đốm nâu") || lower.includes("đạo ôn")) {
        reply += "1. Rice blast or brown spot symptoms: Immediately stop nitrogen (Urea) fertilization and maintain paddy water depth at 3-5cm.\n2. Alternate systemic fungicides such as Tricyclazole (Beam 75WP) or Azoxystrobin (Amistar Top 325SC).\n3. Supplement Potassium and Silicon-rich foliar fertilizers to reinforce leaf epidermal cell walls.";
      } else if (lower.includes("pesticide") || lower.includes("spray") || lower.includes("dosage") || lower.includes("rights") || lower.includes("thuốc")) {
        reply += "The 4 Rights principles for pesticide application:\n• Right product: Match active ingredient to specific fungal, bacterial, or insect pest.\n• Right dosage: Strictly follow manufacturer dilution tables; do not overdose.\n• Right time: Spray at initial symptom onset, during cool early mornings or late afternoons.\n• Right method: Thoroughly mist both upper and lower foliage, adhering to pre-harvest intervals.";
      } else {
        reply += "1. Inspect rice leaf surfaces for diamond-shaped blast lesions, brown spots, or marginal blight streaks.\n2. Upload a rice leaf photo to 'AI Vision Scanner' for automatic 9-class diagnosis and treatment prescriptions.";
      }
    } else {
      reply = "Dựa trên cơ sở dữ liệu bệnh học cây lúa và quy trình canh tác lâm sàng:\n";
      if (lower.includes("bạc lá") || lower.includes("cháy bìa") || lower.includes("bacterial")) {
        reply += "1. Phác đồ đặc trị bệnh Bạc lá lúa (Xanthomonas oryzae):\n• Biện pháp canh tác: Ngưng ngay bón phân đạm (Urê), tránh để ruộng ngập sâu và giữ mực nước ổn định.\n• Biện pháp hóa học: Phun sớm thuốc đặc trị vi khuẩn chứa Bronopol (Totan 200WP), Kasugamycin (Kasumin 2SL) hoặc Oxolinic acid (Starner 20WP) vào sáng sớm khi hết sương.";
      } else if (lower.includes("lúa") || lower.includes("đốm nâu") || lower.includes("đạo ôn") || lower.includes("cổ bông") || lower.includes("sâu gai")) {
        reply += "1. Triệu chứng đốm nâu hoặc đạo ôn lá lúa: Ngưng ngay phân đạm đơn (Urê), giữ mực nước ruộng 3-5cm.\n2. Phun luân phiên thuốc nấm nội hấp như Beam 75WP (Tricyclazole) hoặc Amistar Top 325SC.\n3. Bổ sung Kali và phân bón lá giàu Silic để cứng tế bào biểu bì lá.";
      } else if (lower.includes("thuốc") || lower.includes("phun") || lower.includes("liều")) {
        reply += "Nguyên tắc 4 đúng khi dùng thuốc BVTV:\n• Đúng thuốc: Chọn đúng đối tượng nấm, vi khuẩn hay sâu hại trên lúa.\n• Đúng liều lượng: Đọc kỹ hướng dẫn trên bao bì, không tự ý tăng liều.\n• Đúng lúc: Phun khi vết bệnh chớm xuất hiện, lúc sáng sớm hoặc chiều mát.\n• Đúng cách: Phun ướt đều 2 mặt lá, tuân thủ thời gian cách ly PHI.";
      } else {
        reply += "1. Bạn hãy kiểm tra vết bệnh trên lá lúa xem có hình thoi (đạo ôn), đốm tròn màu nâu (đốm nâu) hay cháy dọc mép lá (bạc lá).\n2. Có thể tải ảnh lá lúa vào chức năng 'Chẩn Đoán AI' để hệ thống nhận diện tự động 9 nhóm bệnh và đề xuất phác đồ xử lý.";
      }
    }

    setIsChatLoading(false);
    streamAiMessage(reply, timeStr, "AgriTech Knowledge Base (Offline)", activeSessionId);
  };

  const handleSendChat = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    handleSendChatMessage();
  };

  // Tạo lại câu trả lời AI gần nhất (Regenerate)
  const handleRegenerateLastReply = () => {
    if (isChatLoading || !!streamingMessage) return;
    const msgs = chatMessages || [];
    let lastUserIdx = -1;
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx === -1) return;
    const lastUserText = msgs[lastUserIdx].text;
    setChatMessages(msgs.slice(0, lastUserIdx));
    setTimeout(() => {
      handleSendChatMessage(lastUserText);
    }, 30);
  };

  // ── Chuyển tiếp ngữ cảnh bệnh án từ Chẩn Đoán sang Cố Vấn AI Chatbot ─────
  const handleAskAdvisorFromDiagnosis = (diagData) => {
    if (!diagData) {
      navigate('chatbot');
      return;
    }

    const crop = diagData.crop_name || diagData.crop || (lang === 'en' ? 'Rice' : 'Lúa');
    const disease = diagData.disease_name_vi || diagData.disease_info?.disease_name || diagData.disease_name || (lang === 'en' ? 'Rice Leaf Disease' : 'Bệnh lá lúa');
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
      promptText = `I just diagnosed ${crop} with "${disease}"${conf ? ` (AI Confidence: ${conf})` : ''} and detected ${boxCount} lesion spot(s)${lesionStr}${stageStr} (Severity: ${severity}${pathogen ? `, Pathogen: ${pathogen}` : ''}). Please advise on specific registered treatment steps according to this disease stage, pesticide rotation, and paddy recovery practices.`;
      contextText = `Clinical diagnosis of ${crop} with ${disease} (${boxCount} lesion spots detected, damage: ${lesionPct || 'N/A'}${stageName ? `, ${stageName}` : ''}).`;
    } else {
      promptText = `Tôi vừa chẩn đoán cây ${crop} bị "${disease}"${conf ? ` (Độ tin cậy AI: ${conf})` : ''} với ${boxCount} vết tổn thương phát hiện${lesionStr}${stageStr} (Mức độ: ${severity}${pathogen ? `, Tác nhân: ${pathogen}` : ''}). Xin chuyên gia nông học hướng dẫn phác đồ điều trị chi tiết theo cấp độ bệnh này, thuốc BVTV chuẩn Cục BVTV cần dùng và các biện pháp chăm sóc đồng ruộng phục hồi.`;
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
      case 'overview':
      case 'home':
        return (
          <OverviewPage
            apiOnline={apiOnline}
            diseases={diseases}
            lang={lang}
            navigate={navigate}
            t={t}
            user={user}
          />
        );
      case 'scanner':
      case 'diagnose':
        return (
          <ScannerPage
            activeModelInfo={activeModelInfo}
            activeTask={activeTask}
            diagnosisHistory={diagnosisHistory}
            diseases={diseases}
            fetchDiagnosisHistory={fetchDiagnosisHistory}
            fileInputRef={fileInputRef}
            formatHistoryTime={formatHistoryTime}
            handleAskAdvisorFromDiagnosis={handleAskAdvisorFromDiagnosis}
            handleDeleteHistoryItem={handleDeleteHistoryItem}
            handleExportHistoryPdf={handleExportHistoryPdf}
            handleFileChange={handleFileChange}
            handleLoadHistoryItem={handleLoadHistoryItem}
            handleOpenDosingCalculator={handleOpenDosingCalculator}
            handleOpenMapReportModal={handleOpenMapReportModal}
            handleReloadModel={handleReloadModel}
            historyCropFilter={historyCropFilter}
            historySearch={historySearch}
            isAnalyzing={isAnalyzing}
            isDragging={isDragging}
            isHistoryLoading={isHistoryLoading}
            lang={lang}
            navigate={navigate}
            previewUrl={previewUrl}
            scanCropHint={scanCropHint}
            setScanCropHint={setScanCropHint}
            scanResult={scanResult}
            setActiveDiseaseKey={setActiveDiseaseKey}
            setClinicalModalOpen={setClinicalModalOpen}
            setHistoryCropFilter={setHistoryCropFilter}
            setHistorySearch={setHistorySearch}
            setIsDragging={setIsDragging}
            setPreviewUrl={setPreviewUrl}
            setScanResult={setScanResult}
            setSelectedFile={setSelectedFile}
            triggerAnalyze={triggerAnalyze}
          />
        );
      case 'chatbot':
        return (
          <ChatbotPage
            activeSessionId={resolvedActiveSessionId}
            chatInput={chatInput}
            chatListRef={chatListRef}
            chatMessages={chatMessages}
            chatSessions={chatSessions}
            chatbotWorkspaceRef={chatbotWorkspaceRef}
            handleAskAdvisorFromDiagnosis={handleAskAdvisorFromDiagnosis}
            handleCreateNewChatSession={handleCreateNewChatSession}
            handleDeleteChatSession={handleDeleteChatSession}
            handleRegenerateLastReply={handleRegenerateLastReply}
            handleRenameChatSession={handleRenameChatSession}
            handleSendChat={handleSendChat}
            handleSendChatMessage={handleSendChatMessage}
            handleStopChat={handleStopChat}
            isChatLoading={isChatLoading}
            lang={lang}
            scanResult={scanResult}
            setActiveSessionId={setActiveSessionId}
            setChatInput={setChatInput}
            showToast={showToast}
            streamingMessage={streamingMessage}
          />
        );
      case 'recommend':
        return (
          <RecommendPage
            activeDiseaseKey={activeDiseaseKey}
            diseases={diseases}
            handleAskAdvisorFromDiagnosis={handleAskAdvisorFromDiagnosis}
            lang={lang}
            navigate={navigate}
            pesticides={pesticides}
            scanResult={scanResult}
            setActiveDiseaseKey={setActiveDiseaseKey}
            setPesticideFilterContext={setPesticideFilterContext}
            setPesticideSearch={setPesticideSearch}
            setPesticideSubTab={setPesticideSubTab}
            setPesticideTypeFilter={setPesticideTypeFilter}
            showToast={showToast}
          />
        );
      case 'pesticide':
        return (
          <PesticidePage
            apiSeedLoading={apiSeedLoading}
            fetchBackendMapZones={fetchBackendMapZones}
            focusedMapZone={focusedMapZone}
            handleApiSeedMapZones={handleApiSeedMapZones}
            handleApiSeedPesticides={handleApiSeedPesticides}
            handleAskAIFromWeather={handleAskAIFromWeather}
            handleCreateMapZone={handleCreateMapZone}
            handleCreatePesticide={handleCreatePesticide}
            handleDeleteMapZone={handleDeleteMapZone}
            handleOpenDosingCalculator={handleOpenDosingCalculator}
            lang={lang}
            mapRegion={mapRegion}
            mapSeverityFilter={mapSeverityFilter}
            mapZones={mapZones}
            navigate={navigate}
            newMapZoneForm={newMapZoneForm}
            newPestForm={newPestForm}
            pesticideFilterContext={pesticideFilterContext}
            pesticideSearch={pesticideSearch}
            pesticideSubTab={pesticideSubTab}
            pesticideTypeFilter={pesticideTypeFilter}
            pesticides={pesticides}
            setMapRegion={setMapRegion}
            setMapSeverityFilter={setMapSeverityFilter}
            setNewMapZoneForm={setNewMapZoneForm}
            setNewPestForm={setNewPestForm}
            setPesticideFilterContext={setPesticideFilterContext}
            setPesticideSearch={setPesticideSearch}
            setPesticideSubTab={setPesticideSubTab}
            setPesticideTypeFilter={setPesticideTypeFilter}
            setSelectedPesticideDetail={setSelectedPesticideDetail}
            showToast={showToast}
          />
        );
      case 'store':
        return (
          <StorePage
            lang={lang}
            user={user}
            scanResult={scanResult}
            showToast={showToast}
          />
        );
      case 'community':
        return (
          <CommunityPage
            lang={lang}
            user={user}
            showToast={showToast}
          />
        );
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
      case 'about':
        return <AboutPage lang={lang} navigate={navigate} />;
      case 'technology':
        return <TechnologyPage lang={lang} />;
      case 'contact':
        return <ContactPage lang={lang} user={user} showToast={showToast} />;
      case 'profile':
        return (
          <ProfilePage
            handleAvatarClick={handleAvatarClick}
            handleAvatarDragLeave={handleAvatarDragLeave}
            handleAvatarDragOver={handleAvatarDragOver}
            handleAvatarDrop={handleAvatarDrop}
            handleChangeUserPassword={handleChangeUserPassword}
            handleLogout={handleLogout}
            handleOpenEditProfile={handleOpenEditProfile}
            isAvatarDragging={isAvatarDragging}
            lang={lang}
            navigate={navigate}
            setAuthModalOpen={setAuthModalOpen}
            setAuthTab={setAuthTab}
            t={t}
            user={user}
          />
        );
      case 'user':
        return (
          <UserPortalPage
            chatMessages={chatMessages}
            dailyScanCount={dailyScanCount}
            diagnosisHistory={diagnosisHistory}
            handleAvatarClick={handleAvatarClick}
            handleLogout={handleLogout}
            handleUpdateUserRole={handleUpdateUserRole}
            handleUpdateUserStatus={handleUpdateUserStatus}
            inspectingUser={inspectingUser}
            lang={lang}
            navigate={navigate}
            scanResult={scanResult}
            setAuthModalOpen={setAuthModalOpen}
            setAuthTab={setAuthTab}
            setInspectingUser={setInspectingUser}
            t={t}
            user={user}
            usersList={usersList}
          />
        );
      case 'admin':
        return (
          <AdminPage
            activeModelInfo={activeModelInfo}
            adminConfirmPass={adminConfirmPass}
            adminNewPass={adminNewPass}
            adminPassLoading={adminPassLoading}
            adminTab={adminTab}
            apiBulkJson={apiBulkJson}
            apiBulkTarget={apiBulkTarget}
            apiImportTab={apiImportTab}
            apiSeedLoading={apiSeedLoading}
            auditLogs={auditLogs}
            diseases={diseases}
            fetchAdminUsers={fetchAdminUsers}
            fetchAuditLogs={fetchAuditLogs}
            handleApiSeedMapZones={handleApiSeedMapZones}
            handleApiSeedPesticides={handleApiSeedPesticides}
            handleAvatarClick={handleAvatarClick}
            handleBulkImportApi={handleBulkImportApi}
            handleChangeAdminPassword={handleChangeAdminPassword}
            handleDeleteUser={handleDeleteUser}
            handleUpdateUserRole={handleUpdateUserRole}
            handleUpdateUserStatus={handleUpdateUserStatus}
            lang={lang}
            navigate={navigate}
            setAdminConfirmPass={setAdminConfirmPass}
            setAdminNewPass={setAdminNewPass}
            setAdminTab={setAdminTab}
            setApiBulkJson={setApiBulkJson}
            setApiBulkTarget={setApiBulkTarget}
            setApiImportTab={setApiImportTab}
            setAuthForm={setAuthForm}
            setAuthModalOpen={setAuthModalOpen}
            setAuthTab={setAuthTab}
            setInspectingUser={setInspectingUser}
            setShowAdminPass={setShowAdminPass}
            showAdminPass={showAdminPass}
            showToast={showToast}
            t={t}
            user={user}
            usersList={usersList}
          />
        );
      default:
        return <div>Trang không tồn tại.</div>;
    }
  };
  // ── 🔒 TRANG ĐĂNG NHẬP / ĐĂNG KÝ ĐỘC LẬP (BẮT BUỘC ĐĂNG NHẬP TRƯỚC KHI VÀO ỨNG DỤNG) ──
  if (!user.loggedIn) {
    return <AuthGatePage authError={authError} authForm={authForm} authLoading={authLoading} authTab={authTab} changeLang={changeLang} handleAuthSubmit={handleAuthSubmit} handleQuickAdminLogin={handleQuickAdminLogin} lang={lang} setAuthError={setAuthError} setAuthForm={setAuthForm} setAuthTab={setAuthTab} toast={toast} />;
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
                  : (lang === 'en' ? 'Connecting Rice Leaf AI diagnostic engine & advisor...' : 'Đang kết nối hệ thống chẩn đoán bệnh lá lúa AI & cố vấn nông nghiệp...'))}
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
          <div className="brand-logo" style={{ background: 'transparent', border: 'none', padding: 0, overflow: 'visible' }}>
            <img src="/logo-icon.webp" alt="AgriTech Logo" style={{ width: 34, height: 34, objectFit: 'contain', display: 'block', borderRadius: '50%' }} />
          </div>
          <span className="brand-name" style={{ letterSpacing: '-0.02em' }}>
            <span style={{ color: '#45b633' }}>Agri</span>
            <span style={{ color: '#2996e8' }}>Tech</span>
          </span>
        </div>

        <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 28, flex: 1 }}>
          {[
            { id: 'overview', vi: 'Trang Chủ', en: 'Home' },
            { id: 'about', vi: 'Giới thiệu', en: 'About' },
            { id: 'technology', vi: 'Công nghệ', en: 'Technology' },
            { id: 'contact', vi: 'Liên hệ', en: 'Contact' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              style={{
                background: 'transparent',
                border: 'none',
                outline: 'none',
                boxShadow: 'none',
                color: currentPage === item.id ? '#ffffff' : 'var(--text-muted)',
                padding: '4px 4px',
                fontSize: 13.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {lang === 'en' ? item.en : item.vi}
            </button>
          ))}
        </nav>

        <div className="nav-right">
          {/* Cụm chuyển đổi Workspace: Người dùng | Admin */}
          {user.loggedIn && (
            <div className="lang-pill-group" style={{ gap: 2 }}>
              <button
                className={`lang-btn ${currentPage === 'user' ? 'active' : ''}`}
                style={{ padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                onClick={() => navigate('user')}
                title={lang === 'en' ? 'Personal Workspace' : 'Không gian Người dùng'}
              >
                <span>👤</span>
                <span>{lang === 'en' ? 'User' : 'Người dùng'}</span>
              </button>
              {(user.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL && (
                <button
                  className={`lang-btn ${currentPage === 'admin' ? 'active' : ''}`}
                  style={{ padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  onClick={() => navigate('admin')}
                  title={lang === 'en' ? 'Admin Dashboard' : 'Bảng quản trị Admin'}
                >
                  <span>⊞</span>
                  <span>Admin</span>
                </button>
              )}
            </div>
          )}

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
        {/* Quick Module Strip — 6 phân hệ nghiệp vụ thuần túy */}
        <div className="quick-module-strip animate-stagger-1">
          {Object.keys(t.tabs).map(k => {
            if (k === 'overview' || k === 'admin' || k === 'user' || k === 'profile') {
              return null;
            }
            return (
              <button
                key={k}
                className={`quick-tab ${currentPage === k ? 'active' : ''}`}
                onClick={() => navigate(k)}
              >
                {k === 'scanner' && '🔬 '}
                {k === 'chatbot' && '💬 '}
                {k === 'recommend' && '🩺 '}
                {k === 'pesticide' && '🧪 '}
                {k === 'store' && '🛒 '}
                {k === 'community' && '🗣️ '}
                {k === 'analytics' && '📊 '}
                {t.tabs[k]}
              </button>
            );
          })}
        </div>

        {/* Dynamic Page Content (Lazy-loaded chunks với Suspense) */}
        <div key={currentPage + (user.loggedIn ? `-${user.email}` : '-guest')} className="page-content-fade">
          <Suspense
            fallback={
              <div className="dark-card" style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>🌿</div>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                  {lang === 'en' ? 'Loading module...' : 'Đang tải phân hệ...'}
                </div>
              </div>
            }
          >
            {renderContent()}
          </Suspense>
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
                            province: "Đồng Tháp",
                            region: "Đồng bằng sông Cửu Long",
                            crop: "Lúa",
                            disease: "Đạo ôn lá lúa (Rice Leaf Blast)",
                            severity: "Cao",
                            lat: 10.4938,
                            lng: 105.6882,
                            affected_area_ha: 350.0,
                            recommended_pesticide: "Beam 75 WP / Filia 525 SE",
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

      {/* ── Clinical Diagnostic Report A4 Modal (Lazy) ─────────────────────── */}
      {clinicalModalOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {/* ── Pesticide Dosing & Tank Mix Calculator Modal (Lazy) ────────────── */}
      {dosingModalOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {/* ── Pesticide Technical Profile & Detail Introduction Modal (Lazy) ─── */}
      {Boolean(selectedPesticideDetail) && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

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
      <ConfirmDialogModal confirmDialog={confirmDialog} closeConfirmDialog={closeConfirmDialog} lang={lang} />
      {/* ── Global Toast ──────────────────────────────────────────────────────── */}
      {toast && (
        <div className="toast-box" style={{ display: 'block' }}>
          {toast}
        </div>
      )}
    </div>
  );
}
