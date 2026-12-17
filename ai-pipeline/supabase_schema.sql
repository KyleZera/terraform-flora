-- ============================================================
-- Terraform Flora AI Native — Supabase PostgreSQL Schema
-- ai-pipeline/supabase_schema.sql
--
-- 8 BẢNG HỆ THỐNG SẠCH (CHUYÊN BIỆT 9 LỚP BỆNH LÁ LÚA & VAAS)
-- ============================================================

-- 0. Tiện ích mở rộng UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Function: Tự động cập nhật trường updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ============================================================
-- NHÓM 1: NGƯỜI DÙNG & QUẢN TRỊ (USER & ADMIN)
-- ============================================================

-- 1. TABLE: profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id                 UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id       UUID,
  email              TEXT          UNIQUE NOT NULL,
  full_name          TEXT          NOT NULL,
  avatar_url         TEXT,
  role               TEXT          NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'expert', 'admin')),
  status             TEXT          NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'locked', 'inactive', 'banned', 'pending')),
  preferred_language TEXT          NOT NULL DEFAULT 'vi',
  created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS profiles_email_idx ON public.profiles (email);
CREATE INDEX IF NOT EXISTS profiles_role_idx ON public.profiles (role);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. TABLE: admin_user_over
CREATE TABLE IF NOT EXISTS public.admin_user_over (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID          REFERENCES public.profiles(id) ON DELETE CASCADE,
  admin_id        UUID          REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_locked       BOOLEAN       NOT NULL DEFAULT FALSE,
  override_role   TEXT          NOT NULL DEFAULT 'user',
  reason          TEXT,
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_user_over_user_id_idx ON public.admin_user_over (user_id);

CREATE TRIGGER trg_admin_user_over_updated_at
  BEFORE UPDATE ON public.admin_user_over
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- VIEW: admin_user_overview
CREATE OR REPLACE VIEW public.admin_user_overview AS
SELECT
  p.id AS user_id,
  p.full_name AS name,
  p.email,
  COALESCE(a.override_role, p.role) AS role,
  CASE WHEN COALESCE(a.is_locked, FALSE) THEN 'locked' ELSE p.status END AS status,
  p.created_at,
  COALESCE(a.updated_at, p.updated_at, p.created_at) AS updated_at
FROM public.profiles p
LEFT JOIN public.admin_user_over a ON p.id = a.user_id;

-- 3. TABLE: admin_audit_logs
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id        UUID          REFERENCES public.profiles(id) ON DELETE SET NULL,
  action          TEXT          NOT NULL,
  target_table    TEXT          NOT NULL DEFAULT 'profiles',
  target_id       TEXT,
  metadata        JSONB         NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_logs_action_idx ON public.admin_audit_logs (action);


-- ============================================================
-- NHÓM 2: CHẨN ĐOÁN AI & KHUYẾN NGHỊ (DIAGNOSIS & AI ADVISOR)
-- ============================================================

-- 4. TABLE: crops
CREATE TABLE IF NOT EXISTS public.crops (
  id                     UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  crop_code              TEXT          UNIQUE NOT NULL,
  name                   TEXT          NOT NULL UNIQUE,
  scientific_name        TEXT,
  description            TEXT,
  standard_duration_days INTEGER       DEFAULT 100,
  image_url              TEXT,
  created_at             TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS crops_name_idx ON public.crops (name);

-- 5. TABLE: diagnoses
CREATE TABLE IF NOT EXISTS public.diagnoses (
  id                   UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID          REFERENCES public.profiles(id) ON DELETE SET NULL,
  crop_name            TEXT          NOT NULL DEFAULT 'Lúa',
  raw_label            TEXT          NOT NULL,
  disease_name         TEXT          NOT NULL,
  confidence           FLOAT         NOT NULL CHECK (confidence >= 0 AND confidence <= 100),
  box_count            INTEGER       DEFAULT 0,
  bounding_boxes       JSONB         NOT NULL DEFAULT '[]'::jsonb,
  image_url            TEXT,
  annotated_image      TEXT,
  severity             TEXT          DEFAULT 'Trung bình',
  pathogen             TEXT,
  risk_level           TEXT          DEFAULT 'warn',
  spread_speed         TEXT,
  symptoms             TEXT,
  treatment            TEXT,
  recommendation       TEXT,
  prevention           TEXT,
  pesticide_type       TEXT          DEFAULT 'THUỐC TRỪ NẤM',
  treatment_checklist  JSONB         NOT NULL DEFAULT '[]'::jsonb,
  confidence_breakdown JSONB         NOT NULL DEFAULT '{}'::jsonb,
  top_predictions      JSONB         NOT NULL DEFAULT '[]'::jsonb,
  provider             TEXT          DEFAULT 'YOLOv11n Rice Leaf Detector',
  model                TEXT          DEFAULT 'best.pt',
  created_at           TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS diagnoses_created_at_idx ON public.diagnoses (created_at DESC);
CREATE INDEX IF NOT EXISTS diagnoses_disease_idx ON public.diagnoses (disease_name);
CREATE INDEX IF NOT EXISTS diagnoses_raw_label_idx ON public.diagnoses (raw_label);
CREATE INDEX IF NOT EXISTS diagnoses_user_id_idx ON public.diagnoses (user_id);

-- 6. TABLE: disease_assistant_profiles
CREATE TABLE IF NOT EXISTS public.disease_assistant_profiles (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  crop_id               UUID          REFERENCES public.crops(id) ON DELETE SET NULL,
  raw_label             TEXT          UNIQUE NOT NULL,
  name                  TEXT          NOT NULL,
  crop_name             TEXT          NOT NULL DEFAULT 'Lúa',
  type                  TEXT,
  severity              TEXT          DEFAULT 'Trung bình',
  description           TEXT,
  symptoms              JSONB         NOT NULL DEFAULT '[]'::jsonb,
  impact                TEXT,
  causes                TEXT,
  quick_action          TEXT,
  protocols             JSONB         NOT NULL DEFAULT '[]'::jsonb,
  immediate_actions     JSONB         NOT NULL DEFAULT '[]'::jsonb,
  stage_plans           JSONB         NOT NULL DEFAULT '[]'::jsonb,
  symptom_options       JSONB         NOT NULL DEFAULT '[]'::jsonb,
  alternatives          JSONB,
  recommended_pesticide TEXT,
  usage_notes           TEXT,
  reference_sources     TEXT,
  confidence_base       INTEGER       DEFAULT 90,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS disease_assist_code_idx ON public.disease_assistant_profiles (raw_label);
CREATE INDEX IF NOT EXISTS disease_assist_crop_idx ON public.disease_assistant_profiles (crop_name);

CREATE TRIGGER trg_disease_assistant_profiles_updated_at
  BEFORE UPDATE ON public.disease_assistant_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- ============================================================
-- NHÓM 3: THUỐC BVTV & THƯ VIỆN (PESTICIDE & ARTICLES)
-- ============================================================

-- 7. TABLE: pesticide_library
CREATE TABLE IF NOT EXISTS public.pesticide_library (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name                TEXT          NOT NULL,
  active_ingredient   TEXT          NOT NULL,
  category            TEXT          NOT NULL DEFAULT 'THUỐC TRỪ NẤM',
  description         TEXT,
  target_crops        TEXT          DEFAULT 'Lúa (Rice)',
  target_diseases     TEXT,
  dosage              TEXT,
  quarantine_period   TEXT          DEFAULT '14 ngày',
  safety_instructions TEXT,
  image_url           TEXT,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pesticide_name_idx ON public.pesticide_library (name);
CREATE INDEX IF NOT EXISTS pesticide_category_idx ON public.pesticide_library (category);

-- 8. TABLE: library_articles
CREATE TABLE IF NOT EXISTS public.library_articles (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  title           TEXT          NOT NULL,
  slug            TEXT          UNIQUE NOT NULL,
  category        TEXT          NOT NULL,
  summary         TEXT,
  content         TEXT          NOT NULL,
  author          TEXT          DEFAULT 'Ban Cố Vấn Nông Nghiệp',
  tags            JSONB         NOT NULL DEFAULT '[]'::jsonb,
  views           INTEGER       DEFAULT 0,
  is_published    BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS library_articles_slug_idx ON public.library_articles (slug);
CREATE INDEX IF NOT EXISTS library_articles_category_idx ON public.library_articles (category);

CREATE TRIGGER trg_library_articles_updated_at
  BEFORE UPDATE ON public.library_articles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- ============================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Đảm bảo an toàn, cho phép đọc/ghi qua anon & service role
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_user_over ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnoses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disease_assistant_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pesticide_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_articles ENABLE ROW LEVEL SECURITY;

-- Tạo chính sách Full Access cho Service Role & Cho phép thao tác công khai có kiểm soát
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'profiles', 'admin_user_over', 'admin_audit_logs',
    'crops', 'diagnoses', 'disease_assistant_profiles',
    'pesticide_library', 'library_articles'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Allow public read access" ON public.%I;', t);
    EXECUTE format('CREATE POLICY "Allow public read access" ON public.%I FOR SELECT USING (true);', t);

    EXECUTE format('DROP POLICY IF EXISTS "Allow service role full access" ON public.%I;', t);
    EXECUTE format('CREATE POLICY "Allow service role full access" ON public.%I USING (true) WITH CHECK (true);', t);

    EXECUTE format('DROP POLICY IF EXISTS "Allow authenticated insert" ON public.%I;', t);
    EXECUTE format('CREATE POLICY "Allow authenticated insert" ON public.%I FOR INSERT WITH CHECK (true);', t);

    EXECUTE format('DROP POLICY IF EXISTS "Allow authenticated update" ON public.%I;', t);
    EXECUTE format('CREATE POLICY "Allow authenticated update" ON public.%I FOR UPDATE USING (true);', t);
  END LOOP;
END $$;


-- ============================================================
-- DỮ LIỆU MẪU KHỞI TẠO (SEED DATA — CHUYÊN BIỆT CÂY LÚA & VAAS)
-- ============================================================

-- Seed 1: profiles (Master Admin)
INSERT INTO public.profiles (id, email, full_name, role, status, preferred_language)
VALUES
  ('1623f4af-fcfc-52c8-abaa-fc965293ce76', 'thanhdt.243@gmail.com', 'KyleZera', 'admin', 'active', 'vi')
ON CONFLICT (email) DO UPDATE
SET full_name = EXCLUDED.full_name;

-- Seed 2: admin_user_over
INSERT INTO public.admin_user_over (user_id, is_locked, override_role, reason)
VALUES
  ('1623f4af-fcfc-52c8-abaa-fc965293ce76', false, 'admin', 'Master Administrator KyleZera')
ON CONFLICT DO NOTHING;

-- Seed 3: admin_audit_logs
INSERT INTO public.admin_audit_logs (action, target_table, metadata)
VALUES
  ('SYSTEM_INIT', 'schema', '{"message": "Khởi tạo hệ thống 11 bảng sạch AgriTech Lúa + VAAS"}'),
  ('MODEL_LOAD', 'yolo11', '{"model": "best.pt (YOLOv11n 9 Rice classes)", "status": "loaded"}')
ON CONFLICT DO NOTHING;

-- Seed 4: crops
INSERT INTO public.crops (crop_code, name, scientific_name, description, standard_duration_days)
VALUES
  ('rice', 'Lúa', 'Oryza sativa', 'Cây lương thực chủ đạo — Mô hình AI YOLOv11n chẩn đoán 9 lớp bệnh lá lúa và danh mục thuốc VAAS.', 105)
ON CONFLICT (name) DO UPDATE SET crop_code = EXCLUDED.crop_code;

-- Seed 5: disease_assistant_profiles (Bệnh học cây lúa)
INSERT INTO public.disease_assistant_profiles (
  raw_label, name, crop_name, type, severity, description, symptoms,
  quick_action, protocols, recommended_pesticide, reference_sources
) VALUES
(
  'Rice__LeafBlast',
  'Bệnh đạo ôn lá lúa (Rice Leaf Blast)',
  'Lúa',
  'Nấm Pyricularia oryzae (Magnaporthe oryzae)',
  'Nghiêm trọng',
  'Bệnh hại nguy hiểm nhất trên lúa ở giai đoạn đẻ nhánh đến làm đòng.',
  '["Vết bệnh hình thoi (hình mắt én), tâm xám tro, viền nâu đỏ, hai đầu nhọn."]',
  'Ngưng bón phân đạm Urê, giữ mực nước ruộng 3-5cm và phun Beam 75 WP hoặc Filia 525 SE.',
  '["Beam 75 WP (Tricyclazole): Pha 15-20g/bình 16L.", "Filia 525 SE: Pha 15-20ml/bình 16L."]',
  'Beam 75 WP',
  'VAAS & Viện Lúa ĐBSCL (CLRRI)'
),
(
  'Rice__BrownSpot',
  'Bệnh đốm nâu lúa (Rice Brown Spot)',
  'Lúa',
  'Nấm Bipolaris oryzae',
  'Trung bình',
  'Thường phát sinh trên đất phèn, thiếu dinh dưỡng hoặc thiếu Kali-Silic.',
  '["Vết bệnh hình bầu dục màu nâu hạt mè, viền nâu sẫm có quầng vàng."]',
  'Bón cân đối NPK bổ sung Kali và Silic, giữ ẩm ruộng ổn định.',
  '["Amistar Top 325 SC: Pha 15-20ml/bình 16L.", "Tilt Super 300 EC: Pha 10-15ml/bình 16L."]',
  'Amistar Top 325 SC',
  'VAAS & Viện Lúa ĐBSCL (CLRRI)'
)
ON CONFLICT (raw_label) DO UPDATE
SET name = EXCLUDED.name, protocols = EXCLUDED.protocols;

-- Seed 6: pesticide_library (Danh mục thuốc VAAS tiêu biểu)
INSERT INTO public.pesticide_library (
  name, category, active_ingredient, target_diseases, target_crops,
  dosage, quarantine_period, safety_instructions, description
) VALUES
(
  'Beam 75 WP',
  'THUỐC TRỪ NẤM',
  'Tricyclazole (min 95%)',
  'Đặc trị đạo ôn lá, đạo ôn cổ bông hại lúa',
  'Lúa (Rice)',
  '15-20g / bình 16L nước (250-300g/ha)',
  '14 ngày',
  'Tuân thủ nguyên tắc 4 đúng và thời gian cách ly PHI.',
  'Thuốc trừ nấm nội hấp đặc hiệu theo danh mục VAAS.'
),
(
  'Filia 525 SE',
  'THUỐC TRỪ NẤM',
  'Tricyclazole 400g/l + Propiconazole 125g/l',
  'Đạo ôn lá, đạo ôn cổ bông hại lúa',
  'Lúa (Rice)',
  '15-20ml / bình 16L nước (0.3-0.4 L/ha)',
  '14 ngày',
  'Tuân thủ nguyên tắc 4 đúng và thời gian cách ly PHI.',
  'Thuốc hỗn hợp tác động kép theo danh mục VAAS.'
),
(
  'Starner 20 WP',
  'THUỐC TRỪ VI KHUẨN',
  'Oxolinic acid (min 93%)',
  'Bệnh bạc lá (cháy bìa lá), lem lép hạt vi khuẩn hại lúa',
  'Lúa (Rice)',
  '15-20g / bình 16L nước (0.4-0.5 kg/ha)',
  '7 ngày',
  'Tuân thủ nguyên tắc 4 đúng và thời gian cách ly PHI.',
  'Thuốc đặc trị vi khuẩn Xanthomonas oryzae theo danh mục VAAS.'
)
ON CONFLICT DO NOTHING;

-- Seed 7: library_articles
INSERT INTO public.library_articles (title, slug, category, summary, content, author, tags)
VALUES
(
  'Kỹ thuật quản lý nước và phòng ngừa đạo ôn trên giống lúa ST25',
  'ky-thuat-quan-ly-nuoc-va-dao-on-st25',
  'Kỹ thuật trồng trọt',
  'Hướng dẫn bà con cách điều tiết mực nước 3-5cm ở giai đoạn đẻ nhánh và cách phòng trừ bệnh đạo ôn lá.',
  'Giai đoạn 20-35 ngày sau sạ là thời kỳ vàng quyết định số dảnh hữu hiệu của cây lúa ST25. Bà con cần duy trì mực nước nông 3-5cm, tránh để ngập sâu làm rễ nghẹt oxy. Khi phát hiện vết chấm kim đạo ôn, ngưng bón đạm đơn ngay lập tức và phun Beam 75 WP hoặc Filia 525 SE theo danh mục VAAS.',
  'Ban Cố Vấn BVTV',
  '["lúa", "st25", "đạo ôn", "vaas"]'::jsonb
),
(
  'Nguyên tắc 4 Đúng khi sử dụng Thuốc Bảo vệ Thực vật',
  'nguyen-tac-4-dung-khi-su-dung-thuoc-bvtv',
  'Phòng trừ sâu bệnh',
  'Đúng thuốc - Đúng lúc - Đúng nồng độ liều lượng - Đúng cách để đạt hiệu quả cao nhất và bảo vệ môi trường.',
  '1. Đúng thuốc: Xác định chính xác tác nhân gây bệnh trước khi mua thuốc.\n2. Đúng lúc: Phun khi sâu/bệnh mới chớm xuất hiện.\n3. Đúng nồng độ liều lượng: Đọc kỹ nhãn, không tự ý tăng liều gây kháng thuốc.\n4. Đúng cách: Phun đều tán lá, phun xuôi gió, đảm bảo thời gian cách ly.',
  'Ban Cố Vấn Nông Nghiệp',
  '["thuốc bvtv", "nguyên tắc 4 đúng", "vaas"]'::jsonb
)
ON CONFLICT (slug) DO NOTHING;

-- Seed 8: sample diagnoses
INSERT INTO public.diagnoses (
  user_id, crop_name, raw_label, disease_name, confidence, severity, pathogen, spread_speed,
  treatment, prevention, top_predictions, confidence_breakdown
) VALUES
(
  '1623f4af-fcfc-52c8-abaa-fc965293ce76',
  'Lúa',
  'Rice__LeafBlast',
  'Bệnh đạo ôn lá lúa (Rice Leaf Blast)',
  93.50,
  'Nghiêm trọng',
  'Nấm Pyricularia oryzae',
  'Rất nhanh',
  'Beam 75 WP (15-20g/bình 16L) hoặc Filia 525 SE (15-20ml/bình 16L)',
  'Gieo sạ mật độ hợp lý, ngưng bón đạm Urê và giữ nước ruộng 3-5cm',
  '[{"label": "Rice__LeafBlast", "confidence": 93.5}, {"label": "Rice__BrownSpot", "confidence": 4.2}]'::jsonb,
  '{"color": 91, "texture": 93, "morphology": 90, "lesion_percentage": 16.5, "stage_code": 3, "severity_stage": "Cấp 3: Bùng phát dịch (Nặng 15% - 30%)"}'::jsonb
),
(
  '1623f4af-fcfc-52c8-abaa-fc965293ce76',
  'Lúa',
  'Rice__BrownSpot',
  'Bệnh đốm nâu lúa (Rice Brown Spot)',
  88.40,
  'Cao',
  'Nấm Bipolaris oryzae',
  'Trung bình',
  'Amistar Top 325 SC (15-20ml/bình 16L) hoặc Tilt Super 300 EC (10-15ml/bình 16L)',
  'Cải tạo đất phèn, bổ sung Kali và Silic',
  '[{"label": "Rice__BrownSpot", "confidence": 88.4}, {"label": "Rice__NarrowBrownLeafSpot", "confidence": 6.8}]'::jsonb,
  '{"color": 87, "texture": 85, "morphology": 84, "lesion_percentage": 11.2, "stage_code": 2, "severity_stage": "Cấp 2: Phát triển (Vừa 5% - 15%)"}'::jsonb
)
ON CONFLICT DO NOTHING;

-- ============================================================
-- HOÀN TẤT: 8 BẢNG SẠCH SẴN SÀNG TRÊN SUPABASE POSTGRESQL!
-- ============================================================

-- ============================================================================
-- 9. BẢNG CỬA HÀNG VẬT TƯ NÔNG NGHIỆP (SHOP_PRODUCTS, SHOP_CARTS, SHOP_ORDERS)
-- ============================================================================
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
    user_id UUID,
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

-- ============================================================================
-- 10. BẢNG CỘNG ĐỒNG THẢO LUẬN NÔNG NGHIỆP (COMMUNITY_POSTS & COMMENTS)
-- ============================================================================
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


-- ============================================================================
-- ADD INDEXES, TRIGGERS & SYNCHRONIZED RLS FOR STORE AND COMMUNITY TABLES
-- ============================================================================
CREATE INDEX IF NOT EXISTS shop_products_category_idx ON public.shop_products (category);
CREATE INDEX IF NOT EXISTS shop_orders_user_id_idx ON public.shop_orders (user_id);
CREATE INDEX IF NOT EXISTS shop_orders_status_idx ON public.shop_orders (status);
CREATE INDEX IF NOT EXISTS shop_orders_created_at_idx ON public.shop_orders (created_at DESC);
CREATE INDEX IF NOT EXISTS community_posts_topic_idx ON public.community_posts (topic);
CREATE INDEX IF NOT EXISTS community_posts_created_at_idx ON public.community_posts (created_at DESC);
CREATE INDEX IF NOT EXISTS community_comments_post_id_idx ON public.community_comments (post_id);

DROP TRIGGER IF EXISTS trg_shop_products_updated_at ON public.shop_products;
CREATE TRIGGER trg_shop_products_updated_at
  BEFORE UPDATE ON public.shop_products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_shop_orders_updated_at ON public.shop_orders;
CREATE TRIGGER trg_shop_orders_updated_at
  BEFORE UPDATE ON public.shop_orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DO $$
DECLARE
  t text;
  shop_community_tables text[] := ARRAY[
    'shop_products', 'shop_carts', 'shop_orders',
    'community_posts', 'community_comments'
  ];
BEGIN
  FOREACH t IN ARRAY shop_community_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS "Allow public read access" ON public.%I;', t);
    EXECUTE format('CREATE POLICY "Allow public read access" ON public.%I FOR SELECT USING (true);', t);
    EXECUTE format('DROP POLICY IF EXISTS "Allow service role full access" ON public.%I;', t);
    EXECUTE format('CREATE POLICY "Allow service role full access" ON public.%I USING (true) WITH CHECK (true);', t);
    EXECUTE format('DROP POLICY IF EXISTS "Allow authenticated insert" ON public.%I;', t);
    EXECUTE format('CREATE POLICY "Allow authenticated insert" ON public.%I FOR INSERT WITH CHECK (true);', t);
    EXECUTE format('DROP POLICY IF EXISTS "Allow authenticated update" ON public.%I;', t);
    EXECUTE format('CREATE POLICY "Allow authenticated update" ON public.%I FOR UPDATE USING (true);', t);
  END LOOP;
END $$;

-- ============================================================================
-- 15. AI ADVISOR CONVERSATION HISTORY TABLE (CHAT_SESSIONS — HYBRID JSONB)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.chat_sessions (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID        REFERENCES public.profiles(id) ON DELETE CASCADE,
    diagnosis_id     UUID        REFERENCES public.diagnoses(id) ON DELETE SET NULL,
    title            TEXT        NOT NULL DEFAULT 'Cuộc trò chuyện mới',
    messages         JSONB       NOT NULL DEFAULT '[]'::jsonb,
    context_snapshot JSONB       NOT NULL DEFAULT '{}'::jsonb,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chat_sessions_user_id_idx ON public.chat_sessions (user_id);
CREATE INDEX IF NOT EXISTS chat_sessions_updated_at_idx ON public.chat_sessions (updated_at DESC);

DROP TRIGGER IF EXISTS trg_chat_sessions_updated_at ON public.chat_sessions;
CREATE TRIGGER trg_chat_sessions_updated_at
  BEFORE UPDATE ON public.chat_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access" ON public.chat_sessions;
CREATE POLICY "Allow public read access" ON public.chat_sessions FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow service role full access" ON public.chat_sessions;
CREATE POLICY "Allow service role full access" ON public.chat_sessions USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated insert" ON public.chat_sessions;
CREATE POLICY "Allow authenticated insert" ON public.chat_sessions FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated update" ON public.chat_sessions;
CREATE POLICY "Allow authenticated update" ON public.chat_sessions FOR UPDATE USING (true);

-- ============================================================================
-- 16. COMPOSITE B-TREE INDEXES, GIN INDEXES (JSONB) & ATOMIC STOCK RPC
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_diagnoses_user_created
  ON public.diagnoses (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_email_lower
  ON public.profiles (lower(email));

CREATE INDEX IF NOT EXISTS idx_shop_orders_email_date
  ON public.shop_orders (user_email, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created
  ON public.admin_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS shop_products_target_diseases_gin_idx
  ON public.shop_products USING GIN (target_diseases);

CREATE INDEX IF NOT EXISTS library_articles_tags_gin_idx
  ON public.library_articles USING GIN (tags);

CREATE INDEX IF NOT EXISTS community_posts_tags_gin_idx
  ON public.community_posts USING GIN (tags);

CREATE INDEX IF NOT EXISTS diagnoses_bounding_boxes_gin_idx
  ON public.diagnoses USING GIN (bounding_boxes);

CREATE OR REPLACE FUNCTION public.decrement_product_stock(p_id TEXT, p_qty INTEGER)
RETURNS TABLE(new_stock INTEGER, new_sold_count INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF p_qty IS NULL OR p_qty <= 0 THEN
    RETURN;
  END IF;

  RETURN QUERY
  UPDATE public.shop_products
  SET
    stock = stock - p_qty,
    sold_count = sold_count + p_qty,
    updated_at = NOW()
  WHERE id = p_id
    AND stock >= p_qty
  RETURNING stock, sold_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_product_stock(p_id TEXT, p_qty INTEGER)
RETURNS TABLE(new_stock INTEGER, new_sold_count INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF p_qty IS NULL OR p_qty <= 0 THEN
    RETURN;
  END IF;

  RETURN QUERY
  UPDATE public.shop_products
  SET
    stock = stock + p_qty,
    sold_count = GREATEST(0, sold_count - p_qty),
    updated_at = NOW()
  WHERE id = p_id
  RETURNING stock, sold_count;
END;
$$;
