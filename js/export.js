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

  globalScope.CarExport = {
    exportCarSpecCard: exportCarSpecCard,
    exportDuelCard: exportDuelCard
  };
})(window);
