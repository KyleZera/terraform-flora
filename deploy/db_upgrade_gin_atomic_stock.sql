-- ============================================================================
-- AGRITECH OS — DATABASE UPGRADE: JSONB GIN INDEXES & ATOMIC STOCK RPC
-- Chạy trực tiếp trên Supabase SQL Editor (an toàn, idempotent — chạy lại nhiều lần không lỗi)
-- ============================================================================

-- 0. Đảm bảo cột tags tồn tại trên cả 2 bảng (tránh lỗi 42703 nếu bảng tạo từ bản cũ)
ALTER TABLE public.library_articles
  ADD COLUMN IF NOT EXISTS tags JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.community_posts
  ADD COLUMN IF NOT EXISTS tags JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 1. GIN Indexes cho các cột JSONB (tối ưu truy vấn @>, ?, ?&, ?| khi mở rộng quy mô)
CREATE INDEX IF NOT EXISTS shop_products_target_diseases_gin_idx
  ON public.shop_products USING GIN (target_diseases);

CREATE INDEX IF NOT EXISTS library_articles_tags_gin_idx
  ON public.library_articles USING GIN (tags);

CREATE INDEX IF NOT EXISTS community_posts_tags_gin_idx
  ON public.community_posts USING GIN (tags);

CREATE INDEX IF NOT EXISTS diagnoses_bounding_boxes_gin_idx
  ON public.diagnoses USING GIN (bounding_boxes);

-- 2. Hàm trừ tồn kho nguyên tử (Atomic Decrement — chống Race Condition / Overselling)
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

-- 3. Hàm hoàn tồn kho nguyên tử (Atomic Increment — dùng khi hủy đơn hoặc rollback)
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
