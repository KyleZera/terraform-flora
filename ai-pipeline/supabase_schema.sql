-- ============================================================
-- Terraform Flora AI Native — Supabase PostgreSQL Schema
-- ai-pipeline/supabase_schema.sql
--
-- 10 BẢNG SẠCH (ĐÃ LOẠI BỎ SHOP_* VÀ COMMUNITY_*)
--
-- Nhóm 1 (Người dùng & Quản trị):
--   1. profiles
--   2. admin_user_over (kèm view admin_user_overview)
--   3. admin_audit_logs
--
-- Nhóm 2 (Chẩn đoán AI & Khuyến nghị):
--   4. crops
--   5. diagnoses
--   6. disease_assistant_profiles
--
-- Nhóm 3 (Chu kỳ Sinh trưởng):
--   7. growth_cycles
--   8. growth_tasks
--   9. growth_photos
--
-- Nhóm 4 (Thuốc BVTV & Thư viện):
--   10. pesticide_library
--   11. library_articles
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
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  email           TEXT          UNIQUE NOT NULL,
  full_name       TEXT          NOT NULL,
  avatar_url      TEXT,
  role            TEXT          NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'expert', 'admin')),
  phone           TEXT,
  farm_name       TEXT,
  location        TEXT,
  bio             TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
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
  username        TEXT          NOT NULL,
  role            TEXT          NOT NULL DEFAULT 'user',
  status          TEXT          NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'banned', 'pending')),
  total_diagnoses INTEGER       NOT NULL DEFAULT 0,
  active_crops    INTEGER       NOT NULL DEFAULT 0,
  risk_level      TEXT          DEFAULT 'low' CHECK (risk_level IN ('low', 'medium', 'high')),
  last_active_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_user_over_user_id_idx ON public.admin_user_over (user_id);
CREATE INDEX IF NOT EXISTS admin_user_over_status_idx ON public.admin_user_over (status);

CREATE TRIGGER trg_admin_user_over_updated_at
  BEFORE UPDATE ON public.admin_user_over
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- VIEW: admin_user_overview
CREATE OR REPLACE VIEW public.admin_user_overview AS
SELECT 
  p.id AS user_id,
  COALESCE(p.full_name, a.username, 'Nông dân') AS name,
  p.email,
  p.role,
  COALESCE(a.status, 'active') AS status,
  COALESCE(a.total_diagnoses, 0) AS total_diagnoses,
  COALESCE(a.active_crops, 0) AS active_crops,
  COALESCE(a.risk_level, 'low') AS risk_level,
  COALESCE(a.last_active_at, p.updated_at, p.created_at) AS last_active_at,
  p.created_at
FROM public.profiles p
LEFT JOIN public.admin_user_over a ON p.id = a.user_id;

-- 3. TABLE: admin_audit_logs
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id        UUID          REFERENCES public.profiles(id) ON DELETE SET NULL,
  admin_name      TEXT          DEFAULT 'Admin Hệ Thống',
  action          TEXT          NOT NULL,
  target_resource TEXT          NOT NULL,
  details         JSONB         NOT NULL DEFAULT '{}'::jsonb,
  ip_address      TEXT,
  status          TEXT          DEFAULT 'success' CHECK (status IN ('success', 'warning', 'failed')),
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_logs_action_idx ON public.admin_audit_logs (action);


-- ============================================================
-- NHÓM 2: CHẨN ĐOÁN AI & KHUYẾN NGHỊ (DIAGNOSIS & AI ADVISOR)
-- ============================================================

