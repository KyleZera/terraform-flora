const PRODUCT_IMAGE_RULES = [
  ['beam 75', '/products/beam-75-wp.webp'],
  ['filia 525', '/products/filia-525-se.webp'],
  ['fuan 40', '/products/fuan-40-ec.webp'],
  ['kasumin', '/products/kasumin-2-l.webp'],
  ['kasai', '/products/kasai-21-2-wp.webp'],
  ['kabim', '/products/kabim-30-wp.webp'],
  ['difusan', '/products/difusan-40-ec.webp'],
  ['starner', '/products/starner-20-wp.webp'],
  ['bion 50', '/products/bion-50-wg.webp'],
  ['sasumi', '/products/sasumi-70-wp.webp'],
  ['ditacin', '/products/ditacin-8-l.webp'],
  ['xanthomix', '/products/xanthomix-20-wp.webp'],
  ['tp - zep', '/products/tp-zep-18-ec.webp'],
  ['tp-zep', '/products/tp-zep-18-ec.webp'],
  ['carbenda', '/products/carbenda-50-sc.webp'],
  ['antracol', '/products/antracol-70-wp.webp'],
  ['tilt super', '/products/tilt-super-300-ec.webp'],
  ['amistar top', '/products/amistar-top-325-sc.webp'],
  ['nevo 330', '/products/nevo-330-ec.webp'],
  ['anvil 5', '/products/anvil-5-sc.webp'],
  ['bemyl', '/products/bemyl-50-wp.webp'],
  ['benomyl', '/products/bemyl-50-wp.webp'],
  ['bavistin', '/products/bavistin-50-fl.webp'],
  ['validacin', '/products/validacin-5-l.webp'],
  ['ofatox', '/products/ofatox-400-wp.webp'],
  ['sherzol', '/products/sherzol-205-ec.webp'],
  ['nativo', '/products/nativo-750-wg.webp'],
  ['ridomil', '/products/ridomil-gold-68-wg.webp'],
  ['betakill', '/products/betakill-150-sc.webp'],
  ['tiktot', '/products/tiktot-60-ec.webp'],
  ['topzaza', '/products/topzaza-9-se.webp'],
  ['envitein', '/products/envitein-50-sc.webp'],
  ['envio', '/products/envio-250-sc.webp'],
  ['ortiva', '/products/ortiva-600-sc.webp'],
  ['azosaic', '/products/azosaic-16ml.webp'],
  ['phytocide', '/products/phytocide-50-wp.webp'],
  ['thalonil', '/products/thalonil-75-wp.webp'],
  ['anti xo', '/products/anti-xo-200-wp.webp'],
  ['score 250', '/products/score-250-ec.webp'],
  ['norshield', '/products/norshield-86-2-wg.webp'],
  ['agrilife', '/products/agrilife-100-sl.webp'],
  // Thuốc đặc trị Táo (7)
  ['rally 40', '/products/rally-40-wsp.webp'],
  ['topsin m', '/products/topsin-m-70-wp.webp'],
  ['cabrio top', '/products/cabrio-top-600-wg.webp'],
  ['carbio top', '/products/cabrio-top-600-wg.webp'],
  ['manozeb', '/products/manozeb-80-wp.webp'],
  ['champion 57.6', '/products/champion-57-6-dp.webp'],
  ['imunox', '/products/imunox.webp'],
  ['eagle 20', '/products/eagle-20-ew.webp'],
  // Thuốc đặc trị Nho (10 mới; Nativo & Norshield đã có ở trên)
  ['folicur', '/products/folicur-250-ew.webp'],
  ['coc 85', '/products/coc-85.webp'],
  ['byphan', '/products/byphan-800-wp.webp'],
  ['aliette', '/products/aliette-800-wg.webp'],
  ['merpan', '/products/merpan-80-wdg.webp'],
  ['phos-f', '/products/phos-f-80-wp.webp'],
  ['phos f', '/products/phos-f-80-wp.webp'],
  ['kocide', '/products/kocide-53-8-df.webp'],
  ['nano đồng', '/products/nano-dong.webp'],
  ['nano dong', '/products/nano-dong.webp'],
  ['champion 77', '/products/champion-77-wp.webp'],
  ['dithane', '/products/dithane-m-45-80-wp.webp'],
  ['st25', '/products/st25-seed.webp'],
  ['om18', '/products/om18-seed.webp'],
  ['npk 20-20-15', '/products/npk-20-20-15.webp'],
  ['kali-silic', '/products/kali-silic-500ml.webp'],
  ['bình phun điện', '/products/sprayer-16l.webp'],
];

export const SUPABASE_PRODUCTS_BUCKET_URL =
  'https://woargvmmkflweyyxgdos.supabase.co/storage/v1/object/public/products';

export function resolveLocalPesticideImage(name = '', existingUrl = '') {
  const existing = String(existingUrl || '');
  if (existing.includes('/products/')) {
    const filename = existing.split('/products/').pop().split('?')[0].replace(/^\/+/, '');
    if (filename) return `/products/${filename}`;
  }
  const low = String(name || '').toLowerCase();
  for (const [kw, url] of PRODUCT_IMAGE_RULES) {
    if (low.includes(kw)) return url;
  }
  return '';
}

export function resolvePesticideImage(name = '', existingUrl = '') {
  if (existingUrl) return existingUrl;
  const localUrl = resolveLocalPesticideImage(name, '');
  if (!localUrl) return '';
  const filename = localUrl.split('/products/').pop();
  return filename ? `${SUPABASE_PRODUCTS_BUCKET_URL}/${filename}` : localUrl;
}

export function handleProductImageError(event, name = '') {
  const img = event?.currentTarget;
  if (!img || img.dataset.fallbackApplied === '1') return;
  const fallback = resolveLocalPesticideImage(name, img.getAttribute('src') || '');
  if (fallback && !img.src.endsWith(fallback)) {
    img.dataset.fallbackApplied = '1';
    img.src = fallback;
  }
}
