// generate-product-pages.js
// Makes one real page per active product (photo, price, details, Buy button) that Google can read,
// a page listing all products, and sitemap.xml. Runs from GitHub Actions every 6 hours.
const SUPABASE_URL = 'https://fghhbmdgelnpirysbusl.supabase.co';
const SUPABASE_KEY = 'sb_publishable_nuTN31ISqVeDBFDrCiWf-g_MQWA4Fs4';
const SITE_URL = 'https://graspion.in';
const GA_ID = 'G-DTK5XRHFL6';
const COLUMNS = 'id,name,brand,sku,mpn,gtin,price,old_price,stock,short_description,long_description,features,product_detail,image_data,additional_images,condition,is_preorder,category_id';

const fs = require('fs');
const path = require('path');

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function inr(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
function jsonLd(o) { return '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>\n'; }
function cutAtWord(s, max) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  return s.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[\s,.;:–-]+$/, '') + '…';
}
function pageUrl(p) { return SITE_URL + '/products/' + p.id + '.html'; }
function isWebPhoto(u) { return typeof u === 'string' && /^https?:\/\//.test(u); }
function small(u, w) { return 'https://wsrv.nl/?url=' + encodeURIComponent(u) + '&w=' + w + '&we&output=webp&q=80'; }
function lines(p) { return String(p.features || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); }

// Title = the product's own name. No "25% Off" in it: that goes out of date when the price changes.
function titleOf(p) {
  const withBuy = p.name + ' – Buy Online | Graspion';
  return withBuy.length <= 70 ? withBuy : p.name + ' | Graspion';
}
function descriptionOf(p) {
  const first = String(p.short_description || p.name).trim().replace(/[.\s]+$/, '');
  const f = lines(p).filter(function (x) { return !/^Works in place of/i.test(x); }).join('. ');
  return cutAtWord(first + '. ' + (f ? f + '. ' : '') + 'Buy online at Graspion.', 158);
}

const CSS = 'body{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#f5f3fc;color:#1e1b3a;line-height:1.55}' +
  'a{color:#5b21b6}header{background:#fff;border-bottom:1px solid #e7e3f4}.w{max-width:960px;margin:0 auto;padding:14px 16px}' +
  'header .w{display:flex;justify-content:space-between;align-items:center}.logo{font-size:22px;font-weight:800;text-decoration:none;color:#6d28d9}' +
  '.crumb{font-size:13px;color:#5b5675}.card{background:#fff;border-radius:16px;padding:18px;margin-bottom:16px}' +
  '.top{display:grid;gap:18px}.pic{display:flex;align-items:center;justify-content:center;min-height:220px}.pic img{max-width:100%;max-height:360px;height:auto;object-fit:contain}' +
  'h1{font-size:22px;line-height:1.3;margin:0 0 8px}h2{font-size:17px;margin:0 0 10px}.price{font-size:26px;font-weight:800}.old{color:#6b6785;font-size:16px;margin-left:8px}' +
  '.ok{color:#166534;font-weight:700}.no{color:#b91c1c;font-weight:700}.btn{display:block;text-align:center;background:#5b21b6;color:#fff;text-decoration:none;font-weight:700;padding:14px;border-radius:12px;margin-top:14px}' +
  'ul{margin:0;padding-left:20px}table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:9px 6px;border-bottom:1px solid #eeebf7;vertical-align:top}th{width:42%;font-weight:600;color:#4b4668}' +
  '.links a{display:block;padding:10px 0;border-bottom:1px solid #eeebf7;text-decoration:none}.links span{color:#4b4668;white-space:nowrap}footer{font-size:13px;color:#5b5675}' +
  '@media(min-width:720px){.top{grid-template-columns:1fr 1fr}}';

function shell(o) {
  return '<!DOCTYPE html>\n<html lang="en-IN">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + esc(o.title) + '</title>\n' +
    '<meta name="description" content="' + esc(o.description) + '">\n' +
    '<meta name="robots" content="index,follow,max-image-preview:large">\n' +
    '<link rel="canonical" href="' + o.url + '">\n' +
    '<meta property="og:site_name" content="Graspion">\n' +
    '<meta property="og:title" content="' + esc(o.title) + '">\n' +
    '<meta property="og:description" content="' + esc(o.description) + '">\n' +
    '<meta property="og:type" content="' + (o.ogType || 'website') + '">\n' +
    '<meta property="og:url" content="' + o.url + '">\n' +
    '<meta property="og:image" content="' + esc(o.image || SITE_URL + '/icon-customer.png') + '">\n' +
    (o.ld || '') +
    '<link rel="icon" href="/icon-customer.png">\n<style>' + CSS + '</style>\n' +
    '<script async src="https://www.googletagmanager.com/gtag/js?id=' + GA_ID + '"></script>\n' +
    "<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','" + GA_ID + "');</script>\n" +
    '</head>\n<body>\n<header><div class="w"><a class="logo" href="/">Graspion</a><a href="/products/">All products</a></div></header>\n<main class="w">\n' +
    o.body + '</main>\n<footer><div class="w">© Grasp Infotech — Graspion · <a href="/policies.html#shipping">Shipping</a> · <a href="/policies.html#refund">Refunds</a> · <a href="/policies.html#contact">Contact</a></div></footer>\n</body>\n</html>\n';
}

function linkRow(p) {
  return '<a href="/products/' + p.id + '.html">' + esc(p.name) + ' <span>' + inr(p.price) + '</span></a>';
}

function stars(n) { const k = Math.round(Number(n)); return '★'.repeat(k) + '☆'.repeat(5 - k); }
function productPage(p, all, reviews) {
  const rv = reviews || [];
  const avg = rv.length ? Number((rv.reduce(function (t, x) { return t + Number(x.rating); }, 0) / rv.length).toFixed(1)) : 0;
  const url = pageUrl(p);
  const appUrl = '/?product=' + p.id;
  const inStock = Number(p.stock) > 0;
  const showOld = Number(p.old_price) > Number(p.price);
  const photos = [p.image_data].concat(Array.isArray(p.additional_images) ? p.additional_images : []).filter(isWebPhoto);
  const specs = (Array.isArray(p.product_detail) ? p.product_detail : []).filter(function (s) { return s && s.attribute_name && s.attribute_value; });
  const same = all.filter(function (x) { return x.id !== p.id && x.brand && x.brand === p.brand; });
  const i = all.indexOf(p);
  const near = same.filter(function (x) { return all.indexOf(x) > i; }).concat(same).filter(function (x, n, a) { return a.indexOf(x) === n; }).slice(0, 6);

  const product = {
    '@context': 'https://schema.org/', '@type': 'Product', name: p.name,
    description: p.long_description || p.short_description || p.name,
    image: photos.length ? photos : undefined, sku: p.sku || undefined, mpn: p.mpn || undefined, gtin: p.gtin || undefined,
    brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
    offers: {
      '@type': 'Offer', url: url, priceCurrency: 'INR', price: Number(p.price),
      availability: 'https://schema.org/' + (!inStock ? 'OutOfStock' : p.is_preorder ? 'PreOrder' : 'InStock'),
      itemCondition: !p.condition || p.condition === 'new' ? 'https://schema.org/NewCondition' : undefined,
    },
    // Only our own real buyers' ratings, the same ones shown on the page
    aggregateRating: rv.length ? { '@type': 'AggregateRating', ratingValue: avg, reviewCount: rv.length } : undefined,
    review: rv.length ? rv.filter(function (x) { return x.comment; }).slice(0, 10).map(function (x) {
      return { '@type': 'Review', author: { '@type': 'Person', name: x.customer_name || 'Customer' }, datePublished: String(x.created_at).slice(0, 10), reviewBody: x.comment, reviewRating: { '@type': 'Rating', ratingValue: Number(x.rating), bestRating: 5 } };
    }) : undefined,
  };
  const crumbs = {
    '@context': 'https://schema.org/', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Graspion', item: SITE_URL + '/' },
      { '@type': 'ListItem', position: 2, name: 'All products', item: SITE_URL + '/products/' },
      { '@type': 'ListItem', position: 3, name: p.name },
    ],
  };

  const body =
    '<p class="crumb"><a href="/">Graspion</a> › <a href="/products/">All products</a></p>\n' +
    '<div class="card top">' +
    (photos.length ? '<div class="pic"><img src="' + esc(small(photos[0], 600)) + '" onerror="this.onerror=null;this.src=\'' + esc(photos[0].replace(/'/g, '%27')) + '\'" alt="' + esc(p.name) + '"></div>' : '') +
    '<div><h1>' + esc(p.name) + '</h1>' +
    '<div><span class="price">' + inr(p.price) + '</span>' + (showOld ? '<del class="old">' + inr(p.old_price) + '</del>' : '') + '</div>' +
    (rv.length ? '<p><b>' + avg + ' ' + stars(avg) + '</b> ' + rv.length + (rv.length === 1 ? ' rating' : ' ratings') + '</p>' : '') +
    '<p class="' + (inStock ? 'ok">In stock' : 'no">Out of stock') + '</p>' +
    (p.short_description ? '<p>' + esc(p.short_description) + '</p>' : '') +
    '<a class="btn" href="' + appUrl + '">' + (!inStock ? 'See on Graspion' : p.is_preorder ? 'Book now' : 'Buy on Graspion') + '</a></div></div>\n' +
    (lines(p).length ? '<section class="card"><h2>Highlights</h2><ul>' + lines(p).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>\n' : '') +
    (p.long_description ? '<section class="card"><h2>About this product</h2><p>' + esc(p.long_description).replace(/\r?\n/g, '<br>') + '</p></section>\n' : '') +
    (specs.length ? '<section class="card"><h2>Specification</h2><table>' + specs.map(function (s) { return '<tr><th>' + esc(s.attribute_name) + '</th><td>' + esc(s.attribute_value) + '</td></tr>'; }).join('') + '</table></section>\n' : '') +
    (rv.length ? '<section class="card"><h2>Ratings from real buyers</h2>' + rv.slice(0, 20).map(function (x) { return '<p><b>' + stars(x.rating) + ' ' + esc(x.customer_name || 'Customer') + '</b> · ' + (x.source === 'shop' ? 'Bought at ' + esc(x.shop_name) + ' shop' : 'Verified buyer') + (x.comment ? '<br>' + esc(x.comment) : '') + '</p>'; }).join('') + '</section>\n' : '') +
    (near.length ? '<section class="card links"><h2>More from ' + esc(p.brand) + '</h2>' + near.map(linkRow).join('') + '</section>\n' : '');

  return shell({ title: titleOf(p), description: descriptionOf(p), url: url, ogType: 'product', image: photos[0], ld: jsonLd(product) + jsonLd(crumbs), body: body });
}

function listPage(all) {
  const groups = {};
  all.forEach(function (p) { const b = p.brand || 'More products'; (groups[b] = groups[b] || []).push(p); });
  const body = '<h1>All products on Graspion</h1>\n' + Object.keys(groups).sort().map(function (b) {
    return '<section class="card links"><h2>' + esc(b) + '</h2>' + groups[b].map(linkRow).join('') + '</section>\n';
  }).join('');
  return shell({ title: 'All Products – Printers, Toners, Groceries and More | Graspion', description: 'See every product on Graspion with its price: printers, toner cartridges, mustard oil and more from Indian sellers.', url: SITE_URL + '/products/', body: body });
}

async function fetchProducts() {
  let all = [];
  for (let from = 0; ; from += 500) {
    const res = await fetch(SUPABASE_URL + '/rest/v1/products?select=' + COLUMNS + '&status=eq.active&order=name.asc,id.asc&limit=500&offset=' + from, {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY },
    });
    if (!res.ok) throw new Error('Could not read products: ' + (await res.text()));
    const part = await res.json();
    all = all.concat(part);
    if (part.length < 500) return all;
  }
}

async function fetchReviews() {
  const by = {};
  for (let from = 0; ; from += 1000) {
    const res = await fetch(SUPABASE_URL + '/rest/v1/reviews?select=product_id,customer_name,rating,comment,created_at,source,shop_name&status=eq.approved&order=created_at.desc,id&limit=1000&offset=' + from, { headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY } });
    if (!res.ok) throw new Error('Could not read reviews: ' + (await res.text()));
    const part = await res.json();
    part.forEach(function (x) { (by[x.product_id] = by[x.product_id] || []).push(x); });
    if (part.length < 1000) return by;
  }
}

async function main() {
  const products = await fetchProducts();
  const reviews = await fetchReviews();
  // Safety: never wipe the pages because of an empty answer.
  if (!products.length) throw new Error('No active products came back. Nothing changed.');

  const outDir = path.join(__dirname, 'products');
  fs.mkdirSync(outDir, { recursive: true });
  products.forEach(function (p) { fs.writeFileSync(path.join(outDir, p.id + '.html'), productPage(p, products, reviews[p.id])); });
  fs.writeFileSync(path.join(outDir, 'index.html'), listPage(products));

  // Remove pages of products that are no longer on sale (only files named by a product id).
  const live = new Set(products.map(function (p) { return p.id + '.html'; }));
  let removed = 0;
  fs.readdirSync(outDir).forEach(function (f) {
    if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.html$/.test(f) && !live.has(f)) { fs.unlinkSync(path.join(outDir, f)); removed++; }
  });

  const urls = ['/', '/products/', '/sell.html', '/routix-book.html', '/routix-suraksha.html', '/policies.html'].map(function (u) { return SITE_URL + u; }).concat(products.map(pageUrl));
  fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(function (u) { return '<url><loc>' + u + '</loc></url>'; }).join('\n') + '\n</urlset>\n');
  console.log('Made ' + products.length + ' product pages, removed ' + removed + ' old ones, updated sitemap.xml');
}

main().catch(function (err) { console.error(err); process.exit(1); });
