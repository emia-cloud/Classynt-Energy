function extractAlibabaProduct() {
  function normUrl(u) {
    if (!u) return '';
    u = u.trim();
    if (u.indexOf('//') === 0) u = 'https:' + u;
    u = u.replace(/_\d{2,3}x\d{2,3}(?:q\d+)?\.(jpg|jpeg|png|webp)(\?.*)?$/i, '.$1');
    return u;
  }
  function isGoodImg(u) {
    if (!u || !/^https?:\/\//i.test(u)) return false;
    if (/(logo|icon|badge|avatar|sprite|payment|1x1|svg|gif$)/i.test(u)) return false;
    return true;
  }

  var titleEl = document.querySelector(
    'h1, .module_title h1, .product-title-container h1, [data-testid="product-title"]'
  );
  var rawTitle = titleEl
    ? titleEl.innerText.trim()
    : (document.title || '').replace(/\s*[-|].*Alibaba.*/i, '').trim();

  var priceMatch = document.body.innerText.match(/(?:US\$|\$)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
  var priceUsd = priceMatch ? parseFloat(priceMatch[1].replace(/,/g, '')) : 0;

  var supplierEl = document.querySelector(
    '.company-name, .company-name-container a, [class*="company-name"] a, [data-testid="company-name"]'
  );
  var supplierName = supplierEl ? supplierEl.innerText.trim() : '';

  var skuMatch = location.pathname.match(/(\d{8,16})\.html/);
  var supplierSku = skuMatch ? skuMatch[1] : '';

  var gallery = [];
  var seenG = {};
  document
    .querySelectorAll(
      '.main-image-container img, .detail-gallery-turn-wrapper img, [class*="module_productImage"] img, [class*="image-view"] img, [class*="slider"] img'
    )
    .forEach(function (img) {
      var u = normUrl(img.getAttribute('data-src') || img.currentSrc || img.src);
      if (isGoodImg(u) && !seenG[u]) {
        seenG[u] = 1;
        gallery.push(u);
      }
    });

  var descImgs = [];
  var seenD = {};
  var descContainers = document.querySelectorAll(
    '#J-rich-text-description, .richtext-detail, .detail-decorate-json-renderer-container, [data-module="detailDescription"], [class*="description"], [id*="description"]'
  );
  descContainers.forEach(function (box) {
    box.querySelectorAll('img').forEach(function (img) {
      var u = normUrl(
        img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || img.currentSrc || img.src
      );
      if (isGoodImg(u) && !seenD[u] && !seenG[u]) {
        seenD[u] = 1;
        descImgs.push(u);
      }
    });
  });

  if (gallery.length === 0) {
    document.querySelectorAll('meta[property="og:image"]').forEach(function (m) {
      var u = normUrl(m.content);
      if (isGoodImg(u) && !seenG[u]) {
        seenG[u] = 1;
        gallery.push(u);
      }
    });
  }

  var specs = [];
  var seenS = {};
  document
    .querySelectorAll(
      '.attribute-item, [class*="attr-item"], [class*="specification"] tr, [class*="do-entry-item"]'
    )
    .forEach(function (row) {
      var k = '';
      var v = '';
      var cells = row.querySelectorAll(
        'td, th, .left, .right, [class*="key"], [class*="value"], .do-entry-item-val'
      );
      if (cells.length >= 2) {
        k = cells[0].innerText.trim();
        v = cells[1].innerText.trim();
      } else {
        var parts = (row.innerText || '').split(/[:\n]/);
        if (parts.length >= 2) {
          k = parts[0].trim();
          v = parts.slice(1).join(' ').trim();
        }
      }
      if (k && v && k.length < 50 && v.length < 120 && !seenS[k]) {
        seenS[k] = 1;
        specs.push({ label: k, value: v });
      }
    });

  var weightKg = 0;
  for (var i = 0; i < specs.length; i++) {
    if (/weight/i.test(specs[i].label)) {
      var wm = specs[i].value.match(/(\d+(?:\.\d+)?)\s*(kg|g)/i);
      if (wm) {
        weightKg = wm[2].toLowerCase() === 'g' ? parseFloat(wm[1]) / 1000 : parseFloat(wm[1]);
        break;
      }
    }
  }

  var variants = [];
  var seenV = {};
  document
    .querySelectorAll('[class*="sku-item"] button, [class*="sku-item"] span, [class*="prop-item"]')
    .forEach(function (el) {
      var t = (el.innerText || '').trim();
      if (t && t.length < 40 && !seenV[t]) {
        seenV[t] = 1;
        variants.push({ label: t });
      }
    });

  return {
    sourceUrl: location.href.split('#')[0],
    supplierName: supplierName,
    rawTitle: rawTitle,
    priceUsd: priceUsd,
    supplierSku: supplierSku,
    weightKg: weightKg,
    images: gallery.slice(0, 12),
    descriptionImages: descImgs.slice(0, 20),
    descriptionText: '',
    specs: specs.slice(0, 18),
    variants: variants.slice(0, 12),
  };
}

async function captureFromActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) throw new Error('No active browser tab found.');
  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: extractAlibabaProduct,
  });
  const payload = results && results[0] && results[0].result;
  if (!payload || !payload.rawTitle) {
    throw new Error('Open a product page on Alibaba first.');
  }
  return payload;
}

document.getElementById('send').addEventListener('click', async () => {
  const status = document.getElementById('status');
  status.textContent = 'Reading product page...';
  try {
    const data = await captureFromActiveTab();
    const portal =
      document.getElementById('portal').value.trim().replace(/\/$/, '') ||
      'https://energy.classynt.com/admin';
    const json = JSON.stringify(data);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const encoded = encodeURIComponent(btoa(bin));
    chrome.tabs.create({ url: portal + '#alibaba-import=' + encoded });
    status.textContent = 'Sent! Opening your Staff Portal...';
  } catch (err) {
    status.textContent = err.message || 'Could not capture product.';
  }
});

document.getElementById('copy').addEventListener('click', async () => {
  const status = document.getElementById('status');
  try {
    const data = await captureFromActiveTab();
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    status.textContent = 'Copied! Paste into Staff Portal → Alibaba Importer.';
  } catch (err) {
    status.textContent = err.message || 'Copy failed.';
  }
});
