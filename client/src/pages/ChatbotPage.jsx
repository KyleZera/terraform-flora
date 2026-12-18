import React, { useState } from 'react';
import { renderMarkdownText } from '../utils/markdown';

export default function ChatbotPage({
  activeSessionId,
  chatInput,
  chatListRef,
  chatMessages,
  chatSessions,
  chatbotWorkspaceRef,
  handleAskAdvisorFromDiagnosis,
  handleCreateNewChatSession,
  handleDeleteChatSession,
  handleRegenerateLastReply,
  handleRenameChatSession,
  handleSendChat,
  handleSendChatMessage,
  handleStopChat,
  isChatLoading,
  lang,
  scanResult,
  setActiveSessionId,
  setChatInput,
  showToast,
  streamingMessage,
}) {
  const [dismissedScanKey, setDismissedScanKey] = useState(null);
  const [sessionSearch, setSessionSearch] = useState('');
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [copiedIdx, setCopiedIdx] = useState(null);

  const scanKey = scanResult ? (scanResult.record_id || scanResult.timestamp || scanResult.disease_name || 'active') : null;
  const showActiveDiagnosisCard = Boolean(scanResult && scanKey !== dismissedScanKey);

  const filteredSessions = chatSessions.filter((s) => {
    if (!sessionSearch.trim()) return true;
    const kw = sessionSearch.trim().toLowerCase();
    return (s.title || '').toLowerCase().includes(kw);
  });

  const handleCopyReply = (text, idx) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedIdx(idx);
      if (showToast) showToast(lang === 'en' ? '📋 Copied reply to clipboard!' : '📋 Đã sao chép câu trả lời!');
      setTimeout(() => setCopiedIdx((prev) => (prev === idx ? null : prev)), 1800);
    }).catch(() => { });
  };

  const samplePrompts = lang === 'en' ? [
    "My rice field has leaf blast and bacterial leaf blight, how should I spray?",
    "Corn leaves show reddish-brown rust pustules and cigar-shaped blight, what pesticide works best?",
    "Tomato leaves have water-soaked gray spots with white mold underneath — how to treat late blight?",
    "What are the 4 Rights principles and pre-harvest interval (PHI) rules for spraying?"
  ] : [
    "Ruộng lúa bị đạo ôn lá và bạc lá vi khuẩn thì phun thuốc gì cho hiệu quả?",
    "Lá ngô nổi ổ bào tử gỉ sắt và cháy lá lớn, nên dùng Nativo 750 WG hay Ridomil Gold?",
    "Vườn cà chua bị mốc sương và xoăn vàng lá virus, cách xử lý triệt để thế nào?",
    "Nguyên tắc 4 đúng và thời gian cách ly PHI khi phun thuốc BVTV là gì?"
  ];

  return (
    <div className="recommend-workspace-grid" style={{ gap: 20 }}>
      <div className="dark-card">
        {showActiveDiagnosisCard && (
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
              <span>📍 {scanResult.box_count || scanResult.bounding_boxes?.length || 0} {lang === 'en' ? 'lesion(s)' : 'đốm bệnh'}</span>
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
              onClick={() => {
                setDismissedScanKey(scanKey);
                handleAskAdvisorFromDiagnosis(scanResult);
              }}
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

        {/* Tìm kiếm nhanh phiên chat */}
        <input
          className="input-field"
          style={{ width: '100%', padding: '7px 10px', fontSize: 12, marginBottom: 10 }}
          placeholder={lang === 'en' ? '🔍 Search chats...' : '🔍 Tìm đoạn chat...'}
          value={sessionSearch}
          onChange={(e) => setSessionSearch(e.target.value)}
        />

        {/* Danh sách các phiên hội thoại cuộn dọc */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', maxHeight: 340, paddingRight: 4 }}>
          {filteredSessions.map((session) => {
            const isActive = session.id === activeSessionId;
            const userCount = (session.messages || []).filter(m => m.role === 'user').length;
            const isEditing = editingSessionId === session.id;
            return (
              <div
                key={session.id}
                onClick={() => !isEditing && setActiveSessionId(session.id)}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: isActive ? 'rgba(16, 185, 129, 0.18)' : 'rgba(255,255,255,0.03)',
                  border: isActive ? '1px solid var(--neon)' : '1px solid rgba(255,255,255,0.07)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  transition: 'all 0.15s ease'
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  {isEditing ? (
                    <input
                      autoFocus
                      className="input-field"
                      style={{ width: '100%', padding: '3px 6px', fontSize: 12 }}
                      value={editingTitle}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleRenameChatSession?.(session.id, editingTitle);
                          setEditingSessionId(null);
                        } else if (e.key === 'Escape') {
                          setEditingSessionId(null);
                        }
                      }}
                      onBlur={() => {
                        handleRenameChatSession?.(session.id, editingTitle);
                        setEditingSessionId(null);
                      }}
                    />
                  ) : (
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
                  )}
                  <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 2, display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span>
                      {session.updatedAt
                        ? new Date(session.updatedAt).toLocaleTimeString(lang === 'en' ? 'en-US' : 'vi-VN', { hour: '2-digit', minute: '2-digit' })
                        : (lang === 'en' ? 'Just now' : 'Vừa xong')}
                    </span>
                    <span>•</span>
                    <span>{userCount} {lang === 'en' ? 'queries' : 'câu hỏi'}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingSessionId(session.id);
                      setEditingTitle(session.title || '');
                    }}
                    title={lang === 'en' ? 'Rename chat' : 'Đổi tên đoạn chat'}
                    style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: 12, padding: '2px 4px', opacity: 0.75 }}
                  >
                    ✏️
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteChatSession(e, session.id)}
                    title={lang === 'en' ? 'Delete this conversation' : 'Xóa cuộc hội thoại này'}
                    style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: 13, padding: '2px 4px', opacity: 0.75 }}
                  >
                    🗑️
                  </button>
                </div>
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
                  <>
                    {renderMarkdownText(m.text)}
                    {i > 0 && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 8, paddingTop: 6, borderTop: '1px solid rgba(0,0,0,0.06)' }}>
                        <button
                          type="button"
                          onClick={() => handleCopyReply(m.text, i)}
                          style={{ background: 'transparent', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 6, padding: '3px 8px', fontSize: 11, color: '#4b5563', cursor: 'pointer', fontWeight: 600 }}
                        >
                          {copiedIdx === i ? (lang === 'en' ? '✅ Copied' : '✅ Đã chép') : (lang === 'en' ? '📋 Copy' : '📋 Sao chép')}
                        </button>
                        {i === chatMessages.length - 1 && !isChatLoading && !streamingMessage && (
                          <button
                            type="button"
                            onClick={handleRegenerateLastReply}
                            style={{ background: 'transparent', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 6, padding: '3px 8px', fontSize: 11, color: '#047857', cursor: 'pointer', fontWeight: 600 }}
                          >
                            🔄 {lang === 'en' ? 'Regenerate' : 'Tạo lại'}
                          </button>
                        )}
                      </div>
                    )}
                  </>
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
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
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

        {/* Chat Input Form (Multiline textarea: Enter gửi, Shift+Enter xuống dòng + nút Dừng) */}
        <form onSubmit={handleSendChat} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', background: '#fff', padding: '8px 10px', borderRadius: 16, border: '1px solid var(--border-light)', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
          <textarea
            className="input-field"
            rows={1}
            style={{ border: 'none', background: 'transparent', fontSize: 13.5, flex: 1, resize: 'none', maxHeight: 110, lineHeight: 1.45, padding: '6px 4px', color: 'var(--text-dark)' }}
            placeholder={lang === 'en' ? "Ask AgriTech AI... (Enter to send, Shift+Enter for new line)" : "Hỏi AgriTech AI... (Enter gửi, Shift+Enter xuống dòng)"}
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (!isChatLoading && !streamingMessage && chatInput.trim()) {
                  handleSendChat(e);
                }
              }
            }}
            disabled={isChatLoading || !!streamingMessage}
            required
          />
          {isChatLoading || !!streamingMessage ? (
            <button
              type="button"
              onClick={handleStopChat}
              style={{ padding: '9px 18px', borderRadius: 12, fontWeight: 800, fontSize: 13, background: '#ef4444', color: '#fff', border: 'none', cursor: 'pointer' }}
            >
              ⏹ {lang === 'en' ? 'Stop' : 'Dừng'}
            </button>
          ) : (
            <button type="submit" className="btn-neon" style={{ padding: '9px 20px', borderRadius: 12, fontWeight: 700 }} disabled={!chatInput.trim()}>
              {lang === 'en' ? 'Send ➔' : 'Gửi ➔'}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
