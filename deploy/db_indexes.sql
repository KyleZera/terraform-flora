-- =============================================================================
-- AgriTech OS — PostgreSQL B-Tree Indexes (Chạy 1 lần trên Supabase SQL Editor)
-- Mục đích: Tối ưu truy vấn lọc theo người dùng, email và sắp xếp mới nhất
-- =============================================================================

-- 1. Tăng tốc truy vấn lịch sử chẩn đoán theo người dùng & thời gian mới nhất
CREATE INDEX IF NOT EXISTS idx_diagnoses_user_created
    ON diagnoses (user_id, created_at DESC);

-- 2. Tăng tốc tra cứu đăng nhập / kiểm tra trùng email (case-insensitive)
CREATE INDEX IF NOT EXISTS idx_profiles_email_lower
    ON profiles (lower(email));

-- 3. Tăng tốc tra cứu lịch sử đơn hàng theo khách hàng & ngày đặt
CREATE INDEX IF NOT EXISTS idx_shop_orders_email_date
    ON shop_orders (user_email, created_at DESC);

-- 4. Tăng tốc tải danh sách bình luận theo bài viết diễn đàn cộng đồng
CREATE INDEX IF NOT EXISTS idx_community_cmt_post
    ON community_comments (post_id);

-- 5. Tăng tốc truy vấn nhật ký kiểm toán quản trị theo thời gian mới nhất
CREATE INDEX IF NOT EXISTS idx_audit_logs_created
    ON admin_audit_logs (created_at DESC);
