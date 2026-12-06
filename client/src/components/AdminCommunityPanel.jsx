import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../constants/config';

export default function AdminCommunityPanel({ lang, showToast }) {
  const isEn = lang === 'en';
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/community/posts`);
      if (res.ok) {
        const data = await res.json();
        setPosts(Array.isArray(data.posts) ? data.posts : []);
      }
    } catch { } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { fetchPosts(); }, 0);
    return () => clearTimeout(t);
  }, [fetchPosts]);

  const handleDelete = async (id) => {
    try {
      const token = localStorage.getItem('agritech_access_token') || '';
      const res = await fetch(`${API_BASE_URL}/api/community/posts/${id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== id));
        showToast?.(isEn ? '🗑️ Post removed' : '🗑️ Đã xóa bài viết khỏi cộng đồng');
      }
    } catch { }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: '#fff' }}>
          🗣️ {isEn ? `Community Posts Moderation (${posts.length})` : `Kiểm duyệt bài viết cộng đồng (${posts.length})`}
        </div>
        <button className="btn-dark" style={{ fontSize: 12, padding: '6px 12px' }} onClick={fetchPosts}>
          🔄 {isEn ? 'Refresh' : 'Làm mới'}
        </button>
      </div>

      {loading ? (
        <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>⏳ ...</div>
      ) : posts.length === 0 ? (
        <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-dark)', borderRadius: 12 }}>
          {isEn ? 'No community posts.' : 'Chưa có bài viết nào.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {posts.map((p) => (
            <div key={p.id} style={{ padding: 14, borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-dark)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ fontWeight: 800, fontSize: 14, color: '#fff' }}>{p.title}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                  👤 {p.author_name} ({p.author_role}) · 🏷️ {p.topic} · ▲ {p.upvotes || 0} · 💬 {(p.comments || []).length} {isEn ? 'comments' : 'bình luận'}
                </div>
              </div>
              <button
                className="btn-dark"
                style={{ fontSize: 11.5, padding: '6px 12px', color: '#f87171', borderColor: 'rgba(239,68,68,0.35)' }}
                onClick={() => handleDelete(p.id)}
              >
                🗑️ {isEn ? 'Delete' : 'Xóa bài'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