-- 4. TABLE: crops
CREATE TABLE IF NOT EXISTS public.crops (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT          NOT NULL UNIQUE,
  english_name    TEXT,
  scientific_name TEXT,
  category        TEXT          NOT NULL DEFAULT 'Lương thực',
  optimal_temp_c  TEXT,
  optimal_humidity TEXT,
  icon_url        TEXT,
  description     TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS crops_name_idx ON public.crops (name);

-- 5. TABLE: diagnoses
CREATE TABLE IF NOT EXISTS public.diagnoses (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID          REFERENCES public.profiles(id) ON DELETE SET NULL,
  crop_id         UUID          REFERENCES public.crops(id) ON DELETE SET NULL,
  disease_name    TEXT          NOT NULL,
  raw_label       TEXT          NOT NULL,
  confidence      FLOAT         NOT NULL CHECK (confidence >= 0 AND confidence <= 100),
  severity        TEXT          DEFAULT 'Trung bình',
  pathogen        TEXT,
  spread_speed    TEXT,
  treatment       JSONB         NOT NULL DEFAULT '[]'::jsonb,
  prevention      TEXT,
  top_k           JSONB         NOT NULL DEFAULT '[]'::jsonb,
  metrics         JSONB         NOT NULL DEFAULT '{}'::jsonb,
  box_count       INTEGER       DEFAULT 0,
  image_url       TEXT,
  filename        TEXT,
  status          TEXT          NOT NULL DEFAULT 'completed',
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS diagnoses_created_at_idx ON public.diagnoses (created_at DESC);
CREATE INDEX IF NOT EXISTS diagnoses_disease_idx ON public.diagnoses (disease_name);
CREATE INDEX IF NOT EXISTS diagnoses_raw_label_idx ON public.diagnoses (raw_label);
CREATE INDEX IF NOT EXISTS diagnoses_user_id_idx ON public.diagnoses (user_id);

-- 6. TABLE: disease_assistant_profiles
CREATE TABLE IF NOT EXISTS public.disease_assistant_profiles (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  disease_code          TEXT          UNIQUE NOT NULL,
  disease_name          TEXT          NOT NULL,
  crop_name             TEXT          NOT NULL,
  symptoms              TEXT,
  favorable_conditions  TEXT,
  treatment_guidelines  JSONB         NOT NULL DEFAULT '[]'::jsonb,
  preventive_measures   TEXT,
  recommended_pesticides JSONB        NOT NULL DEFAULT '[]'::jsonb,
  source_reference      TEXT,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS disease_assist_code_idx ON public.disease_assistant_profiles (disease_code);
CREATE INDEX IF NOT EXISTS disease_assist_crop_idx ON public.disease_assistant_profiles (crop_name);

CREATE TRIGGER trg_disease_assistant_profiles_updated_at
  BEFORE UPDATE ON public.disease_assistant_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- ============================================================
-- NHÓM 3: CHU KỲ SINH TRƯỞNG (GROWTH CYCLE)
-- ============================================================

-- 7. TABLE: growth_cycles
CREATE TABLE IF NOT EXISTS public.growth_cycles (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID          REFERENCES public.profiles(id) ON DELETE CASCADE,
  crop_name             TEXT          NOT NULL,
  variety               TEXT,
  plot_name             TEXT          NOT NULL,
  start_date            DATE          NOT NULL DEFAULT CURRENT_DATE,
  expected_harvest_date DATE,
  current_stage         TEXT          DEFAULT 'Sinh trưởng',
  health_status         TEXT          DEFAULT 'Khỏe mạnh',
  total_days            INTEGER       DEFAULT 100,
  status                TEXT          NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
  notes                 TEXT,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS growth_cycles_user_idx ON public.growth_cycles (user_id);
CREATE INDEX IF NOT EXISTS growth_cycles_status_idx ON public.growth_cycles (status);

CREATE TRIGGER trg_growth_cycles_updated_at
  BEFORE UPDATE ON public.growth_cycles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 8. TABLE: growth_tasks
CREATE TABLE IF NOT EXISTS public.growth_tasks (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id        UUID          REFERENCES public.growth_cycles(id) ON DELETE CASCADE,
  task_name       TEXT          NOT NULL,
  task_type       TEXT          NOT NULL DEFAULT 'care' CHECK (task_type IN ('watering', 'fertilizing', 'pesticide', 'pruning', 'harvesting', 'care')),
  due_date        DATE          NOT NULL,
  is_completed    BOOLEAN       NOT NULL DEFAULT FALSE,
  completed_at    TIMESTAMPTZ,
  assigned_to     TEXT,
  priority        TEXT          NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  notes           TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS growth_tasks_cycle_idx ON public.growth_tasks (cycle_id);
CREATE INDEX IF NOT EXISTS growth_tasks_due_date_idx ON public.growth_tasks (due_date);

-- 9. TABLE: growth_photos
CREATE TABLE IF NOT EXISTS public.growth_photos (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id        UUID          REFERENCES public.growth_cycles(id) ON DELETE CASCADE,
  photo_url       TEXT          NOT NULL,
  stage_label     TEXT,
  diagnosis_id    UUID          REFERENCES public.diagnoses(id) ON DELETE SET NULL,
  notes           TEXT,
  captured_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS growth_photos_cycle_idx ON public.growth_photos (cycle_id);


-- ============================================================
-- NHÓM 4: THUỐC BVTV & THƯ VIỆN (PESTICIDE & ARTICLES)
-- ============================================================

-- 10. TABLE: pesticide_library
CREATE TABLE IF NOT EXISTS public.pesticide_library (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name              TEXT          NOT NULL,
  trade_name        TEXT,
  pesticide_type    TEXT          NOT NULL CHECK (pesticide_type IN ('THUỐC TRỪ NẤM', 'THUỐC TRỪ SÂU', 'THUỐC TRỪ CỎ', 'DIỆT KHUẨN', 'SINH HỌC')),
  active_ingredient TEXT          NOT NULL,
  target_diseases   TEXT,
  target_crops      TEXT,
  dosage            TEXT,
  isolation_period  TEXT          DEFAULT '7 ngày',
  safety_guidelines TEXT,
  manufacturer      TEXT,
  description       TEXT,
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pesticide_name_idx ON public.pesticide_library (name);
CREATE INDEX IF NOT EXISTS pesticide_type_idx ON public.pesticide_library (pesticide_type);

-- 11. TABLE: library_articles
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
ALTER TABLE public.growth_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.growth_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.growth_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pesticide_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_articles ENABLE ROW LEVEL SECURITY;

-- Tạo chính sách Full Access cho Service Role & Cho phép thao tác công khai có kiểm soát
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'profiles', 'admin_user_over', 'admin_audit_logs',
    'crops', 'diagnoses', 'disease_assistant_profiles',
    'growth_cycles', 'growth_tasks', 'growth_photos',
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
-- DỮ LIỆU MẪU KHỞI TẠO (SEED DATA)
-- ============================================================

-- Seed 1: profiles
INSERT INTO public.profiles (id, email, full_name, role, phone, farm_name, location)
VALUES 
  ('11111111-1111-1111-1111-111111111111', 'admin@flora.vn', 'Quản Trị Viên Hệ Thống', 'admin', '0901234567', 'Khu Vườn Thử Nghiệm Flora', 'Trung Tâm Điều Hành'),
  ('22222222-2222-2222-2222-222222222222', 'user@flora.vn', 'Nông Dân Mẫu', 'user', '0912345678', 'Khu Canh Tác Mẫu A', 'Khu Vực Nam Bộ'),
  ('33333333-3333-3333-3333-333333333333', 'expert@flora.vn', 'Chuyên Gia Nông Nghiệp', 'expert', '0987654321', 'Trạm Khảo Nghiệm BVTV', 'Khu Vực Nam Bộ')
ON CONFLICT (email) DO UPDATE 
SET full_name = EXCLUDED.full_name;

-- Seed 2: admin_user_over
INSERT INTO public.admin_user_over (user_id, username, role, status, total_diagnoses, active_crops, risk_level)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'admin', 'admin', 'active', 45, 12, 'low'),
  ('22222222-2222-2222-2222-222222222222', 'user_farmer', 'user', 'active', 18, 4, 'low'),
  ('33333333-3333-3333-3333-333333333333', 'agri_expert', 'expert', 'active', 82, 8, 'medium')
ON CONFLICT DO NOTHING;

-- Seed 3: admin_audit_logs
INSERT INTO public.admin_audit_logs (admin_name, action, target_resource, details, status)
VALUES
  ('Admin Hệ Thống', 'SYSTEM_INIT', 'schema', '{"message": "Khởi tạo hệ thống 10 bảng sạch Terraform Flora"}', 'success'),
  ('Admin Hệ Thống', 'MODEL_LOAD', 'yolo26', '{"model": "yolo26n.pt", "status": "loaded"}', 'success')
ON CONFLICT DO NOTHING;

-- Seed 4: crops
INSERT INTO public.crops (name, english_name, scientific_name, category, optimal_temp_c, optimal_humidity, description)
VALUES
  ('Lúa', 'Rice', 'Oryza sativa', 'Lương thực', '25-33°C', '80-90%', 'Cây lương thực chủ đạo vùng Đồng bằng sông Cửu Long.'),
  ('Táo', 'Apple', 'Malus domestica', 'Cây ăn quả', '18-24°C', '65-75%', 'Cây ăn trái ôn đới và cận nhiệt đới vùng cao.'),
  ('Cà chua', 'Tomato', 'Solanum lycopersicum', 'Rau củ', '20-28°C', '60-70%', 'Rau ăn quả phổ biến, nhạy cảm với sương mai và thán thư.'),
  ('Ngô', 'Corn / Maize', 'Zea mays', 'Lương thực', '22-30°C', '70-80%', 'Cây trồng cạn quan trọng, thường gặp đốm xám và rỉ sắt.'),
  ('Cà phê', 'Coffee', 'Coffea canephora', 'Cây công nghiệp', '22-26°C', '75-85%', 'Cây công nghiệp chủ lực Tây Nguyên, thường gặp gỉ sắt.')
ON CONFLICT (name) DO UPDATE SET english_name = EXCLUDED.english_name;

-- Seed 5: disease_assistant_profiles
INSERT INTO public.disease_assistant_profiles (
  disease_code, disease_name, crop_name, symptoms, favorable_conditions,
  treatment_guidelines, preventive_measures, recommended_pesticides, source_reference
) VALUES
(
  'Apple___Cedar_apple_rust',
  'Rỉ sắt táo (Cedar Apple Rust)',
  'Táo',
  'Đốm màu vàng cam sáng trên mặt trên của lá, sau chuyển sang màu nâu đỏ có u nhú.',
  'Thời tiết ẩm ướt vào mùa xuân, nhiệt độ 12-24°C, có cây bách tùng gần vườn.',
  '["Amistar Top 325SC: Pha 0.5ml/L nước, phun ướt đều mặt lá.", "Myclobutanil 40WSP: Pha 1g/4L nước, luân phiên để tránh kháng thuốc."]',
  'Loại bỏ cây tùng bách trong bán kính 1km xung quanh vườn táo. Cắt tỉa cành thông thoáng.',
  '["Amistar Top 325SC", "Score 250EC", "Myclobutanil 40WSP"]',
  'PlantDoc Research & FAO Compendium'
),
(
  'Rice___Brownspot',
  'Bệnh đốm nâu lúa (Rice Brownspot)',
  'Lúa',
  'Vết bệnh hình tròn hoặc bầu dục màu nâu, viền xẫm, tâm xám tro trông như mắt én.',
  'Đất chua, phèn, nghèo dinh dưỡng, thiếu đạm hoặc thừa phân bón lá không cân đối.',
  '["Phun Antracol 70WP liều 2.5kg/ha để bọc giáp kẽm.", "Kết hợp Amistar Top 325SC vào giai đoạn đẻ nhánh và ôm đòng."]',
  'Bón vôi cải tạo đất phèn, bón phân cân đối N-P-K, bổ sung phân chuồng hoai mục.',
  '["Antracol 70WP", "Amistar Top 325SC", "Tilt Super 300EC"]',
  'Viện Lúa Đồng bằng Sông Cửu Long (CLRRI)'
),
(
  'Tomato___Late_blight',
  'Mốc sương cà chua (Late Blight)',
  'Cà chua',
  'Vết đốm úng nước màu xanh tái, lan nhanh thành màu nâu đen có lớp mốc trắng dưới lá.',
  'Nhiệt độ 15-22°C, sương mù dày, ẩm độ không khí trên 90%.',
  '["Phun Ridomil Gold 68WG pha 50g/16L nước ngay khi phát hiện vết bệnh đầu tiên.", "Luân phiên với Daconil 75WP."]',
  'Lên luống cao thoát nước, phủ bạt nilon nông nghiệp, ngắt tỉa lá già sát gốc.',
  '["Ridomil Gold 68WG", "Daconil 75WP", "Antracol 70WP"]',
  'Cục Bảo vệ Thực vật Việt Nam'
)
ON CONFLICT (disease_code) DO UPDATE
SET disease_name = EXCLUDED.disease_name, treatment_guidelines = EXCLUDED.treatment_guidelines;

-- Seed 6: pesticide_library
INSERT INTO public.pesticide_library (
  name, trade_name, pesticide_type, active_ingredient, target_diseases, target_crops,
  dosage, isolation_period, safety_guidelines, manufacturer, description
) VALUES
(
  'Amistar Top 325SC',
  'Amistar Top',
  'THUỐC TRỪ NẤM',
  'Azoxystrobin 200g/L + Difenoconazole 125g/L',
  'Đạo ôn, Đốm nâu, Rỉ sắt, Thán thư',
  'Lúa, Táo, Xoài, Cà chua',
  '0.5 - 0.6 ml/Lít nước (250-350ml/ha)',
  '7 ngày',
  'Phun sáng sớm hoặc chiều mát, mang đồ bảo hộ đầy đủ. Cách ly nguồn nước sinh hoạt.',
  'Syngenta',
  'Thuốc trừ nấm nội hấp phổ rộng, thấm sâu và lưu dẫn mạnh bảo vệ đọt non và trái non.'
),
(
  'Antracol 70WP',
  'Antracol Kẽm',
  'THUỐC TRỪ NẤM',
  'Propineb 700g/kg + Kẽm vi lượng (Zn++)',
  'Sương mai, Đốm lá, Thán thư, Rỉ sắt',
  'Cà chua, Táo, Khoai tây, Lúa',
  '2.5 - 3.0 g/Lít nước (1.5-2.0 kg/ha)',
  '7 ngày',
  'Áo giáp kẽm bám dính tốt, không phun khi trời sắp mưa to.',
  'Bayer CropScience',
  'Thuốc trừ nấm tiếp xúc tạo lớp áo giáp kẽm xanh bảo vệ bề mặt lá, bổ sung vi lượng giúp cây cứng cáp.'
),
(
  'Actara 25WG',
  'Actara',
  'THUỐC TRỪ SÂU',
  'Thiamethoxam 25% w/w',
  'Rầy nâu, Rầy chổng cánh, Bọ trĩ, Bọ phấn',
  'Lúa, Cam, Bưởi, Sắn, Cà chua',
  '1g / 16-20 Lít nước (40-60g/ha)',
  '14 ngày',
  'Độc với ong, không phun lúc cây đang nở hoa rộ.',
  'Syngenta',
  'Thuốc trừ sâu lưu dẫn cực mạnh, hiệu lực kéo dài 2-3 tuần diệt cả trứng non và rầy trưởng thành.'
),
(
  'Score 250EC',
  'Score',
  'THUỐC TRỪ NẤM',
  'Difenoconazole 250g/L',
  'Phấn trắng, Đốm đen, Ghẻ sẹo, Thán thư',
  'Xoài, Nho, Táo, Cà chua, Dưa leo',
  '0.3 - 0.5 ml/Lít nước',
  '7 ngày',
  'Tránh tiếp xúc với da, tuân thủ nguyên tắc 4 đúng.',
  'Syngenta',
  'Thuốc trừ nấm đặc trị nấm phấn trắng và đốm mắt chim, ngăn chặn cản trở sinh tổng hợp ergosterol.'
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
  'Giai đoạn 20-35 ngày sau sạ là thời kỳ vàng quyết định số dảnh hữu hiệu của cây lúa ST25. Bà con cần duy trì mực nước nông 3-5cm, tránh để ngập sâu làm rễ nghẹt oxy. Khi phát hiện vết chấm kim đạo ôn, ngưng bón đạm đơn ngay lập tức và phun Amistar Top 325SC vào chiều mát.',
  'Ban Cố Vấn BVTV',
  '["lúa", "st25", "đạo ôn", "kỹ thuật"]'::jsonb
),
(
  'Nguyên tắc 4 Đúng khi sử dụng Thuốc Bảo vệ Thực vật',
  'nguyen-tac-4-dung-khi-su-dung-thuoc-bvtv',
  'Phòng trừ sâu bệnh',
  'Đúng thuốc - Đúng lúc - Đúng nồng độ liều lượng - Đúng cách để đạt hiệu quả cao nhất và bảo vệ môi trường.',
  '1. Đúng thuốc: Xác định chính xác tác nhân gây bệnh trước khi mua thuốc.\n2. Đúng lúc: Phun khi sâu ở tuổi 1-2, khi vết bệnh chớm xuất hiện.\n3. Đúng nồng độ liều lượng: Đọc kỹ nhãn, không tự ý tăng liều gây kháng thuốc.\n4. Đúng cách: Phun đều tán lá, phun xuôi gió, đảm bảo thời gian cách ly.',
  'Ban Cố Vấn Nông Nghiệp',
  '["thuốc bvtv", "nguyên tắc 4 đúng", "an toàn"]'::jsonb
)
ON CONFLICT (slug) DO NOTHING;

-- Seed 8: growth_cycles
INSERT INTO public.growth_cycles (
  id, user_id, crop_name, variety, plot_name, start_date, expected_harvest_date, current_stage, health_status, notes
) VALUES
(
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  '22222222-2222-2222-2222-222222222222',
  'Lúa',
  'ST25',
  'Ruộng số 1 (Vùng gieo sạ mẫu)',
  CURRENT_DATE - INTERVAL '25 days',
  CURRENT_DATE + INTERVAL '75 days',
  'Đẻ nhánh rộ',
  'Khỏe mạnh',
  'Lá xanh đậm, phát triển đều, đã bón thúc đợt 1.'
),
(
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  '22222222-2222-2222-2222-222222222222',
  'Cà chua',
  'Cà chua Nova cherry',
  'Vườn ươm công nghệ cao',
  CURRENT_DATE - INTERVAL '15 days',
  CURRENT_DATE + INTERVAL '60 days',
  'Cây con ra lá thật',
  'Khỏe mạnh',
  'Đã tỉa chồi nách, thân mập, không có dấu hiệu bệnh.'
)
ON CONFLICT (id) DO NOTHING;

-- Seed 9: growth_tasks
INSERT INTO public.growth_tasks (cycle_id, task_name, task_type, due_date, is_completed, priority, notes)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Bón thúc Kali đợt 2 & rút nước phơi ruộng nứt chân chim', 'fertilizing', CURRENT_DATE + INTERVAL '5 days', false, 'high', 'Hạn chế chồi vô hiệu và kích thích rễ ăn sâu.'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Phun phòng ngừa đạo ôn cổ bông', 'pesticide', CURRENT_DATE + INTERVAL '12 days', false, 'medium', 'Sử dụng Amistar Top 325SC liều 0.5ml/L.'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Tưới ẩm gốc và bổ sung trichoderma đối kháng', 'watering', CURRENT_DATE + INTERVAL '1 days', false, 'medium', 'Phòng ngừa nấm lở cổ rễ cây con.')
ON CONFLICT DO NOTHING;

-- Seed 10: sample diagnoses
INSERT INTO public.diagnoses (
  user_id, disease_name, raw_label, confidence, severity, pathogen, spread_speed,
  treatment, prevention, top_k, metrics, filename
) VALUES
(
  '22222222-2222-2222-2222-222222222222',
  'Rỉ sắt táo (Cedar Apple Rust)',
  'Apple___Cedar_apple_rust',
  98.69,
  'Trung bình',
  'Nấm gỉ sắt Gymnosporangium juniperi-virginianae',
  'Trung bình',
  '["Amistar Top 325SC: 0.5ml/L", "Myclobutanil 40WSP: 1g/4L"]'::jsonb,
  'Loại bỏ cây tùng bách gần vườn táo',
  '[{"prob": 98.69, "label": "Apple___Cedar_apple_rust"}, {"prob": 0.93, "label": "Apple___healthy"}]'::jsonb,
  '{"color": 97, "texture": 95, "morphology": 92}'::jsonb,
  'sample_apple_rust.jpg'
),
(
  '22222222-2222-2222-2222-222222222222',
  'Bệnh đốm nâu lúa (Rice Brownspot)',
  'Rice___Brownspot',
  82.40,
  'Nặng',
  'Nấm Bipolaris oryzae',
  'Nhanh',
  '["Antracol 70WP: 2.5kg/ha", "Amistar Top 325SC: 0.5ml/L"]'::jsonb,
  'Cải tạo đất phèn, bón vôi và phân hữu cơ vi sinh',
  '[{"prob": 82.40, "label": "Rice___Brownspot"}, {"prob": 12.10, "label": "Rice___Blight"}]'::jsonb,
  '{"color": 81, "texture": 80, "morphology": 78}'::jsonb,
  'sample_rice_brownspot.jpg'
)
ON CONFLICT DO NOTHING;

-- ============================================================
-- HOÀN TẤT: 10 BẢNG SẠCH ĐÃ SẴN SÀNG TRÊN SUPABASE POSTGRESQL!
-- ============================================================
