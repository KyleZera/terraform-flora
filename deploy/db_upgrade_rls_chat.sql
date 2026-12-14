-- ============================================================================
-- AgriTech OS — Database Upgrade:
--   Detail 1: Synchronized Indexes, Triggers & RLS for 5 Store/Community Tables
--   Detail 3: Hybrid Relational + JSONB AI Advisor History Table (chat_sessions)
-- Run this script once in Supabase Dashboard -> SQL Editor
-- ============================================================================

-- Đảm bảo hàm Trigger tự cập nhật updated_at luôn tồn tại trước khi gắn Trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ── DETAIL 1: INDEXES, TRIGGERS & RLS FOR STORE & COMMUNITY TABLES ──────────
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

-- ── DETAIL 3: AI ADVISOR CONVERSATION HISTORY TABLE (CHAT_SESSIONS) ─────────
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
