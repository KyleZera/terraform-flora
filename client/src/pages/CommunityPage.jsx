import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL, MASTER_ADMIN_EMAIL } from '../constants/config';

const TOPICS = ['Tất cả', 'Sâu bệnh cây trồng', 'Kỹ thuật canh tác', 'Thuốc BVTV', 'Hỏi đáp'];

function RoleBadge({ role, lang }) {
  const lower = String(role || '').toLowerCase();
  if (lower === 'admin') {
    return (
      <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }}>
        👑 Admin
      </span>
    );
  }
  if (lower === 'expert') {
    return (
      <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#dbeafe', color: '#1d4ed8', border: '1px solid #bfdbfe' }}>
        🌿 {lang === 'en' ? 'Expert' : 'Chuyên gia'}
      </span>
    );
  }
  return (
    <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
      👤 {lang === 'en' ? 'Farmer' : 'Nông dân'}
    </span>
  );
}

export default function CommunityPage({ lang, user, showToast }) {
  const isEn = lang === 'en';
  const isMaster = (user?.email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL;

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [topic, setTopic] = useState('Tất cả');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('latest');
  const [composerOpen, setComposerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [newPost, setNewPost] = useState({ title: '', topic: 'Sâu bệnh cây trồng', tags: '', content: '' });

  const [expandedPostId, setExpandedPostId] = useState(null);
  const [commentInputs, setCommentInputs] = useState({});

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (topic && topic !== 'Tất cả') params.set('topic', topic);
      if (search.trim()) params.set('q', search.trim());
      params.set('sort', sort);
      const res = await fetch(`${API_BASE_URL}/api/community/posts?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setPosts(Array.isArray(data.posts) ? data.posts : []);
      }
    } catch { } finally {
      setLoading(false);
    }
  }, [topic, search, sort]);

  useEffect(() => {
    const t = setTimeout(() => { fetchPosts(); }, search.trim() ? 300 : 0);
    return () => clearTimeout(t);
  }, [fetchPosts, search]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!newPost.title.trim() || !newPost.content.trim()) return;
    const token = localStorage.getItem('agritech_access_token') || '';
    if (!token) {
      showToast?.(isEn ? '⚠️ Please sign in to publish a discussion.' : '⚠️ Vui lòng đăng nhập để đăng bài thảo luận.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/community/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: newPost.title.trim(),
          content: newPost.content.trim(),
          topic: newPost.topic,
          tags: newPost.tags.split(',').map((t) => t.trim()).filter(Boolean),
          author_name: user?.displayName || user?.name || 'Nông dân',
          author_email: user?.email || '',
          author_role: isMaster ? 'Admin' : (user?.role || 'User'),
        }),
      });
      if (res.ok) {
        setNewPost({ title: '', topic: 'Sâu bệnh cây trồng', tags: '', content: '' });
        setComposerOpen(false);
        fetchPosts();
        showToast?.(isEn ? '✅ Post published!' : '✅ Đã đăng bài thảo luận thành công!');
      } else if (res.status === 401) {
        showToast?.(isEn ? '⚠️ Session expired. Please sign in again.' : '⚠️ Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (postId) => {
    const token = localStorage.getItem('agritech_access_token') || '';
    if (!token) {
      showToast?.(isEn ? '⚠️ Please sign in to upvote.' : '⚠️ Vui lòng đăng nhập để bình chọn bài viết.');
      return;
    }
    const email = (user?.email || 'guest').trim().toLowerCase();
    try {
      const res = await fetch(`${API_BASE_URL}/api/community/posts/${postId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ user_email: email }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.post) {
          setPosts((prev) => prev.map((p) => (p.id === postId ? data.post : p)));
        }
      } else if (res.status === 401) {
        showToast?.(isEn ? '⚠️ Please sign in to upvote.' : '⚠️ Vui lòng đăng nhập để bình chọn.');
      }
    } catch { }
  };

  const handleAddComment = async (e, postId) => {
    e.preventDefault();
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    const token = localStorage.getItem('agritech_access_token') || '';
    if (!token) {
      showToast?.(isEn ? '⚠️ Please sign in to comment.' : '⚠️ Vui lòng đăng nhập để gửi bình luận.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/community/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          content: text,
          author_name: user?.displayName || user?.name || 'Nông dân',
          author_email: user?.email || '',
          author_role: isMaster ? 'Admin' : (user?.role || 'User'),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
        if (data.post) {
          setPosts((prev) => prev.map((p) => (p.id === postId ? data.post : p)));
        }
        showToast?.(isEn ? '💬 Comment posted!' : '💬 Đã gửi bình luận!');
      } else if (res.status === 401) {
        showToast?.(isEn ? '⚠️ Session expired. Please sign in again.' : '⚠️ Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
      }
    } catch { }
  };

  const handleDeletePost = async (postId) => {
    try {
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/community/posts/${postId}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        showToast?.(isEn ? '🗑️ Post deleted' : '🗑️ Đã xóa bài viết');
      }
    } catch { }
  };

  return (
    <div className="cream-shell" style={{ maxWidth: 1020, margin: '0 auto' }}>
      {/* Header Sáng */}
      <div
        className="cream-card"
        style={{
          padding: '24px 26px',
          marginBottom: 18,
          background: 'linear-gradient(125deg, #ffffff 0%, #f0fdf4 70%, #ecfdf5 100%)',
          border: '1px solid #d1fae5',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 14,
        }}
      >
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#047857', letterSpacing: '0.06em', marginBottom: 4 }}>
            🗣️ {isEn ? 'AGRITECH COMMUNITY FORUM' : 'DIỄN ĐÀN CỘNG ĐỒNG NÔNG NGHIỆP'}
          </div>
          <h2 style={{ fontSize: 26, fontWeight: 900, margin: 0, color: '#0f172a' }}>
            {isEn ? 'Crop Farming Discussions & Q&A' : 'Thảo luận & Hỏi đáp canh tác cây trồng'}
          </h2>
        </div>

        <button
          type="button"
          className="btn-neon"
          style={{ padding: '10px 18px', fontSize: 13.5, fontWeight: 800, borderRadius: 12 }}
          onClick={() => setComposerOpen((prev) => !prev)}
        >
          {composerOpen ? (isEn ? '✕ Close' : '✕ Đóng khung đăng') : (isEn ? '+ New Discussion' : '+ Đăng bài mới')}
        </button>
      </div>

      {/* Form đăng bài mới Sáng */}
      {composerOpen && (
        <div className="cream-card" style={{ padding: 22, marginBottom: 18, background: '#ffffff', border: '1px solid #a7f3d0' }}>
          <form onSubmit={handleCreatePost} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
              <input
                className="input-field"
                style={{ background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1' }}
                required
                placeholder={isEn ? 'Discussion title (e.g. Yellow spots on rice/corn/tomato leaves...)' : 'Tiêu đề câu hỏi / chia sẻ (VD: Lá lúa, ngô hoặc cà chua xuất hiện đốm lạ...)'}
                value={newPost.title}
                onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
              />
              <select
                className="input-field"
                style={{ background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1' }}
                value={newPost.topic}
                onChange={(e) => setNewPost({ ...newPost, topic: e.target.value })}
              >
                {TOPICS.filter((t) => t !== 'Tất cả').map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <textarea
              className="input-field"
              style={{ background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1' }}
              rows={4}
              required
              placeholder={isEn ? 'Describe field conditions, crop variety (rice, corn, tomato), symptoms or experience...' : 'Mô tả rõ loại cây trồng (lúa, ngô, cà chua), ngày tuổi, triệu chứng hoặc kinh nghiệm canh tác để cộng đồng & chuyên gia hỗ trợ nhanh...'}
              value={newPost.content}
              onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <input
                className="input-field"
                style={{ flex: 1, minWidth: 220, background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1' }}
                placeholder={isEn ? 'Tags separated by commas (e.g. rice, corn, tomato, blight)' : 'Thẻ từ khóa cách nhau bằng dấu phẩy (VD: lua, ngo, ca-chua, moc-suong)'}
                value={newPost.tags}
                onChange={(e) => setNewPost({ ...newPost, tags: e.target.value })}
              />
              <button type="submit" className="btn-neon" disabled={submitting} style={{ padding: '10px 22px', fontWeight: 800 }}>
                {submitting ? (isEn ? 'Publishing...' : 'Đang đăng...') : (isEn ? '🚀 Publish Post' : '🚀 Đăng bài viết')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Thanh tìm kiếm, lọc chủ đề & sắp xếp Sáng */}
      <div className="cream-card" style={{ padding: 14, marginBottom: 18, background: '#ffffff' }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
          <input
            className="input-field"
            style={{ flex: 1, minWidth: 220, background: '#f8fafc', color: '#0f172a', border: '1px solid #e2e8f0' }}
            placeholder={isEn ? '🔍 Search discussions, tags, authors...' : '🔍 Tìm bài viết, từ khóa, tác giả...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setSort('latest')}
              style={{
                fontSize: 12,
                padding: '7px 12px',
                borderRadius: 10,
                fontWeight: 700,
                cursor: 'pointer',
                background: sort === 'latest' ? '#10b981' : '#f1f5f9',
                color: sort === 'latest' ? '#ffffff' : '#334155',
                border: sort === 'latest' ? '1px solid #059669' : '1px solid #e2e8f0',
              }}
            >
              🕒 {isEn ? 'Latest' : 'Mới nhất'}
            </button>
            <button
              type="button"
              onClick={() => setSort('popular')}
              style={{
                fontSize: 12,
                padding: '7px 12px',
                borderRadius: 10,
                fontWeight: 700,
                cursor: 'pointer',
                background: sort === 'popular' ? '#10b981' : '#f1f5f9',
                color: sort === 'popular' ? '#ffffff' : '#334155',
                border: sort === 'popular' ? '1px solid #059669' : '1px solid #e2e8f0',
              }}
            >
              🔥 {isEn ? 'Popular' : 'Nổi bật'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopic(t)}
              style={{
                fontSize: 12,
                padding: '5px 14px',
                borderRadius: 999,
                fontWeight: 700,
                cursor: 'pointer',
                background: topic === t ? '#0f172a' : '#f8fafc',
                color: topic === t ? '#ffffff' : '#475569',
                border: topic === t ? '1px solid #0f172a' : '1px solid #e2e8f0',
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Danh sách bài viết Sáng */}
      {loading ? (
        <div className="cream-card" style={{ padding: 36, textAlign: 'center', color: '#64748b', background: '#fff' }}>
          ⏳ {isEn ? 'Loading discussions...' : 'Đang tải bảng tin cộng đồng...'}
        </div>
      ) : posts.length === 0 ? (
        <div className="cream-card" style={{ padding: 36, textAlign: 'center', color: '#64748b', background: '#fff' }}>
          {isEn ? 'No discussions found.' : 'Chưa có bài viết nào phù hợp.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {posts.map((post) => {
            const myEmail = (user?.email || '').trim().toLowerCase();
            const hasVoted = (post.upvoted_by || []).includes(myEmail);
            const canDelete = isMaster || (myEmail && myEmail === (post.author_email || '').toLowerCase());
            const isExpanded = expandedPostId === post.id;
            const comments = post.comments || [];

            return (
              <div key={post.id} className="cream-card" style={{ padding: 20, background: '#ffffff', border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 13.5, color: '#0f172a' }}>{post.author_name}</strong>
                    <RoleBadge role={post.author_role} lang={lang} />
                    <span style={{ fontSize: 11.5, color: '#64748b' }}>
                      · {post.created_at ? new Date(post.created_at).toLocaleDateString(isEn ? 'en-US' : 'vi-VN') : ''}
                    </span>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: '#ecfdf5', color: '#047857', border: '1px solid #d1fae5' }}>
                    {post.topic}
                  </span>
                </div>

                <h3 style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', margin: '0 0 8px', lineHeight: 1.4 }}>
                  {post.title}
                </h3>
                <p style={{ fontSize: 13.5, color: '#334155', lineHeight: 1.65, margin: '0 0 12px', whiteSpace: 'pre-wrap' }}>
                  {post.content}
                </p>

                {Array.isArray(post.tags) && post.tags.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    {post.tags.map((tg, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSearch(String(tg))}
                        title={isEn ? `Filter by #${tg}` : `Lọc nhanh theo #${tg}`}
                        style={{ fontSize: 11, color: '#047857', background: '#f0fdf4', border: '1px solid #dcfce7', padding: '2px 8px', borderRadius: 6, fontWeight: 600, cursor: 'pointer' }}
                      >
                        #{tg}
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => handleVote(post.id)}
                      style={{
                        fontSize: 12,
                        padding: '6px 12px',
                        borderRadius: 10,
                        fontWeight: 800,
                        cursor: 'pointer',
                        background: hasVoted ? '#10b981' : '#f1f5f9',
                        color: hasVoted ? '#ffffff' : '#334155',
                        border: hasVoted ? '1px solid #059669' : '1px solid #e2e8f0',
                      }}
                    >
                      ▲ {post.upvotes || 0} {isEn ? 'Upvote' : 'Hữu ích'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                      style={{
                        fontSize: 12,
                        padding: '6px 12px',
                        borderRadius: 10,
                        fontWeight: 700,
                        cursor: 'pointer',
                        background: '#f8fafc',
                        color: '#334155',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      💬 {comments.length} {isEn ? 'Comments' : 'Bình luận'}
                    </button>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeletePost(post.id)}
                      style={{ fontSize: 11.5, padding: '5px 10px', borderRadius: 8, background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', cursor: 'pointer', fontWeight: 700 }}
                    >
                      🗑️ {isEn ? 'Delete' : 'Xóa bài'}
                    </button>
                  )}
                </div>

                {/* Khu vực bình luận Sáng */}
                {isExpanded && (
                  <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px dashed #e2e8f0', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {comments.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: '#64748b' }}>
                        {isEn ? 'No comments yet. Be the first to reply!' : 'Chưa có bình luận nào. Hãy là người đầu tiên phản hồi!'}
                      </div>
                    ) : (
                      comments.map((c) => (
                        <div key={c.id} style={{ padding: '10px 14px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <strong style={{ fontSize: 12.5, color: '#0f172a' }}>{c.author_name}</strong>
                            <RoleBadge role={c.author_role} lang={lang} />
                          </div>
                          <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.55 }}>{c.content}</div>
                        </div>
                      ))
                    )}

                    <form onSubmit={(e) => handleAddComment(e, post.id)} style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                      <input
                        className="input-field"
                        style={{ flex: 1, background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1' }}
                        placeholder={isEn ? 'Write a helpful reply...' : 'Viết bình luận trao đổi...'}
                        value={commentInputs[post.id] || ''}
                        onChange={(e) => setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))}
                        required
                      />
                      <button type="submit" className="btn-neon" style={{ padding: '8px 16px', fontSize: 12.5, fontWeight: 800 }}>
                        {isEn ? 'Reply' : 'Gửi'}
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
