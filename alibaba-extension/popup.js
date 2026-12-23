function extractAlibabaProduct() {
  function clean(s) {
    return (s || '').replace(/\s+/g, ' ').trim();
  }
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
    ? clean(titleEl.innerText)
    : clean((document.title || '').replace(/\s*[-|].*Alibaba.*/i, ''));

  var supplierEl = document.querySelector(
    '.company-name, .company-name-container a, [class*="company-name"] a, [class*="supplier-name"], [data-testid="company-name"]'
  );
  var supplierName = supplierEl ? clean(supplierEl.innerText) : '';

  var skuMatch = location.href.match(/(\d{8,16})\.html/);
  var supplierSku = skuMatch ? skuMatch[1] : '';

  var priceTiers = [];
  var seenP = {};
  var priceBoxes = document.querySelectorAll(
    '[class*="price-item"], [class*="price-range"], [class*="price-list"], [class*="ladder-price"], [class*="module_price"], [data-testid*="price"]'
  );
  priceBoxes.forEach(function (box) {
    var txt = clean(box.innerText);
    var pm = txt.match(/(?:US\$|\$)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
    if (!pm) return;
    var pVal = parseFloat(pm[1].replace(/,/g, ''));
    var qm = txt.match(
      /(?:≥|>=)?\s*[\d,]+(?:\s*[-–~]\s*[\d,]+)?\s*(?:pieces?|sets?|units?|pcs?|boxes?|pairs?|cartons?)/i
    );
    var qLabel = qm ? clean(qm[0]) : '';
    var key = pVal + '|' + qLabel;
    if (pVal > 0 && qLabel && !seenP[key] && priceTiers.length < 8) {
      seenP[key] = 1;
      priceTiers.push({ priceUsd: pVal, qtyLabel: qLabel });
    }
  });

  var pageText = document.body.innerText || '';
  var recIdx = pageText.search(/Other recommendations/i);
  var mainText = recIdx > 0 ? pageText.slice(0, recIdx) : pageText;
  var mainLines = mainText.split(/\r?\n/).map(clean).filter(Boolean);

  if (priceTiers.length === 0) {
    for (var pi = 0; pi < mainLines.length - 1; pi++) {
      var lpm = mainLines[pi].match(/^(?:US\$|\$)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)$/i);
      if (lpm && /(?:pieces?|sets?|units?|pcs?|boxes?|pairs?|cartons?|≥|>=)/i.test(mainLines[pi + 1])) {
        var pv = parseFloat(lpm[1].replace(/,/g, ''));
        var ql = mainLines[pi + 1];
        var pk = pv + '|' + ql;
        if (pv > 0 && !seenP[pk] && priceTiers.length < 8) {
          seenP[pk] = 1;
          priceTiers.push({ priceUsd: pv, qtyLabel: ql });
        }
      }
    }
  }

  var priceUsd = priceTiers.length > 0 ? priceTiers[0].priceUsd : 0;
  if (!priceUsd) {
    var pScope =
      document.querySelector(
        '[class*="module_price"], [class*="price-wrap"], [class*="product-price"], [class*="price-list"]'
      ) || null;
    var pTxt = pScope ? pScope.innerText : mainText.slice(0, 2500);
    var firstPm = pTxt.match(/(?:US\$|\$)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
    priceUsd = firstPm ? parseFloat(firstPm[1].replace(/,/g, '')) : 0;
  }

  var soldMatch = mainText.slice(0, 2500).match(/\b(\d[\d,]*\s*sold)\b/i);
  var soldCount = soldMatch ? clean(soldMatch[1]) : '';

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
  document
    .querySelectorAll(
      '#J-rich-text-description, .richtext-detail, .detail-decorate-json-renderer-container, [data-module="detailDescription"], [class*="description"], [id*="description"]'
    )
    .forEach(function (box) {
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
  function addSpec(k, v) {
    k = clean(k).replace(/[:：]+$/, '');
    v = clean(v);
    if (!k || !v || k.length > 52 || v.length > 160) return;
    var lk = k.toLowerCase();
    if (
      /^(selling\s*units?|key attributes|packaging and delivery|service|description|reviews|supplier|at a glance|other recommendations)$/.test(
        lk
      )
    ) {
      return;
    }
    if (seenS[lk]) return;
    seenS[lk] = 1;
    specs.push({ label: k, value: v });
  }

  document
    .querySelectorAll(
      '.attribute-item, [class*="attribute-item"], [class*="attr-item"], [class*="attribute-row"], [class*="do-entry-item"], [class*="specification"] tr, [class*="packaging"] tr, [class*="packaging-item"], [data-testid*="attribute"] tr, table[class*="attr"] tr'
    )
    .forEach(function (row) {
      var k = '';
      var v = '';
      var cells = row.querySelectorAll(
        'td, th, .left, .right, [class*="key"], [class*="name"], [class*="title"], [class*="label"], [class*="value"], .do-entry-item-val'
      );
      if (cells.length >= 2) {
        k = cells[0].innerText;
        v = cells[1].innerText;
        if (cells.length >= 4) {
          addSpec(k, v);
          addSpec(cells[2].innerText, cells[3].innerText);
          return;
        }
      } else {
        var parts = (row.innerText || '').split(/\n|:/);
        if (parts.length >= 2) {
          k = parts[0];
          v = parts.slice(1).join(' ');
        }
      }
      addSpec(k, v);
    });

  document.querySelectorAll('dl').forEach(function (dl) {
    var dts = dl.querySelectorAll('dt');
    var dds = dl.querySelectorAll('dd');
    for (var di = 0; di < Math.min(dts.length, dds.length); di++) {
      addSpec(dts[di].innerText, dds[di].innerText);
    }
  });

  var allLines = pageText.split(/\r?\n/).map(clean).filter(Boolean);
  for (var li = 0; li < allLines.length; li++) {
    if (/^(key attributes|packaging and delivery)$/i.test(allLines[li])) {
      var isPkg = /packaging/i.test(allLines[li]);
      var lj = li + 1;
      while (lj + 1 < allLines.length) {
        var ak = allLines[lj];
        var av = allLines[lj + 1];
        if (
          /^(at a glance|shipping|alibaba\.com|other recommendations|service|reviews|supplier|description|previous slide|next slide|packaging and delivery|key attributes)$/i.test(
            ak
          )
        ) {
          break;
        }
        if (
          /^(at a glance|shipping|alibaba\.com|other recommendations|service|reviews|supplier|description)$/i.test(
            av
          )
        ) {
          break;
        }
        addSpec(ak, av);
        lj += 2;
        if (isPkg && lj - li > 16) break;
      }
    }
  }

  var weightKg = 0;
  var packageSize = '';
  var modelNumber = '';
  var warranty = '';
  for (var si = 0; si < specs.length; si++) {
    var sl = specs[si].label.toLowerCase();
    var sv = specs[si].value;
    if (!weightKg && /(gross\s*weight|package\s*weight|weight)/i.test(sl)) {
      var wm = sv.match(/(\d+(?:\.\d+)?)\s*(kg|g|lbs?|lb)\b/i);
      if (wm) {
        var wv = parseFloat(wm[1]);
        var wu = wm[2].toLowerCase();
        weightKg = wu === 'g' ? wv / 1000 : wu.indexOf('lb') === 0 ? wv * 0.4536 : wv;
        weightKg = Math.round(weightKg * 100) / 100;
      }
    }
    if (!packageSize && /(package\s*size|dimension|carton\s*size)/i.test(sl)) packageSize = sv;
    if (!modelNumber && /(model\s*number|model\s*no|model\s*code|^model$)/i.test(sl)) modelNumber = sv;
    if (!warranty && /^warranty$/i.test(sl)) warranty = sv;
  }

  var variants = [];
  var seenV = {};
  document
    .querySelectorAll('[class*="sku-list"] [class*="prop"], [class*="sku-item"], [class*="sku-attr"]')
    .forEach(function (group) {
      var gLabelEl = group.querySelector('[class*="name"], [class*="title"], [class*="label"]');
      var gLabel = gLabelEl ? clean(gLabelEl.innerText).replace(/[:：].*/, '') : '';
      if (gLabel.length > 24) gLabel = '';
      group
        .querySelectorAll(
          'button, [class*="value-item"], [class*="sku-value"], [class*="prop-item"], span[title], img[alt]'
        )
        .forEach(function (el) {
          var t = clean(
            el.getAttribute('title') || el.getAttribute('aria-label') || el.getAttribute('alt') || el.innerText
          );
          if (!t || t.length > 40 || t.toLowerCase() === gLabel.toLowerCase()) return;
          var full = gLabel ? gLabel + ': ' + t : t;
          if (!seenV[full] && variants.length < 24) {
            seenV[full] = 1;
            variants.push({ label: full });
          }
        });
    });

  if (variants.length === 0) {
    document.querySelectorAll('[class*="sku-item"] button, [class*="sku-item"] span, [class*="prop-item"]').forEach(function (el) {
      var t = clean(el.getAttribute('title') || el.innerText);
      if (t && t.length < 40 && !seenV[t] && variants.length < 24) {
        seenV[t] = 1;
        variants.push({ label: t });
      }
    });
  }

  return {
    sourceUrl: location.href.split('#')[0],
    supplierName: supplierName,
    rawTitle: rawTitle,
    priceUsd: priceUsd,
    priceTiers: priceTiers,
    soldCount: soldCount,
    supplierSku: supplierSku,
    modelNumber: modelNumber,
    weightKg: weightKg,
    packageSize: packageSize,
    warranty: warranty,
    images: gallery.slice(0, 12),
    descriptionImages: descImgs.slice(0, 20),
    descriptionText: '',
    specs: specs.slice(0, 50),
    variants: variants.slice(0, 24),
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

function summarize(data) {
  const parts = [
    data.specs ? data.specs.length + ' specs' : '0 specs',
    data.priceTiers && data.priceTiers.length ? data.priceTiers.length + ' tiers' : null,
    data.weightKg ? data.weightKg + ' kg' : null,
    data.packageSize ? data.packageSize : null,
    data.images
      ? data.images.length + 'g/' + (data.descriptionImages ? data.descriptionImages.length : 0) + 'd imgs'
      : null,
  ].filter(Boolean);
  return parts.join(' · ');
}

document.getElementById('send').addEventListener('click', async () => {
  const status = document.getElementById('status');
  status.textContent = 'Reading full product details...';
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
    const url = portal + '#alibaba-import=' + encoded;
    if (url.length > 14000) {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      status.textContent = 'Too large for URL — full JSON copied! Paste it into Staff Portal → Importer.';
      chrome.tabs.create({ url: portal });
      return;
    }
    chrome.tabs.create({ url });
    status.textContent = 'Sent (' + summarize(data) + ')! Opening Staff Portal...';
  } catch (err) {
    status.textContent = err.message || 'Could not capture product.';
  }
});

document.getElementById('copy').addEventListener('click', async () => {
  const status = document.getElementById('status');
  try {
    const data = await captureFromActiveTab();
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    status.textContent = 'Copied (' + summarize(data) + ')! Paste into Staff Portal → Importer.';
  } catch (err) {
    status.textContent = err.message || 'Copy failed.';
  }
});
