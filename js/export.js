/* 全球汽車性能圖鑑 — 純 Canvas 2D 規格與對決 PNG 圖卡匯出模組 */
(function (globalScope) {
  'use strict';

  var SLOT_COLORS_DARK = ['#f59e0b', '#38bdf8', '#fb7185', '#34d399'];
  var SLOT_COLORS_LIGHT = ['#d97706', '#0284c7', '#e11d48', '#059669'];

  function getUnits() {
    if (globalScope.CarUnits) return globalScope.CarUnits;
    return {
      getZeroToHundredLabel: function () { return '0–100 km/h'; },
      formatPower: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' PS'; },
      formatTorque: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' Nm'; },
      formatSpeed: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' km/h'; },
      formatWeight: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' kg'; },
      formatPowerToWeight: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' PS/t'; },
      formatAccel: function (v) { return Number(v).toFixed(2).replace(/0$/, '') + ' 秒'; }
    };
  }

  function getPalette() {
    var isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) {
      return {
        isLight: true,
        bg: '#f4f6f9',
        bgAccent: '#e2e8f0',
        surface: '#ffffff',
        surfaceAlt: '#edf1f6',
        border: 'rgba(15, 23, 42, 0.14)',
        text: '#0f172a',
        textSec: '#334155',
        textMuted: '#64748b',
        accent: '#d97706',
        grid: 'rgba(15, 23, 42, 0.1)',
        slots: SLOT_COLORS_LIGHT
      };
    }
    return {
      isLight: false,
      bg: '#0b0e14',
      bgAccent: '#131b2b',
      surface: '#121721',
      surfaceAlt: '#171f2d',
      border: 'rgba(248, 250, 252, 0.12)',
      text: '#f8fafc',
      textSec: '#cbd5e1',
      textMuted: '#94a3b8',
      accent: '#f59e0b',
      grid: 'rgba(248, 250, 252, 0.12)',
      slots: SLOT_COLORS_DARK
    };
  }

  function formatPriceUsd(priceUsdK) {
    if (window.CarUnits && typeof window.CarUnits.formatPrice === 'function') {
      return window.CarUnits.formatPrice(priceUsdK);
    }
    if (typeof priceUsdK !== 'number' || !isFinite(priceUsdK)) return '—';
    return '$' + (priceUsdK / 10).toFixed(priceUsdK >= 1000 ? 0 : 1) + ' 萬 USD';
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!src) {
        resolve(null);
        return;
      }
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        resolve(img);
      };
      img.onerror = function () {
        resolve(null);
      };
      img.src = src;
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawCoverImage(ctx, img, x, y, w, h, r, fallbackColor) {
    ctx.save();
    roundRect(ctx, x, y, w, h, r);
    ctx.clip();
    if (img && img.naturalWidth > 0) {
      var imgRatio = img.naturalWidth / img.naturalHeight;
      var boxRatio = w / h;
      var dw = w;
      var dh = h;
      var dx = x;
      var dy = y;
      if (imgRatio > boxRatio) {
        dh = h;
        dw = h * imgRatio;
        dx = x - (dw - w) / 2;
      } else {
        dw = w;
        dh = w / imgRatio;
        dy = y - (dh - h) / 2;
      }
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = fallbackColor;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  function truncateText(ctx, text, maxWidth) {
    var str = String(text || '');
    if (ctx.measureText(str).width <= maxWidth) return str;
    while (str.length > 1 && ctx.measureText(str + '…').width > maxWidth) {
      str = str.slice(0, -1);
    }
    return str + '…';
  }

  function drawCanvasBackground(ctx, W, H, P) {
    var grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, P.bg);
    grad.addColorStop(1, P.bgAccent);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 細緻工程網格紋理
    ctx.strokeStyle = P.isLight ? 'rgba(15,23,42,0.035)' : 'rgba(248,250,252,0.03)';
    ctx.lineWidth = 1;
    for (var gx = 48; gx < W; gx += 48) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }
    for (var gy = 48; gy < H; gy += 48) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
      ctx.stroke();
    }

    // 頂部琥珀識別色條
    ctx.fillStyle = P.accent;
    ctx.fillRect(0, 0, W, 5);
  }

  function triggerPngDownload(canvas, fileName) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (!blob) {
            reject(new Error('PNG 轉換失敗'));
            return;
          }
          var url = URL.createObjectURL(blob);
          var link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.setTimeout(function () {
            URL.revokeObjectURL(url);
          }, 1500);
          resolve(fileName);
        }, 'image/png');
      } else {
        try {
          var dataUrl = canvas.toDataURL('image/png');
          var link2 = document.createElement('a');
          link2.href = dataUrl;
          link2.download = fileName;
          document.body.appendChild(link2);
          link2.click();
          document.body.removeChild(link2);
          resolve(fileName);
        } catch (err) {
          reject(err);
        }
      }
    });
  }

  function drawMiniRadar(ctx, cx, cy, radius, carsList, P) {
    var axes = [
      { key: 'power', label: '馬力' },
      { key: 'accel', label: '加速' },
      { key: 'topSpeed', label: '極速' },
      { key: 'powerToWeight', label: '推重比' },
      { key: 'handling', label: '操控' },
      { key: 'aero', label: '空力' }
    ];
    var count = axes.length;

    [0.25, 0.5, 0.75, 1].forEach(function (level) {
      ctx.beginPath();
      for (var i = 0; i < count; i++) {
        var ang = (Math.PI * 2 * i) / count - Math.PI / 2;
        var px = cx + Math.cos(ang) * radius * level;
        var py = cy + Math.sin(ang) * radius * level;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = P.grid;
      ctx.lineWidth = level === 1 ? 1.4 : 1;
      ctx.stroke();
    });

    for (var j = 0; j < count; j++) {
      var a = (Math.PI * 2 * j) / count - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.strokeStyle = P.grid;
      ctx.lineWidth = 1;
      ctx.stroke();

      var lx = cx + Math.cos(a) * (radius + 22);
      var ly = cy + Math.sin(a) * (radius + 22);
      ctx.fillStyle = P.textSec;
      ctx.font = '600 13px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(axes[j].label, lx, ly);
    }

    carsList.forEach(function (car, idx) {
      var color = P.slots[idx % P.slots.length];
      var radar = car.radar || {};
      ctx.beginPath();
      for (var k = 0; k < count; k++) {
        var ang2 = (Math.PI * 2 * k) / count - Math.PI / 2;
        var val = Math.max(0, Math.min(100, Number(radar[axes[k].key]) || 0)) / 100;
        var rx = cx + Math.cos(ang2) * radius * val;
        var ry = cy + Math.sin(ang2) * radius * val;
        if (k === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.2;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    });
  }

  function sanitizeFilePart(text) {
    return String(text || 'card')
      .replace(/[\\/:*?"<>|\s]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
  }

  function exportCarSpecCard(car) {
    if (!car) return Promise.reject(new Error('無效的車款資料'));
    var W = 1200;
    var H = 675;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    var P = getPalette();
    var U = getUnits();

    return loadImage(car.image).then(function (img) {
      drawCanvasBackground(ctx, W, H, P);

      // 頂部標題列
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = P.accent;
      ctx.font = '700 15px "Noto Sans TC", sans-serif';
      ctx.fillText('全球汽車性能圖鑑  ·  單車規格檔案', 48, 48);

      ctx.textAlign = 'right';
      ctx.fillStyle = P.textMuted;
      ctx.font = '600 14px "Noto Sans TC", sans-serif';
      ctx.fillText(car.country + ' · ' + car.city + (car.year ? ' · ' + car.year : ''), W - 48, 48);

      // 左側主視覺照片
      drawCoverImage(ctx, img, 48, 76, 610, 360, 12, P.surfaceAlt);
      roundRect(ctx, 48, 76, 610, 360, 12);
      ctx.strokeStyle = P.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 照片底部漸層與車名
      ctx.save();
      roundRect(ctx, 48, 76, 610, 360, 12);
      ctx.clip();
      var scrim = ctx.createLinearGradient(0, 290, 0, 436);
      scrim.addColorStop(0, 'rgba(7, 10, 16, 0)');
      scrim.addColorStop(1, 'rgba(7, 10, 16, 0.92)');
      ctx.fillStyle = scrim;
      ctx.fillRect(48, 290, 610, 146);
      ctx.restore();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde68a';
      ctx.font = '600 14px "Noto Sans TC", sans-serif';
      ctx.fillText(car.powertrainLabel + '  ·  ' + car.engine, 68, 378);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 32px "Noto Sans TC", sans-serif';
      ctx.fillText(truncateText(ctx, car.brand + ' ' + car.model, 570), 68, 416);

      // 右側六維雷達圖面板
      roundRect(ctx, 682, 76, 470, 360, 12);
      ctx.fillStyle = P.surface;
      ctx.fill();
      ctx.strokeStyle = P.border;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = P.text;
      ctx.font = '700 16px "Noto Sans TC", sans-serif';
      ctx.fillText('六軸工程能力標準化分佈', 706, 110);

      drawMiniRadar(ctx, 917, 268, 116, [car], P);

      // 下方 6 格核心規格卡
      var ringLabel = car.nurburgring && car.nurburgring.lapDisplay ? car.nurburgring.lapDisplay : '—';
      var specs = [
        { label: '最大馬力', value: U.formatPower(car.horsepower), highlight: true },
        { label: U.getZeroToHundredLabel(), value: U.formatAccel(car.accelZeroToHundred) },
        { label: '最高極速', value: U.formatSpeed(car.topSpeed) },
        { label: '推重比', value: U.formatPowerToWeight(car.powerToWeight) },
        { label: '整備重量', value: U.formatWeight(car.curbWeight) },
        { label: '紐柏林北環', value: ringLabel, highlight: !!(car.nurburgring && car.nurburgring.lapSeconds) }
      ];

      var boxW = (W - 96 - 14 * 5) / 6;
      specs.forEach(function (sp, idx) {
        var bx = 48 + idx * (boxW + 14);
        var by = 462;
        roundRect(ctx, bx, by, boxW, 108, 10);
        ctx.fillStyle = P.surface;
        ctx.fill();
        ctx.strokeStyle = P.border;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = P.textMuted;
        ctx.font = '600 13px "Noto Sans TC", sans-serif';
        ctx.fillText(sp.label, bx + 16, by + 34);

        ctx.fillStyle = sp.highlight ? P.accent : P.text;
        ctx.font = '700 22px "Noto Sans TC", sans-serif';
        ctx.fillText(truncateText(ctx, sp.value, boxW - 28), bx + 16, by + 76);
      });

      // 底部傳承摘要與來源列
      ctx.fillStyle = P.textSec;
      ctx.font = '500 15px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        truncateText(ctx, '傳動：' + car.drivetrain + '  ·  ' + car.transmission + '  ·  參考售價 ' + formatPriceUsd(car.priceUsdK), 860),
        48,
        618
      );
      if (car.eraHighlight) {
        ctx.fillStyle = P.textMuted;
        ctx.font = '500 13px "Noto Sans TC", sans-serif';
        ctx.fillText(truncateText(ctx, car.eraHighlight, 860), 48, 644);
      }

      ctx.textAlign = 'right';
      ctx.fillStyle = P.textMuted;
      ctx.font = '600 13px "Noto Sans TC", sans-serif';
      ctx.fillText('Global Car Atlas · Spec Card', W - 48, 632);

      return triggerPngDownload(canvas, sanitizeFilePart(car.brand + '-' + car.model) + '-規格圖卡.png');
    });
  }

  function exportDuelCard(selectedCars) {
    var list = (selectedCars || []).filter(Boolean).slice(0, 4);
    if (list.length < 2) return Promise.reject(new Error('至少需要兩輛車才能匯出對決圖卡'));

    var W = 1200;
    var H = 760;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    var P = getPalette();
    var U = getUnits();

    var isSameCountry = list.every(function (c) { return c.country === list[0].country; });
    var headline = isSameCountry
      ? list[0].country + '同國世代內戰對決'
      : list.map(function (c) { return c.country; }).join(' × ') + ' 性能對決';

    return Promise.all(list.map(function (c) { return loadImage(c.image); })).then(function (imgs) {
      drawCanvasBackground(ctx, W, H, P);

      // 頂部標題
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = P.accent;
      ctx.font = '700 15px "Noto Sans TC", sans-serif';
      ctx.fillText('全球汽車性能圖鑑  ·  性能對決圖卡', 48, 46);

      ctx.fillStyle = P.text;
      ctx.font = '700 28px "Noto Sans TC", sans-serif';
      ctx.fillText(truncateText(ctx, headline, 820), 48, 86);

      ctx.textAlign = 'right';
      ctx.fillStyle = P.textMuted;
      ctx.font = '600 14px "Noto Sans TC", sans-serif';
      ctx.fillText('共 ' + list.length + ' 輛車同場基準比對', W - 48, 82);

      // 上排車款照片卡
      var gap = list.length >= 4 ? 14 : 18;
      var cardW = (W - 96 - gap * (list.length - 1)) / list.length;
      list.forEach(function (car, idx) {
        var cx = 48 + idx * (cardW + gap);
        var cy = 108;
        var slotColor = P.slots[idx % P.slots.length];

        roundRect(ctx, cx, cy, cardW, 214, 12);
        ctx.fillStyle = P.surface;
        ctx.fill();
        ctx.strokeStyle = slotColor;
        ctx.lineWidth = 2;
        ctx.stroke();

        drawCoverImage(ctx, imgs[idx], cx + 8, cy + 8, cardW - 16, 134, 8, P.surfaceAlt);

        ctx.fillStyle = slotColor;
        ctx.font = '700 ' + (list.length >= 4 ? '11' : '12') + 'px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(
          truncateText(
            ctx,
            car.country + (car.year ? ' · ' + car.year : '') + ' · ' + car.powertrainLabel,
            cardW - 24
          ),
          cx + 12,
          cy + 168
        );

        ctx.fillStyle = P.text;
        ctx.font = '700 ' + (list.length >= 4 ? '16' : '19') + 'px "Noto Sans TC", sans-serif';
        ctx.fillText(truncateText(ctx, car.brand + ' ' + car.model, cardW - 24), cx + 12, cy + 196);
      });

      // 下左：雷達圖
      roundRect(ctx, 48, 346, 440, 356, 12);
      ctx.fillStyle = P.surface;
      ctx.fill();
      ctx.strokeStyle = P.border;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = P.text;
      ctx.font = '700 16px "Noto Sans TC", sans-serif';
      ctx.fillText('六維性能雷達疊圖', 72, 380);

      drawMiniRadar(ctx, 268, 536, 118, list, P);

      // 下右：實測數據對比表（高亮每項領先車款）
      roundRect(ctx, 512, 346, 640, 356, 12);
      ctx.fillStyle = P.surface;
      ctx.fill();
      ctx.strokeStyle = P.border;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = P.text;
      ctx.font = '700 16px "Noto Sans TC", sans-serif';
      ctx.fillText('關鍵實測指標橫向比較', 536, 380);

      var rows = [
        {
          label: '最大馬力',
          better: 'max',
          vals: list.map(function (c) { return c.horsepower; }),
          fmt: function (c) { return U.formatPower(c.horsepower); }
        },
        {
          label: '峰值扭力',
          better: 'max',
          vals: list.map(function (c) { return c.torque; }),
          fmt: function (c) { return U.formatTorque(c.torque); }
        },
        {
          label: U.getZeroToHundredLabel(),
          better: 'min',
          vals: list.map(function (c) { return c.accelZeroToHundred; }),
          fmt: function (c) { return U.formatAccel(c.accelZeroToHundred); }
        },
        {
          label: '最高極速',
          better: 'max',
          vals: list.map(function (c) { return c.topSpeed; }),
          fmt: function (c) { return U.formatSpeed(c.topSpeed); }
        },
        {
          label: '推重比',
          better: 'max',
          vals: list.map(function (c) { return c.powerToWeight; }),
          fmt: function (c) { return U.formatPowerToWeight(c.powerToWeight); }
        },
        {
          label: '整備重量',
          better: 'min',
          vals: list.map(function (c) { return c.curbWeight; }),
          fmt: function (c) { return U.formatWeight(c.curbWeight); }
        },
        {
          label: '參考售價',
          better: 'min',
          vals: list.map(function (c) { return typeof c.priceUsdK === 'number' ? c.priceUsdK : Infinity; }),
          fmt: function (c) { return formatPriceUsd(c.priceUsdK); }
        }
      ];

      var labelColW = 148;
      var valColW = (640 - 48 - labelColW) / list.length;

      rows.forEach(function (row, rIdx) {
        var ry = 414 + rIdx * 40;
        if (rIdx % 2 === 1) {
          ctx.fillStyle = P.surfaceAlt;
          roundRect(ctx, 528, ry - 18, 608, 34, 6);
          ctx.fill();
        }

        ctx.textAlign = 'left';
        ctx.fillStyle = P.textMuted;
        ctx.font = '600 13px "Noto Sans TC", sans-serif';
        ctx.fillText(row.label, 540, ry + 4);

        var target =
          row.better === 'max'
            ? Math.max.apply(null, row.vals)
            : Math.min.apply(null, row.vals);

        list.forEach(function (car, cIdx) {
          var isWinner = row.vals[cIdx] === target && isFinite(target);
          var vx = 536 + labelColW + cIdx * valColW + valColW / 2;
          ctx.textAlign = 'center';
          ctx.fillStyle = isWinner ? P.slots[cIdx % P.slots.length] : P.textSec;
          var fontSize = list.length >= 4 ? '12.5' : '14';
          ctx.font = (isWinner ? '700 ' : '500 ') + fontSize + 'px "Noto Sans TC", sans-serif';
          ctx.fillText(truncateText(ctx, row.fmt(car) + (isWinner ? ' ★' : ''), valColW - 6), vx, ry + 4);
        });
      });

      // 頁尾
      ctx.textAlign = 'left';
      ctx.fillStyle = P.textMuted;
      ctx.font = '500 13px "Noto Sans TC", sans-serif';
      ctx.fillText('★ 表示該項目於目前對決組別中表現領先', 48, 734);

      ctx.textAlign = 'right';
      ctx.font = '600 13px "Noto Sans TC", sans-serif';
      ctx.fillText('Global Car Atlas · Duel Card', W - 48, 734);

      var fileName =
        sanitizeFilePart(
          isSameCountry
            ? list[0].country + '-同國內戰'
            : list.map(function (c) { return c.model; }).join('-vs-')
        ) + '-對決圖卡.png';

      return triggerPngDownload(canvas, fileName);
    });
  }

  function exportDreamGarageCard(tier, selectedCars, stats) {
    var U = getUnits();
    var P = getPalette();
    var list = Array.isArray(selectedCars) ? selectedCars.slice(0, tier.slots) : [];
    var W = 1200;
    var H = 740;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    return Promise.all(list.map(function (c) { return loadImage(c.image); })).then(function (imgs) {
      drawCanvasBackground(ctx, W, H, P);

      // 外框
      roundRect(ctx, 26, 26, W - 52, H - 52, 22);
      ctx.strokeStyle = P.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 頂部標題
      ctx.textAlign = 'left';
      ctx.fillStyle = P.accent;
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText('GLOBAL CAR ATLAS · 夢幻車庫組隊挑戰', 54, 72);

      ctx.fillStyle = P.text;
      ctx.font = '700 32px "Noto Sans TC", sans-serif';
      ctx.fillText(tier.title + ' · ' + list.length + '/' + tier.slots + ' 車位配置', 54, 114);

      ctx.fillStyle = P.textMuted;
      ctx.font = '500 14px "Noto Sans TC", sans-serif';
      ctx.fillText(
        '預算上限 ' + formatPriceUsd(tier.budgetK) + ' ｜ 已配置 ' + formatPriceUsd(stats.spentK) +
        (stats.overBudget ? '（超出 ' + formatPriceUsd(Math.abs(stats.remainingK)) + '）' : '（尚餘 ' + formatPriceUsd(stats.remainingK) + '）'),
        54,
        144
      );

      // 右側評級徽章
      var badgeX = W - 216;
      var badgeY = 56;
      roundRect(ctx, badgeX, badgeY, 162, 92, 16);
      ctx.fillStyle = P.surface;
      ctx.fill();
      ctx.strokeStyle = stats.grade === 'S' ? P.accent : P.border;
      ctx.lineWidth = stats.grade === 'S' ? 2 : 1;
      ctx.stroke();

      roundRect(ctx, badgeX + 16, badgeY + 18, 56, 56, 12);
      ctx.fillStyle = stats.grade === 'S' ? P.accent : P.surfaceAlt;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = stats.grade === 'S' ? '#0f172a' : P.text;
      ctx.font = '700 32px "Oswald", "Noto Sans TC", sans-serif';
      ctx.fillText(stats.grade || '—', badgeX + 44, badgeY + 57);

      ctx.textAlign = 'left';
      ctx.fillStyle = P.textMuted;
      ctx.font = '600 11px "Noto Sans TC", sans-serif';
      ctx.fillText('綜合評分', badgeX + 86, badgeY + 38);
      ctx.fillStyle = P.text;
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText(String(stats.score || 0), badgeX + 86, badgeY + 66);
      ctx.fillStyle = P.textMuted;
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillText('/100', badgeX + 118, badgeY + 66);

      // 預算進度條
      var barX = 54;
      var barY = 170;
      var barW = W - 108;
      var barH = 12;
      roundRect(ctx, barX, barY, barW, barH, 6);
      ctx.fillStyle = P.surfaceAlt;
      ctx.fill();
      var fillPct = Math.max(0.02, Math.min(1, stats.spentK / Math.max(1, tier.budgetK)));
      roundRect(ctx, barX, barY, barW * fillPct, barH, 6);
      ctx.fillStyle = stats.overBudget ? '#ef4444' : P.accent;
      ctx.fill();

      // 四格 KPI
      var kpiItems = [
        { label: '車庫總馬力', val: U.formatPower(stats.totalHp || 0) },
        { label: '平均 0–100', val: stats.count ? stats.avgAccel.toFixed(2) + ' 秒' : '—' },
        { label: '最高極速代表', val: stats.maxSpeedCar ? U.formatSpeed(stats.maxSpeedCar.topSpeed) : '—' },
        { label: '跨區 / 動力多元', val: stats.regionCount + ' 洲 · ' + stats.ptCount + ' 種動力' }
      ];
      var kpiGap = 14;
      var kpiW = (W - 108 - kpiGap * 3) / 4;
      kpiItems.forEach(function (item, idx) {
        var kx = 54 + idx * (kpiW + kpiGap);
        roundRect(ctx, kx, 200, kpiW, 74, 12);
        ctx.fillStyle = P.surface;
        ctx.fill();
        ctx.strokeStyle = P.border;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = P.textMuted;
        ctx.font = '600 12px "Noto Sans TC", sans-serif';
        ctx.fillText(item.label, kx + 16, 226);

        ctx.fillStyle = P.text;
        ctx.font = '700 20px "JetBrains Mono", "Noto Sans TC", sans-serif';
        ctx.fillText(truncateText(ctx, item.val, kpiW - 28), kx + 16, 256);
      });

      // 車位卡片列
      var slotsCount = Math.max(tier.slots, list.length);
      var cardGap = 14;
      var cardW = (W - 108 - cardGap * (slotsCount - 1)) / slotsCount;
      var cardY = 298;
      var cardH = 342;
      for (var i = 0; i < slotsCount; i++) {
        var cx = 54 + i * (cardW + cardGap);
        var car = list[i];
        roundRect(ctx, cx, cardY, cardW, cardH, 14);
        ctx.fillStyle = P.surface;
        ctx.fill();
        ctx.strokeStyle = car ? P.slots[i % P.slots.length] : P.border;
        ctx.lineWidth = car ? 1.5 : 1;
        ctx.stroke();

        if (!car) {
          ctx.textAlign = 'center';
          ctx.fillStyle = P.textMuted;
          ctx.font = '700 15px "JetBrains Mono", monospace';
          ctx.fillText('BAY 0' + (i + 1), cx + cardW / 2, cardY + cardH / 2 - 6);
          ctx.font = '500 12px "Noto Sans TC", sans-serif';
          ctx.fillText('未配置車位', cx + cardW / 2, cardY + cardH / 2 + 18);
          continue;
        }

        var imgH = Math.round(cardW * 0.64);
        drawCoverImage(ctx, imgs[i], cx + 10, cardY + 10, cardW - 20, imgH, 10, P.surfaceAlt);

        // 價格標籤
        var pTxt = formatPriceUsd(car.priceUsdK);
        ctx.font = '700 11px "JetBrains Mono", monospace';
        var pW = Math.min(cardW - 32, ctx.measureText(pTxt).width + 16);
        roundRect(ctx, cx + cardW - 16 - pW, cardY + 18, pW, 24, 6);
        ctx.fillStyle = 'rgba(12, 15, 21, 0.85)';
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(truncateText(ctx, pTxt, pW - 8), cx + cardW - 16 - pW / 2, cardY + 34);

        var ty = cardY + imgH + 34;
        ctx.textAlign = 'left';
        ctx.fillStyle = P.slots[i % P.slots.length];
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillText(truncateText(ctx, 'BAY 0' + (i + 1) + ' · ' + car.country + ' ' + car.year, cardW - 24), cx + 14, ty);

        ctx.fillStyle = P.text;
        ctx.font = '700 16px "Noto Sans TC", sans-serif';
        ctx.fillText(truncateText(ctx, car.brand, cardW - 24), cx + 14, ty + 26);

        ctx.fillStyle = P.textSec;
        ctx.font = '600 14px "Noto Sans TC", sans-serif';
        ctx.fillText(truncateText(ctx, car.model, cardW - 24), cx + 14, ty + 48);

        ctx.fillStyle = P.textMuted;
        ctx.font = '500 12px "Noto Sans TC", sans-serif';
        ctx.fillText(truncateText(ctx, car.powertrainLabel, cardW - 24), cx + 14, ty + 74);

        ctx.fillStyle = P.text;
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillText(truncateText(ctx, U.formatPower(car.horsepower) + ' · ' + car.accelZeroToHundred.toFixed(2) + 's', cardW - 24), cx + 14, cardY + cardH - 22);
      }

      // 頁尾明細
      ctx.textAlign = 'left';
      ctx.fillStyle = P.textMuted;
      ctx.font = '500 13px "Noto Sans TC", sans-serif';
      ctx.fillText(
        '評分明細：完整度 ' + stats.breakdown.slot + '/25 · 性能 ' + stats.breakdown.perf + '/35 · 預算 ' + stats.breakdown.budget + '/15 · 多元 ' + stats.breakdown.diversity + '/25',
        54,
        686
      );

      ctx.textAlign = 'right';
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText('Global Car Atlas · Dream Garage Card', W - 54, 686);

      var fileName = sanitizeFilePart('夢幻車庫-' + tier.title + '-' + stats.grade + '級') + '.png';
      return triggerPngDownload(canvas, fileName);
    });
  }

  function exportQuizResultCard(summary) {
    var P = getPalette();
    var W = 1080;
    var H = 600;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    drawCanvasBackground(ctx, W, H, P);

    // 外框
    roundRect(ctx, 24, 24, W - 48, H - 48, 22);
    ctx.strokeStyle = P.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 頂部標籤與日期
    ctx.textAlign = 'left';
    ctx.fillStyle = P.accent;
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText('GLOBAL CAR ATLAS · 性能盲測挑戰戰績卡', 54, 72);

    ctx.textAlign = 'right';
    ctx.fillStyle = P.textMuted;
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(new Date().toISOString().slice(0, 10), W - 54, 72);

    var isSprint = summary.playMode === 'sprint';
    ctx.textAlign = 'left';
    ctx.fillStyle = P.text;
    ctx.font = '700 38px "Noto Sans TC", sans-serif';
    ctx.fillText(isSprint ? '十題競速賽戰績' : '無盡連勝挑戰戰績', 54, 128);

    ctx.fillStyle = P.textMuted;
    ctx.font = '500 15px "Noto Sans TC", sans-serif';
    ctx.fillText('題型範圍：' + (summary.categoryLabel || '綜合隨機') + ' ｜ 純本機實測統計紀錄', 54, 160);

    // 右側評級徽章
    var grade = summary.grade || 'A';
    var bx = W - 216;
    var by = 92;
    roundRect(ctx, bx, by, 162, 118, 16);
    ctx.fillStyle = P.surface;
    ctx.fill();
    ctx.strokeStyle = grade === 'S' ? P.accent : P.border;
    ctx.lineWidth = grade === 'S' ? 2 : 1.2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = P.textMuted;
    ctx.font = '600 12px "Noto Sans TC", sans-serif';
    ctx.fillText('綜合評級', bx + 81, by + 30);

    ctx.fillStyle = grade === 'S' ? P.accent : P.text;
    ctx.font = '700 62px "Oswald", "Noto Sans TC", sans-serif';
    ctx.fillText(grade, bx + 81, by + 94);

    // 四格數據卡
    var stats = isSprint
      ? [
          { label: '本局得分', val: summary.score + ' / ' + summary.totalRounds },
          { label: '本局答對率', val: summary.accuracy + '%' },
          { label: '完成耗時', val: summary.elapsedSec + 's' },
          { label: '歷史最佳', val: (summary.bestSprintScore || summary.score) + '/10' }
        ]
      : [
          { label: '最高連勝紀錄', val: String(summary.bestStreak || 0) },
          { label: '目前連勝數', val: String(summary.streak || 0) },
          { label: '累積答對率', val: summary.accuracy + '%' },
          { label: '累積作答題數', val: String(summary.totalAnswered || 0) }
        ];

    var gridY = 250;
    var gap = 18;
    var cw = (W - 108 - gap * 3) / 4;
    var ch = 158;
    stats.forEach(function (item, idx) {
      var cx = 54 + idx * (cw + gap);
      roundRect(ctx, cx, gridY, cw, ch, 14);
      ctx.fillStyle = P.surface;
      ctx.fill();
      ctx.strokeStyle = P.border;
      ctx.lineWidth = 1;
      ctx.stroke();

      // 頂部強調線
      roundRect(ctx, cx + 22, gridY + 24, 36, 4, 2);
      ctx.fillStyle = P.slots[idx % P.slots.length];
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = P.textMuted;
      ctx.font = '600 13px "Noto Sans TC", sans-serif';
      ctx.fillText(item.label, cx + 22, gridY + 58);

      ctx.fillStyle = P.text;
      ctx.font = '700 42px "JetBrains Mono", monospace';
      ctx.fillText(truncateText(ctx, item.val, cw - 40), cx + 22, gridY + 120);
    });

    // 底部評語與頁尾
    roundRect(ctx, 54, 444, W - 108, 72, 12);
    ctx.fillStyle = P.surfaceAlt;
    ctx.fill();
    ctx.strokeStyle = P.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = P.textSec;
    ctx.font = '600 16px "Noto Sans TC", sans-serif';
    ctx.fillText(truncateText(ctx, summary.verdict || '涵蓋全球十五國兩百五十輛跨世代性能名駒，實力持續精進。', W - 160), 78, 486);

    ctx.textAlign = 'left';
    ctx.fillStyle = P.textMuted;
    ctx.font = '500 13px "Noto Sans TC", sans-serif';
    ctx.fillText('免登入純本機統計 · 全球汽車性能圖鑑', 54, 550);

    ctx.textAlign = 'right';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText('Global Car Atlas · Blind Test Card', W - 54, 550);

    var tag = isSprint ? '十題競速-' + summary.score + '分' : '最高連勝-' + (summary.bestStreak || 0);
    var fileName = sanitizeFilePart('性能盲測戰績-' + tag) + '.png';
    return Promise.resolve(triggerPngDownload(canvas, fileName));
  }

  function exportPassportCard(data) {
    var P = getPalette();
    var W = 1140;
    var H = 680;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    drawCanvasBackground(ctx, W, H, P);

    // 外框
    roundRect(ctx, 24, 24, W - 48, H - 48, 22);
    ctx.strokeStyle = P.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 頂部標籤與日期
    ctx.textAlign = 'left';
    ctx.fillStyle = P.accent;
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText('GLOBAL CAR ATLAS · 個人車迷統計護照', 54, 70);

    ctx.textAlign = 'right';
    ctx.fillStyle = P.textMuted;
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(new Date().toISOString().slice(0, 10), W - 54, 70);

    ctx.textAlign = 'left';
    ctx.fillStyle = P.text;
    ctx.font = '700 36px "Noto Sans TC", sans-serif';
    ctx.fillText('我的全球性能圖鑑紀錄', 54, 120);

    ctx.fillStyle = P.textMuted;
    ctx.font = '500 14px "Noto Sans TC", sans-serif';
    ctx.fillText(
      '關注樣本 ' + data.sampleCount + ' 輛 ｜ 已解鎖里程碑 ' + data.unlockedCount + ' / ' + data.totalBadges + ' ｜ 純本機統計',
      54,
      152
    );

    // 右側徽章數膠囊
    var bx = W - 226;
    var by = 88;
    roundRect(ctx, bx, by, 172, 74, 14);
    ctx.fillStyle = P.surface;
    ctx.fill();
    ctx.strokeStyle = data.unlockedCount >= data.totalBadges ? P.accent : P.border;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = P.textMuted;
    ctx.font = '600 11px "Noto Sans TC", sans-serif';
    ctx.fillText('探索里程碑', bx + 86, by + 26);
    ctx.fillStyle = P.accent;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText(data.unlockedCount + ' / ' + data.totalBadges, bx + 86, by + 58);

    // 四格 KPI
    var kpis = [
      { label: '已收藏車款', val: String(data.favoriteCount || 0) + ' 輛' },
      { label: '夢幻車庫存檔', val: String(data.dgSavedCount || 0) + ' 組' },
      { label: '盲測最高連勝', val: String(data.quizBestStreak || 0) + ' 連勝' },
      { label: '累積答對率', val: data.quizAccuracy || '—' }
    ];
    var ky = 190;
    var kgap = 16;
    var kw = (W - 108 - kgap * 3) / 4;
    var kh = 112;
    kpis.forEach(function (k, idx) {
      var kx = 54 + idx * (kw + kgap);
      roundRect(ctx, kx, ky, kw, kh, 12);
      ctx.fillStyle = P.surface;
      ctx.fill();
      ctx.strokeStyle = P.border;
      ctx.lineWidth = 1;
      ctx.stroke();

      roundRect(ctx, kx + 18, ky + 18, 28, 3.5, 2);
      ctx.fillStyle = P.slots[idx % P.slots.length];
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = P.textMuted;
      ctx.font = '600 12px "Noto Sans TC", sans-serif';
      ctx.fillText(k.label, kx + 18, ky + 46);

      ctx.fillStyle = P.text;
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.fillText(truncateText(ctx, k.val, kw - 34), kx + 18, ky + 88);
    });

    // 中層雙欄：動力架構偏好 + 關注產地 Top 3
    var midY = 326;
    var midH = 196;
    var colW = (W - 108 - 20) / 2;

    // 左欄：動力偏好
    roundRect(ctx, 54, midY, colW, midH, 14);
    ctx.fillStyle = P.surface;
    ctx.fill();
    ctx.strokeStyle = P.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = P.text;
    ctx.font = '700 16px "Noto Sans TC", sans-serif';
    ctx.fillText('動力架構偏好', 76, midY + 34);

    var pts = Array.isArray(data.powertrainBreakdown) ? data.powertrainBreakdown : [];
    var ptColors = [P.accent, P.slots[1] || '#38bdf8', P.slots[3] || '#34d399'];
    pts.forEach(function (pt, idx) {
      var ry = midY + 68 + idx * 42;
      ctx.textAlign = 'left';
      ctx.fillStyle = P.textSec;
      ctx.font = '600 13px "Noto Sans TC", sans-serif';
      ctx.fillText(pt.label, 76, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = P.text;
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(pt.count + ' 輛 (' + pt.pct + '%)', 54 + colW - 22, ry);

      var barX = 76;
      var barW = colW - 44;
      roundRect(ctx, barX, ry + 10, barW, 8, 4);
      ctx.fillStyle = P.surfaceAlt;
      ctx.fill();
      if (pt.pct > 0) {
        roundRect(ctx, barX, ry + 10, Math.max(8, (barW * pt.pct) / 100), 8, 4);
        ctx.fillStyle = ptColors[idx % ptColors.length];
        ctx.fill();
      }
    });

    // 右欄：最常關注產地 Top 3
    var rx = 54 + colW + 20;
    roundRect(ctx, rx, midY, colW, midH, 14);
    ctx.fillStyle = P.surface;
    ctx.fill();
    ctx.strokeStyle = P.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = P.text;
    ctx.font = '700 16px "Noto Sans TC", sans-serif';
    ctx.fillText('最常關注產地排行', rx + 22, midY + 34);

    var topCountries = Array.isArray(data.topCountries) ? data.topCountries.slice(0, 3) : [];
    if (!topCountries.length) {
      ctx.fillStyle = P.textMuted;
      ctx.font = '500 13px "Noto Sans TC", sans-serif';
      ctx.fillText('尚未累積足夠收藏與瀏覽紀錄', rx + 22, midY + 106);
    } else {
      topCountries.forEach(function (co, idx) {
        var cy = midY + 56 + idx * 44;
        roundRect(ctx, rx + 20, cy, colW - 40, 36, 8);
        ctx.fillStyle = P.surfaceAlt;
        ctx.fill();
        ctx.textAlign = 'left';
        ctx.fillStyle = P.accent;
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillText('#' + (idx + 1), rx + 34, cy + 23);
        ctx.fillStyle = P.text;
        ctx.font = '700 14px "Noto Sans TC", sans-serif';
        ctx.fillText(truncateText(ctx, co.name, colW - 160), rx + 68, cy + 23);
        ctx.textAlign = 'right';
        ctx.fillStyle = P.textMuted;
        ctx.font = '600 12px "JetBrains Mono", monospace';
        ctx.fillText('熱度 ' + co.score, rx + colW - 34, cy + 23);
      });
    }

    // 底部：徽章進度摘要
    roundRect(ctx, 54, 544, W - 108, 66, 12);
    ctx.fillStyle = P.surfaceAlt;
    ctx.fill();
    ctx.strokeStyle = P.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = P.textMuted;
    ctx.font = '600 12px "Noto Sans TC", sans-serif';
    ctx.fillText('已解鎖徽章', 76, 582);

    var unlockedNames = Array.isArray(data.unlockedBadgeNames) ? data.unlockedBadgeNames : [];
    ctx.fillStyle = unlockedNames.length ? P.text : P.textMuted;
    ctx.font = '600 14px "Noto Sans TC", sans-serif';
    ctx.fillText(
      truncateText(
        ctx,
        unlockedNames.length ? unlockedNames.join(' · ') : '繼續收藏與挑戰即可解鎖六枚探索里程碑',
        W - 260
      ),
      160,
      582
    );

    ctx.textAlign = 'left';
    ctx.fillStyle = P.textMuted;
    ctx.font = '500 12px "Noto Sans TC", sans-serif';
    ctx.fillText(
      '個人筆記與標籤 ' + (data.noteCount || 0) + ' 筆 ｜ 自訂改裝車 ' + (data.savedBuildCount || 0) + ' 輛',
      54,
      636
    );

    ctx.textAlign = 'right';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText('Global Car Atlas · Collector Passport Card', W - 54, 636);

    var fileName = sanitizeFilePart('個人車迷護照-' + new Date().toISOString().slice(0, 10)) + '.png';
    return Promise.resolve(triggerPngDownload(canvas, fileName));
  }

  globalScope.CarExport = {
    exportCarSpecCard: exportCarSpecCard,
    exportDuelCard: exportDuelCard,
    exportDreamGarageCard: exportDreamGarageCard,
    exportQuizResultCard: exportQuizResultCard,
    exportPassportCard: exportPassportCard
  };
})(window);
