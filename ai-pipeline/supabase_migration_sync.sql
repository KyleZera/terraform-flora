-- ============================================================================
-- AgriTech OS — Supabase Migration & Sync Script (Run once in Supabase SQL Editor)
-- ============================================================================

-- 1. Xóa 3 bảng cũ không còn sử dụng
DROP TABLE IF EXISTS public.growth_photos CASCADE;
DROP TABLE IF EXISTS public.growth_tasks CASCADE;
DROP TABLE IF EXISTS public.growth_cycles CASCADE;

-- 2. Bảng Bản đồ dịch tễ (21 trạm / 7 vùng)
CREATE TABLE IF NOT EXISTS public.pest_map_zones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    province TEXT NOT NULL,
    region TEXT NOT NULL,
    crop TEXT DEFAULT 'Lúa',
    disease TEXT NOT NULL,
    severity TEXT DEFAULT 'Trung bình',
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    affected_area_ha DOUBLE PRECISION DEFAULT 0,
    recommended_pesticide TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. 3 bảng Cửa hàng vật tư nông nghiệp
CREATE TABLE IF NOT EXISTS public.shop_products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Thuốc đặc trị lúa',
    price INTEGER NOT NULL DEFAULT 0,
    original_price INTEGER,
    unit TEXT DEFAULT 'Gói / Chai',
    stock INTEGER NOT NULL DEFAULT 0,
    sold_count INTEGER NOT NULL DEFAULT 0,
    rating REAL DEFAULT 5.0,
    badge TEXT,
    is_featured BOOLEAN DEFAULT FALSE,
    target_diseases JSONB DEFAULT '[]'::jsonb,
    description TEXT,
    image_emoji TEXT DEFAULT '🧪',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shop_carts (
    user_id UUID PRIMARY KEY,
    items JSONB DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shop_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_code TEXT UNIQUE NOT NULL,
    user_id TEXT,
    user_email TEXT,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    shipping_address TEXT NOT NULL,
    note TEXT,
    payment_method TEXT DEFAULT 'COD',
    payment_status TEXT DEFAULT 'unpaid',
    status TEXT DEFAULT 'pending',
    subtotal INTEGER NOT NULL DEFAULT 0,
    shipping_fee INTEGER NOT NULL DEFAULT 0,
    total_amount INTEGER NOT NULL DEFAULT 0,
    items JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. 2 bảng Cộng đồng thảo luận
CREATE TABLE IF NOT EXISTS public.community_posts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    topic TEXT DEFAULT 'Hỏi đáp',
    tags JSONB DEFAULT '[]'::jsonb,
    author_name TEXT NOT NULL,
    author_email TEXT,
    author_role TEXT DEFAULT 'User',
    upvotes INTEGER DEFAULT 0,
    upvoted_by JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.community_comments (
    id TEXT PRIMARY KEY,
    post_id TEXT REFERENCES public.community_posts(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    author_email TEXT,
    author_role TEXT DEFAULT 'User',
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tắt RLS trên 6 bảng mới để Backend (FastAPI + JWT RBAC) đồng bộ trực tiếp qua Supabase API
ALTER TABLE public.pest_map_zones DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_products DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_carts DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_comments DISABLE ROW LEVEL SECURITY;
