/* 純 JavaScript SVG 六軸性能雷達圖與比例條渲染引擎 */
(function (globalScope) {
  'use strict';

  var SLOT_COLORS = ['#f59e0b', '#38bdf8', '#fb7185', '#34d399'];

  var AXES = [
    { key: 'power', label: '馬力輸出' },
    { key: 'accel', label: '加速爆發' },
    { key: 'topSpeed', label: '極速潛力' },
    { key: 'powerToWeight', label: '推重比' },
    { key: 'handling', label: '操控極限' },
    { key: 'aero', label: '空氣力學' }
  ];

  function polarToCartesian(cx, cy, radius, angleRad) {
    return {
      x: cx + radius * Math.cos(angleRad),
      y: cy + radius * Math.sin(angleRad)
    };
  }

  function createSvgElement(tag, attrs) {
    var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        el.setAttribute(k, String(attrs[k]));
      });
    }
    return el;
  }

  function getUnits() {
    if (globalScope.CarUnits) return globalScope.CarUnits;
    return {
      getPowerUnitLabel: function () { return 'PS'; },
      getSpeedUnitLabel: function () { return 'km/h'; },
      getWeightUnitLabel: function () { return 'kg'; },
      getPowerToWeightUnitLabel: function () { return 'PS/t'; },
      getZeroToHundredLabel: function () { return '0–100 km/h'; },
      convertPower: function (v) { return Math.round(v); },
      convertSpeed: function (v) { return Math.round(v); },
      convertWeight: function (v) { return Math.round(v); },
      convertPowerToWeight: function (v) { return Math.round(v); },
      formatPower: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' PS'; },
      formatPowerDelta: function (v) {
        var n = Math.round(v);
        return (n > 0 ? '+' : '') + n.toLocaleString('zh-TW') + ' PS';
      },
      formatSpeed: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' km/h'; },
      formatWeight: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' kg'; },
      formatPowerToWeight: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' PS/t'; },
      formatAccel: function (v) { return Number(v).toFixed(2).replace(/0$/, '') + ' 秒'; }
    };
  }

  function getThemePalette() {
    var isLight =
      globalScope.document &&
      globalScope.document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) {
      return {
        isLight: true,
        gridLine: 'rgba(15, 23, 42, 0.1)',
        axisLine: 'rgba(15, 23, 42, 0.24)',
        radarBand: 'rgba(15, 23, 42, 0.03)',
        textPrimary: '#0f172a',
        textSecondary: '#334155',
        textMuted: '#64748b',
        accent: '#d97706',
        accentStrong: '#b45309',
        dotStroke: '#ffffff',
        crosshair: 'rgba(15, 23, 42, 0.28)'
      };
    }
    return {
      isLight: false,
      gridLine: 'rgba(248, 250, 252, 0.08)',
      axisLine: 'rgba(248, 250, 252, 0.2)',
      radarBand: 'rgba(255, 255, 255, 0.015)',
      textPrimary: '#f8fafc',
      textSecondary: '#cbd5e1',
      textMuted: '#8b9bb0',
      accent: '#f59e0b',
      accentStrong: '#fbbf24',
      dotStroke: '#0b0e14',
      crosshair: 'rgba(248, 250, 252, 0.25)'
    };
  }

  function prefersReducedMotion() {
    return (
      typeof globalScope.matchMedia === 'function' &&
      globalScope.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutQuint(t) {
    return 1 - Math.pow(1 - t, 5);
  }

  function calcRadarRatio(score) {
    var numeric = typeof score === 'number' && isFinite(score) ? score : 0;
    return Math.max(0.08, Math.min(1, numeric / 100));
  }

  function buildPolygonPointsString(ratios, cx, cy, maxRadius, startAngle, axisCount) {
    var pts = [];
    for (var i = 0; i < axisCount; i++) {
      var angle = startAngle + (i * 2 * Math.PI) / axisCount;
      var pt = polarToCartesian(cx, cy, maxRadius * ratios[i], angle);
      pts.push(pt.x.toFixed(1) + ',' + pt.y.toFixed(1));
    }
    return pts.join(' ');
  }

  function getRadarMetricInfo(car, axisKey, u) {
    var radarScore = car && car.radar && typeof car.radar[axisKey] === 'number'
      ? Math.round(car.radar[axisKey])
      : 0;

    switch (axisKey) {
      case 'power':
        return {
          rawValue: typeof car.horsepower === 'number' ? car.horsepower : NaN,
          higherIsBetter: true,
          formattedValue: typeof car.horsepower === 'number' ? u.formatPower(car.horsepower) : radarScore + ' / 100',
          subtitle: typeof car.torque === 'number' ? '峰值扭力 ' + u.formatTorque(car.torque) : '綜合馬力評分 ' + radarScore + ' / 100'
        };
      case 'accel':
        return {
          rawValue: typeof car.accelZeroToHundred === 'number' ? car.accelZeroToHundred : NaN,
          higherIsBetter: false,
          formattedValue: typeof car.accelZeroToHundred === 'number' ? u.formatAccel(car.accelZeroToHundred) : radarScore + ' / 100',
          subtitle: u.getZeroToHundredLabel() + ' 加速成績'
        };
      case 'topSpeed':
        return {
          rawValue: typeof car.topSpeed === 'number' ? car.topSpeed : NaN,
          higherIsBetter: true,
          formattedValue: typeof car.topSpeed === 'number' ? u.formatSpeed(car.topSpeed) : radarScore + ' / 100',
          subtitle: '極速能力基準'
        };
      case 'powerToWeight':
        return {
          rawValue: typeof car.powerToWeight === 'number' ? car.powerToWeight : NaN,
          higherIsBetter: true,
          formattedValue: typeof car.powerToWeight === 'number' ? u.formatPowerToWeight(car.powerToWeight) : radarScore + ' / 100',
          subtitle: typeof car.curbWeight === 'number' ? '車重 ' + u.formatWeight(car.curbWeight) : '推重比基準'
        };
      case 'handling':
        return {
          rawValue: radarScore,
          higherIsBetter: true,
          formattedValue: radarScore + ' / 100',
          subtitle: car.nurburgring && typeof car.nurburgring.lapSeconds === 'number'
            ? '紐柏林北環 ' + car.nurburgring.lapDisplay
            : '底盤與操控綜合評級'
        };
      case 'aero':
        var hasDownforce = typeof car.downforceKg === 'number' && car.downforceKg > 0;
        var hasCd = car.aero && typeof car.aero.dragCd === 'number';
        return {
          rawValue: radarScore,
          higherIsBetter: true,
          formattedValue: hasDownforce ? '下壓力 ' + u.formatWeight(car.downforceKg) : radarScore + ' / 100',
          subtitle: hasCd ? '風阻係數 Cd ' + car.aero.dragCd : '空力效率綜合評級'
        };
      default:
        return {
          rawValue: radarScore,
          higherIsBetter: true,
          formattedValue: radarScore + ' / 100',
          subtitle: ''
        };
    }
  }

  function computeAxisRanking(car, axisKey, pool, u) {
    var metric = getRadarMetricInfo(car, axisKey, u);
    var values = [];
    for (var i = 0; i < pool.length; i++) {
      var candidate = pool[i];
      if (!candidate) continue;
      var m = getRadarMetricInfo(candidate, axisKey, u);
      if (typeof m.rawValue === 'number' && isFinite(m.rawValue)) {
        values.push(m.rawValue);
      }
    }

    var total = values.length;
    if (!total || typeof metric.rawValue !== 'number' || !isFinite(metric.rawValue)) {
      return {
        metric: metric,
        rank: null,
        total: total,
        topPercent: null,
        percentile: null
      };
    }

    var betterCount = 0;
    for (var j = 0; j < total; j++) {
      if (metric.higherIsBetter) {
        if (values[j] > metric.rawValue) betterCount++;
      } else {
        if (values[j] < metric.rawValue) betterCount++;
      }
    }

    var rank = betterCount + 1;
    var topPercent = Math.max(1, Math.min(100, Math.round((rank / total) * 100)));
    var percentile = Math.max(0, Math.min(100, Math.round(((total - betterCount) / total) * 100)));

    return {
      metric: metric,
      rank: rank,
      total: total,
      topPercent: topPercent,
      percentile: percentile
    };
  }

  function renderRadarChart(container, legendContainer, cars, allCars) {
    if (!container || !legendContainer) return;

    var size = 400;
    var cx = size / 2;
    var cy = size / 2;
    var maxRadius = 132;
    var levels = 4;
    var axisCount = AXES.length;
    var startAngle = -Math.PI / 2;
    var P = getThemePalette();
    var themeKey = P.isLight ? 'light' : 'dark';
    var reduced = prefersReducedMotion();

    var prevState = container.__radarState || null;
    if (prevState && prevState.rafId) {
      globalScope.cancelAnimationFrame(prevState.rafId);
      prevState.rafId = 0;
    }

    if (!cars || cars.length === 0) {
      if (prevState) {
        container.__radarState = null;
      }
      container.innerHTML = '<p class="panel-note">請至少選擇一輛車以顯示雷達圖。</p>';
      legendContainer.innerHTML = '';
      return;
    }

    var u = getUnits();
    var referencePool = (function () {
      var base = Array.isArray(allCars) && allCars.length > 0
        ? allCars
        : (Array.isArray(globalScope.CAR_DATABASE) && globalScope.CAR_DATABASE.length > 0
            ? globalScope.CAR_DATABASE
            : cars);
      var seen = {};
      var merged = [];
      base.concat(cars).forEach(function (c) {
        if (!c) return;
        var key = c.id || c.brand + '-' + c.model;
        if (!seen[key]) {
          seen[key] = true;
          merged.push(c);
        }
      });
      return merged;
    })();

    var targetSeries = cars.map(function (car, idx) {
      var color = SLOT_COLORS[idx % SLOT_COLORS.length];
      var scores = AXES.map(function (axis) {
        return car.radar && typeof car.radar[axis.key] === 'number'
          ? car.radar[axis.key]
          : 0;
      });
      var ratios = scores.map(calcRadarRatio);
      var metrics = AXES.map(function (axis) {
        return computeAxisRanking(car, axis.key, referencePool, u);
      });
      return {
        id: car.id || car.brand + '-' + car.model + '-' + idx,
        country: car.country || '',
        brand: car.brand || '',
        model: car.model || '',
        color: color,
        scores: scores,
        ratios: ratios,
        metrics: metrics
      };
    });

    var baseFillOpacity = P.isLight ? 0.2 : 0.16;
    var highlightFillOpacity = P.isLight ? 0.34 : 0.28;

    // 決定前一個狀態的插值起點（支援快速連切不跳閃）
    var prevSnapshots = [];
    var prevIds = [];
    var canReuseSvg = Boolean(prevState && prevState.svg && container.contains(prevState.svg));

    if (canReuseSvg && Array.isArray(prevState.currentSeries)) {
      prevSnapshots = prevState.currentSeries.map(function (s) {
        return {
          id: s.id,
          color: s.color,
          ratios: s.ratios.slice(),
          scores: s.scores.slice(),
          opacity: typeof s.opacity === 'number' ? s.opacity : 1
        };
      });
      prevIds = prevSnapshots.map(function (s) { return s.id; });
    }

    var sameOrderAndValues =
      prevSnapshots.length === targetSeries.length &&
      targetSeries.every(function (t, idx) {
        var ps = prevSnapshots[idx];
        if (!ps || ps.id !== t.id) return false;
        return t.ratios.every(function (r, aIdx) {
          return Math.abs(r - ps.ratios[aIdx]) < 0.001;
        });
      });

    var onlySliderChanged =
      prevSnapshots.length === targetSeries.length &&
      prevSnapshots.length > 0 &&
      targetSeries.every(function (t, idx) {
        return prevIds[idx] === t.id;
      });

    var stateObj = prevState && canReuseSvg ? prevState : {
      svg: null,
      gridGroup: null,
      ringPolygons: [],
      axisLines: [],
      axisLabels: [],
      dataGroup: null,
      exitGroup: null,
      seriesEls: [],
      tooltip: null,
      activeLegendIdx: null,
      pinnedLegendIdx: null,
      hoveredAxisIdx: null,
      currentSeries: [],
      rafId: 0
    };

    // 若原本為空白或尚未建立 SVG，則建立可重複 morph 的骨架
    if (!canReuseSvg) {
      container.innerHTML = '';

      var svg = createSvgElement('svg', {
        viewBox: '0 0 ' + size + ' ' + size,
        width: '100%',
        height: '360',
        class: 'radar-svg',
        role: 'img',
        'aria-label': '六維汽車性能雷達比較圖'
      });

      var gridGroup = createSvgElement('g', { class: 'radar-grid-group' });
      var ringPolygons = [];
      for (var lvl = 1; lvl <= levels; lvl++) {
        var r = (maxRadius / levels) * lvl;
        var ringPoints = [];
        for (var i = 0; i < axisCount; i++) {
          var ringAngle = startAngle + (i * 2 * Math.PI) / axisCount;
          var ringPt = polarToCartesian(cx, cy, r, ringAngle);
          ringPoints.push(ringPt.x.toFixed(1) + ',' + ringPt.y.toFixed(1));
        }
        var ringPoly = createSvgElement('polygon', {
          points: ringPoints.join(' '),
          fill: lvl % 2 === 0 ? P.radarBand : 'none',
          stroke: P.gridLine,
          'stroke-width': '1'
        });
        gridGroup.appendChild(ringPoly);
        ringPolygons.push(ringPoly);
      }

      var axisLines = [];
      var axisLabels = [];
      AXES.forEach(function (axis, idx) {
        var angle = startAngle + (idx * 2 * Math.PI) / axisCount;
        var endPt = polarToCartesian(cx, cy, maxRadius, angle);
        var labelPt = polarToCartesian(cx, cy, maxRadius + 28, angle);

        var lineEl = createSvgElement('line', {
          x1: cx,
          y1: cy,
          x2: endPt.x.toFixed(1),
          y2: endPt.y.toFixed(1),
          stroke: P.axisLine,
          'stroke-width': '1',
          class: 'radar-axis-line'
        });
        gridGroup.appendChild(lineEl);
        axisLines.push(lineEl);

        var anchor = 'middle';
        if (labelPt.x < cx - 18) anchor = 'end';
        else if (labelPt.x > cx + 18) anchor = 'start';

        var textEl = createSvgElement('text', {
          x: labelPt.x.toFixed(1),
          y: (labelPt.y + 4).toFixed(1),
          fill: P.textSecondary,
          'font-size': '12',
          'font-weight': '500',
          'text-anchor': anchor,
          class: 'radar-axis-label'
        });
        textEl.textContent = axis.label;
        textEl.addEventListener('pointerenter', function () {
          if (stateObj.setHoveredAxis) stateObj.setHoveredAxis(idx);
        });
        textEl.addEventListener('pointerleave', function () {
          if (stateObj.setHoveredAxis) stateObj.setHoveredAxis(null);
        });
        gridGroup.appendChild(textEl);
        axisLabels.push(textEl);
      });

      var exitGroup = createSvgElement('g', { class: 'radar-exit-group' });
      var dataGroup = createSvgElement('g', { class: 'radar-data-group' });
      svg.appendChild(gridGroup);
      svg.appendChild(exitGroup);
      svg.appendChild(dataGroup);

      var tooltip = document.createElement('div');
      tooltip.className = 'radar-tooltip';
      tooltip.hidden = true;
      tooltip.setAttribute('aria-live', 'polite');

      container.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && stateObj.setHoveredPoint) {
          stateObj.setHoveredPoint(null, null);
        }
      });

      container.appendChild(svg);
      container.appendChild(tooltip);

      stateObj.svg = svg;
      stateObj.gridGroup = gridGroup;
      stateObj.ringPolygons = ringPolygons;
      stateObj.axisLines = axisLines;
      stateObj.axisLabels = axisLabels;
      stateObj.exitGroup = exitGroup;
      stateObj.dataGroup = dataGroup;
      stateObj.tooltip = tooltip;
      stateObj.seriesEls = [];
    } else {
      // 主題切換時原地更新格線與標籤色票
      stateObj.ringPolygons.forEach(function (poly, idx) {
        poly.setAttribute('fill', (idx + 1) % 2 === 0 ? P.radarBand : 'none');
        poly.setAttribute('stroke', P.gridLine);
      });
      stateObj.axisLines.forEach(function (lineEl) {
        lineEl.setAttribute('stroke', P.axisLine);
      });
      stateObj.axisLabels.forEach(function (labelEl) {
        labelEl.setAttribute('fill', P.textSecondary);
      });
    }

    // 重置超出範圍的圖例釘選索引，或當車款變更時解除釘選
    if (
      stateObj.pinnedLegendIdx !== null &&
      (stateObj.pinnedLegendIdx >= targetSeries.length ||
        (prevSnapshots[stateObj.pinnedLegendIdx] &&
          prevSnapshots[stateObj.pinnedLegendIdx].id !== targetSeries[stateObj.pinnedLegendIdx].id))
    ) {
      stateObj.pinnedLegendIdx = null;
    }
    stateObj.activeLegendIdx = null;
    stateObj.hoveredAxisIdx = null;
    stateObj.themeKey = themeKey;
    stateObj.palette = P;
    stateObj.targetSeries = targetSeries;
    stateObj.baseFillOpacity = baseFillOpacity;
    stateObj.highlightFillOpacity = highlightFillOpacity;

    // 準備退場動畫（當比較車款數量減少時優雅收縮淡出）
    stateObj.exitGroup.innerHTML = '';
    var exitingItems = [];
    if (!reduced && prevSnapshots.length > targetSeries.length) {
      for (var exIdx = targetSeries.length; exIdx < prevSnapshots.length; exIdx++) {
        var exSnap = prevSnapshots[exIdx];
        var exPoly = createSvgElement('polygon', {
          points: buildPolygonPointsString(exSnap.ratios, cx, cy, maxRadius, startAngle, axisCount),
          fill: exSnap.color,
          'fill-opacity': String(baseFillOpacity),
          stroke: exSnap.color,
          'stroke-width': '2',
          'stroke-linejoin': 'round'
        });
        var exG = createSvgElement('g', { class: 'radar-exit-series' });
        exG.appendChild(exPoly);
        stateObj.exitGroup.appendChild(exG);
        exitingItems.push({
          group: exG,
          poly: exPoly,
          startRatios: exSnap.ratios.slice(),
          startOpacity: exSnap.opacity
        });
      }
    }

    // 計算每個目標車款的起點與終點
    var animPlan = targetSeries.map(function (target, idx) {
      var snap = prevSnapshots[idx];
      var isNewSlot = !snap;
      var startRatios = snap
        ? snap.ratios.slice()
        : AXES.map(function () { return 0.08; });
      var startScores = snap
        ? snap.scores.slice()
        : AXES.map(function () { return 0; });
      var startOpacity = isNewSlot ? 0 : (typeof snap.opacity === 'number' ? snap.opacity : 1);
      var delayMs = reduced || sameOrderAndValues || onlySliderChanged ? 0 : idx * 50;
      return {
        target: target,
        startRatios: startRatios,
        startScores: startScores,
        startOpacity: startOpacity,
        delayMs: delayMs
      };
    });

    // 建立或複用每個車款的 SVG 群組
    var newSeriesEls = [];
    stateObj.dataGroup.innerHTML = '';

    var legendButtons = [];
    legendContainer.innerHTML = '';

    function applySpotlightState() {
      var activeIdx = stateObj.activeLegendIdx !== null
        ? stateObj.activeLegendIdx
        : stateObj.pinnedLegendIdx;

      newSeriesEls.forEach(function (entry, idx) {
        var isSpot = activeIdx === idx;
        var isDim = activeIdx !== null && activeIdx !== idx;
        entry.group.classList.toggle('is-spotlight', isSpot);
        entry.group.classList.toggle('is-dimmed', isDim);
        entry.poly.setAttribute(
          'fill-opacity',
          isSpot ? String(highlightFillOpacity) : (isDim ? '0.05' : String(baseFillOpacity))
        );
        entry.poly.setAttribute('stroke-width', isSpot ? '3.1' : (isDim ? '1.6' : '2.2'));
        entry.poly.style.filter = isSpot
          ? 'drop-shadow(0 0 9px ' + targetSeries[idx].color + '66)'
          : 'none';
      });

      legendButtons.forEach(function (btn, idx) {
        var isSpot = activeIdx === idx;
        var isDim = activeIdx !== null && activeIdx !== idx;
        var isPinned = stateObj.pinnedLegendIdx === idx;
        btn.classList.toggle('is-active', isSpot);
        btn.classList.toggle('is-dimmed', isDim);
        btn.setAttribute('aria-pressed', isPinned ? 'true' : 'false');
      });

      // 將聚焦車款置於 SVG 最上層，確保邊界清晰不被遮擋
      if (activeIdx !== null && newSeriesEls[activeIdx]) {
        stateObj.dataGroup.appendChild(newSeriesEls[activeIdx].group);
      } else {
        newSeriesEls.forEach(function (entry) {
          stateObj.dataGroup.appendChild(entry.group);
        });
      }
    }

    function positionTooltip(svgX, svgY) {
      var tt = stateObj.tooltip;
      if (!tt) return;
      if (
        typeof svgX !== 'number' ||
        typeof svgY !== 'number' ||
        typeof stateObj.svg.getBoundingClientRect !== 'function' ||
        typeof container.getBoundingClientRect !== 'function'
      ) {
        tt.style.left = '';
        tt.style.top = '8px';
        tt.style.right = '8px';
        return;
      }

      var svgRect = stateObj.svg.getBoundingClientRect();
      var containerRect = container.getBoundingClientRect();
      if (!svgRect.width || !svgRect.height || !containerRect.width || !containerRect.height) {
        tt.style.left = '';
        tt.style.top = '8px';
        tt.style.right = '8px';
        return;
      }

      var anchorX = (svgRect.left - containerRect.left) + (svgX / size) * svgRect.width;
      var anchorY = (svgRect.top - containerRect.top) + (svgY / size) * svgRect.height;

      tt.style.right = 'auto';
      var ttWidth = tt.offsetWidth || 236;
      var ttHeight = tt.offsetHeight || 156;
      var gap = 16;

      var left = anchorX + gap;
      if (left + ttWidth > containerRect.width - 8) {
        left = anchorX - ttWidth - gap;
      }
      left = Math.max(8, Math.min(left, Math.max(8, containerRect.width - ttWidth - 8)));

      var top = anchorY - ttHeight / 2;
      top = Math.max(8, Math.min(top, Math.max(8, containerRect.height - ttHeight - 8)));

      tt.style.left = Math.round(left) + 'px';
      tt.style.top = Math.round(top) + 'px';
    }

    function updateAxisTooltip(axisIdx, focusedCarIdx) {
      var tt = stateObj.tooltip;
      if (!tt) return;
      if (axisIdx === null || axisIdx < 0 || axisIdx >= AXES.length) {
        tt.hidden = true;
        stateObj.axisLabels.forEach(function (lbl, i) {
          lbl.classList.remove('is-active');
          lbl.setAttribute('fill', P.textSecondary);
          lbl.setAttribute('font-weight', '500');
          if (stateObj.axisLines[i]) {
            stateObj.axisLines[i].setAttribute('stroke', P.axisLine);
            stateObj.axisLines[i].setAttribute('stroke-width', '1');
          }
        });
        return;
      }

      stateObj.axisLabels.forEach(function (lbl, i) {
        var isOn = i === axisIdx;
        lbl.classList.toggle('is-active', isOn);
        lbl.setAttribute('fill', isOn ? P.accentStrong : P.textSecondary);
        lbl.setAttribute('font-weight', isOn ? '700' : '500');
        if (stateObj.axisLines[i]) {
          stateObj.axisLines[i].setAttribute('stroke', isOn ? P.accent : P.axisLine);
          stateObj.axisLines[i].setAttribute('stroke-width', isOn ? '1.8' : '1');
        }
      });

      tt.innerHTML = '';

      var hasFocusCar = typeof focusedCarIdx === 'number' && focusedCarIdx >= 0 && focusedCarIdx < targetSeries.length;
      if (hasFocusCar) {
        var focusSeries = targetSeries[focusedCarIdx];
        var focusInfo = focusSeries.metrics[axisIdx];

        var heroHead = document.createElement('div');
        heroHead.className = 'radar-tooltip-hero-head';

        var carTag = document.createElement('div');
        carTag.className = 'radar-tooltip-car';
        var carSw = document.createElement('span');
        carSw.className = 'radar-tooltip-swatch';
        carSw.style.background = focusSeries.color;
        var carName = document.createElement('span');
        carName.className = 'radar-tooltip-car-name';
        carName.textContent = focusSeries.brand + ' ' + focusSeries.model;
        carTag.appendChild(carSw);
        carTag.appendChild(carName);

        var axisChip = document.createElement('span');
        axisChip.className = 'radar-tooltip-axis-chip';
        axisChip.textContent = AXES[axisIdx].label;

        heroHead.appendChild(carTag);
        heroHead.appendChild(axisChip);
        tt.appendChild(heroHead);

        var heroValue = document.createElement('div');
        heroValue.className = 'radar-tooltip-hero-value tabular-nums';
        heroValue.textContent = focusInfo.metric.formattedValue;
        tt.appendChild(heroValue);

        if (focusInfo.metric.subtitle) {
          var heroSub = document.createElement('div');
          heroSub.className = 'radar-tooltip-hero-sub';
          heroSub.textContent = focusInfo.metric.subtitle;
          tt.appendChild(heroSub);
        }

        var rankRow = document.createElement('div');
        rankRow.className = 'radar-tooltip-rank-row';

        var rankText = document.createElement('span');
        rankText.className = 'radar-tooltip-rank-text tabular-nums';
        rankText.textContent = focusInfo.rank !== null
          ? '全圖鑑第 ' + focusInfo.rank + ' / ' + focusInfo.total + ' 名'
          : '綜合評分 ' + focusSeries.scores[axisIdx] + ' / 100';

        var pctBadge = document.createElement('span');
        pctBadge.className = 'radar-tooltip-pct-badge tabular-nums';
        pctBadge.textContent = focusInfo.topPercent !== null
          ? '前 ' + focusInfo.topPercent + '% (PR ' + focusInfo.percentile + ')'
          : focusSeries.scores[axisIdx] + ' 分';

        rankRow.appendChild(rankText);
        rankRow.appendChild(pctBadge);
        tt.appendChild(rankRow);

        var meter = document.createElement('div');
        meter.className = 'radar-tooltip-meter';
        var meterFill = document.createElement('span');
        meterFill.className = 'radar-tooltip-meter-fill';
        meterFill.style.background = focusSeries.color;
        meterFill.style.width = (focusInfo.percentile !== null ? focusInfo.percentile : focusSeries.scores[axisIdx]) + '%';
        meter.appendChild(meterFill);
        tt.appendChild(meter);
      } else {
        var heading = document.createElement('div');
        heading.className = 'radar-tooltip-title';
        heading.textContent = AXES[axisIdx].label + ' · 全圖鑑 ' + referencePool.length + ' 輛基準';
        tt.appendChild(heading);
      }

      if (targetSeries.length > (hasFocusCar ? 1 : 0)) {
        var list = document.createElement('div');
        list.className = 'radar-tooltip-list' + (hasFocusCar ? ' is-divider' : '');

        var rows = targetSeries
          .map(function (s, idx) {
            return { s: s, idx: idx, info: s.metrics[axisIdx], score: s.scores[axisIdx] };
          })
          .sort(function (a, b) {
            if (a.info.rank !== null && b.info.rank !== null && a.info.rank !== b.info.rank) {
              return a.info.rank - b.info.rank;
            }
            return b.score - a.score;
          });

        rows.forEach(function (row) {
          var line = document.createElement('div');
          line.className = 'radar-tooltip-row' + (hasFocusCar && row.idx === focusedCarIdx ? ' is-focused' : '');

          var topLine = document.createElement('div');
          topLine.className = 'radar-tooltip-row-top';

          var sw = document.createElement('span');
          sw.className = 'radar-tooltip-swatch';
          sw.style.background = row.s.color;

          var name = document.createElement('span');
          name.className = 'radar-tooltip-name';
          name.textContent = row.s.model;

          var val = document.createElement('strong');
          val.className = 'radar-tooltip-val tabular-nums';
          val.textContent = row.info.metric.formattedValue;

          topLine.appendChild(sw);
          topLine.appendChild(name);
          topLine.appendChild(val);

          var metaLine = document.createElement('div');
          metaLine.className = 'radar-tooltip-row-meta tabular-nums';
          metaLine.textContent = row.info.rank !== null
            ? '第 ' + row.info.rank + ' / ' + row.info.total + ' 名 · 前 ' + row.info.topPercent + '% (PR ' + row.info.percentile + ')'
            : '雷達評分 ' + row.score + ' / 100';

          line.appendChild(topLine);
          line.appendChild(metaLine);
          list.appendChild(line);
        });

        tt.appendChild(list);
      }

      tt.hidden = false;

      if (hasFocusCar) {
        var curRatio = (stateObj.currentSeries && stateObj.currentSeries[focusedCarIdx])
          ? stateObj.currentSeries[focusedCarIdx].ratios[axisIdx]
          : targetSeries[focusedCarIdx].ratios[axisIdx];
        var anglePt = startAngle + (axisIdx * 2 * Math.PI) / axisCount;
        var pt = polarToCartesian(cx, cy, maxRadius * curRatio, anglePt);
        positionTooltip(pt.x, pt.y);
      } else {
        var labelAngle = startAngle + (axisIdx * 2 * Math.PI) / axisCount;
        var lblPt = polarToCartesian(cx, cy, maxRadius + 24, labelAngle);
        positionTooltip(lblPt.x, lblPt.y);
      }
    }

    function setHoveredAxis(axisIdx) {
      stateObj.hoveredAxisIdx = axisIdx;
      stateObj.hoveredCarIdx = null;
      updateAxisTooltip(axisIdx, null);
    }

    function setHoveredPoint(carIdx, axisIdx) {
      stateObj.hoveredCarIdx = carIdx;
      stateObj.hoveredAxisIdx = axisIdx;
      stateObj.activeLegendIdx = carIdx;
      applySpotlightState();
      updateAxisTooltip(axisIdx, carIdx);
    }

    stateObj.setHoveredAxis = setHoveredAxis;
    stateObj.setHoveredPoint = setHoveredPoint;

    targetSeries.forEach(function (series, carIdx) {
      var group = createSvgElement('g', {
        class: 'radar-series',
        'data-slot': String(carIdx)
      });

      var initRatios = animPlan[carIdx].startRatios;
      var poly = createSvgElement('polygon', {
        points: buildPolygonPointsString(initRatios, cx, cy, maxRadius, startAngle, axisCount),
        fill: series.color,
        'fill-opacity': String(baseFillOpacity),
        stroke: series.color,
        'stroke-width': '2.2',
        'stroke-linejoin': 'round',
        class: 'radar-polygon'
      });
      group.appendChild(poly);

      var dots = [];
      AXES.forEach(function (axis, axisIdx) {
        var angle = startAngle + (axisIdx * 2 * Math.PI) / axisCount;
        var pt = polarToCartesian(cx, cy, maxRadius * initRatios[axisIdx], angle);

        var metricInfo = series.metrics[axisIdx];
        var dotAria =
          series.brand + ' ' + series.model + ' ' + axis.label + '：' + metricInfo.metric.formattedValue +
          (metricInfo.rank !== null ? '，全圖鑑第 ' + metricInfo.rank + ' 名（前 ' + metricInfo.topPercent + '%）' : '');

        var dot = createSvgElement('circle', {
          cx: pt.x.toFixed(1),
          cy: pt.y.toFixed(1),
          r: '4.5',
          fill: series.color,
          stroke: P.dotStroke,
          'stroke-width': '1.5',
          tabindex: '0',
          role: 'button',
          'aria-label': dotAria,
          class: 'radar-dot'
        });
        var title = createSvgElement('title');
        title.textContent = dotAria;
        dot.appendChild(title);
        dot.addEventListener('pointerenter', function () {
          setHoveredPoint(carIdx, axisIdx);
        });
        dot.addEventListener('pointerleave', function () {
          setHoveredPoint(null, null);
        });
        dot.addEventListener('focus', function () {
          setHoveredPoint(carIdx, axisIdx);
        });
        dot.addEventListener('blur', function () {
          setHoveredPoint(null, null);
        });
        group.appendChild(dot);
        dots.push({ dot: dot, title: title });
      });

      poly.addEventListener('pointerenter', function () {
        stateObj.activeLegendIdx = carIdx;
        applySpotlightState();
      });
      poly.addEventListener('pointerleave', function () {
        stateObj.activeLegendIdx = null;
        applySpotlightState();
      });

      stateObj.dataGroup.appendChild(group);
      newSeriesEls.push({
        group: group,
        poly: poly,
        dots: dots
      });

      var legendBtn = document.createElement('button');
      legendBtn.type = 'button';
      legendBtn.className = 'legend-item legend-item-btn';
      legendBtn.setAttribute('aria-pressed', 'false');
      legendBtn.title = '點擊釘選或取消強調此車款雷達輪廓';

      var swatch = document.createElement('span');
      swatch.className = 'legend-swatch';
      swatch.style.background = series.color;

      var labelSpan = document.createElement('span');
      labelSpan.textContent = series.country + ' · ' + series.brand + ' ' + series.model;

      legendBtn.appendChild(swatch);
      legendBtn.appendChild(labelSpan);

      legendBtn.addEventListener('pointerenter', function () {
        stateObj.activeLegendIdx = carIdx;
        applySpotlightState();
      });
      legendBtn.addEventListener('pointerleave', function () {
        stateObj.activeLegendIdx = null;
        applySpotlightState();
      });
      legendBtn.addEventListener('focus', function () {
        stateObj.activeLegendIdx = carIdx;
        applySpotlightState();
      });
      legendBtn.addEventListener('blur', function () {
        stateObj.activeLegendIdx = null;
        applySpotlightState();
      });
      legendBtn.addEventListener('click', function () {
        stateObj.pinnedLegendIdx = stateObj.pinnedLegendIdx === carIdx ? null : carIdx;
        applySpotlightState();
      });

      legendContainer.appendChild(legendBtn);
      legendButtons.push(legendBtn);
    });

    stateObj.seriesEls = newSeriesEls;
    updateAxisTooltip(null);
    applySpotlightState();

    function applyFrame(interpolatedSeries) {
      interpolatedSeries.forEach(function (snap, idx) {
        var entry = newSeriesEls[idx];
        if (!entry) return;
        entry.group.setAttribute('opacity', snap.opacity.toFixed(3));
        entry.poly.setAttribute(
          'points',
          buildPolygonPointsString(snap.ratios, cx, cy, maxRadius, startAngle, axisCount)
        );
        for (var aIdx = 0; aIdx < axisCount; aIdx++) {
          var angle = startAngle + (aIdx * 2 * Math.PI) / axisCount;
          var pt = polarToCartesian(cx, cy, maxRadius * snap.ratios[aIdx], angle);
          var dotObj = entry.dots[aIdx];
          dotObj.dot.setAttribute('cx', pt.x.toFixed(1));
          dotObj.dot.setAttribute('cy', pt.y.toFixed(1));
          dotObj.dot.setAttribute('stroke', P.dotStroke);
          dotObj.title.textContent =
            snap.country + ' ' + snap.model + ' · ' + AXES[aIdx].label + ': ' + Math.round(snap.scores[aIdx]) + '/100';
        }
      });
      stateObj.currentSeries = interpolatedSeries;
    }

    container.__radarState = stateObj;

    // 靜態或無動態模式直接落點
    if (reduced || sameOrderAndValues) {
      var settled = targetSeries.map(function (t) {
        return {
          id: t.id,
          country: t.country,
          brand: t.brand,
          model: t.model,
          color: t.color,
          ratios: t.ratios.slice(),
          scores: t.scores.slice(),
          opacity: 1
        };
      });
      applyFrame(settled);
      stateObj.exitGroup.innerHTML = '';
      return;
    }

    // 執行動畫補間：滑桿即時微調採緊湊 240ms，切換車款/增減對手採流暢 560ms
    var durationMs = onlySliderChanged ? 240 : 560;
    var exitDurationMs = 280;
    var maxTotalMs = durationMs + Math.max(0, animPlan.length - 1) * 50;
    var startTime = null;

    function step(timestamp) {
      if (startTime === null) startTime = timestamp;
      var elapsed = timestamp - startTime;

      var frameSeries = animPlan.map(function (plan) {
        var localElapsed = Math.max(0, elapsed - plan.delayMs);
        var rawT = Math.min(1, localElapsed / durationMs);
        var eased = onlySliderChanged ? easeOutCubic(rawT) : easeOutQuint(rawT);

        var ratios = [];
        var scores = [];
        for (var i = 0; i < axisCount; i++) {
          ratios.push(plan.startRatios[i] + (plan.target.ratios[i] - plan.startRatios[i]) * eased);
          scores.push(plan.startScores[i] + (plan.target.scores[i] - plan.startScores[i]) * eased);
        }
        var opacity = plan.startOpacity + (1 - plan.startOpacity) * easeOutCubic(rawT);

        return {
          id: plan.target.id,
          country: plan.target.country,
          brand: plan.target.brand,
          model: plan.target.model,
          color: plan.target.color,
          ratios: ratios,
          scores: scores,
          opacity: opacity
        };
      });

      applyFrame(frameSeries);

      if (exitingItems.length > 0) {
        var exT = Math.min(1, elapsed / exitDurationMs);
        var exEase = easeOutCubic(exT);
        exitingItems.forEach(function (ex) {
          var shrunk = ex.startRatios.map(function (r) {
            return r + (0.08 - r) * exEase;
          });
          ex.poly.setAttribute(
            'points',
            buildPolygonPointsString(shrunk, cx, cy, maxRadius, startAngle, axisCount)
          );
          ex.group.setAttribute('opacity', Math.max(0, ex.startOpacity * (1 - exEase)).toFixed(3));
        });
        if (exT >= 1) {
          stateObj.exitGroup.innerHTML = '';
          exitingItems = [];
        }
      }

      if (elapsed < Math.max(maxTotalMs, exitingItems.length ? exitDurationMs : 0)) {
        stateObj.rafId = globalScope.requestAnimationFrame(step);
      } else {
        stateObj.rafId = 0;
        stateObj.exitGroup.innerHTML = '';
      }
    }

    stateObj.rafId = globalScope.requestAnimationFrame(step);
  }

  function renderSprintBars(container, cars, allCars) {
    if (!container) return;
    container.innerHTML = '';

    if (!cars || cars.length === 0) {
      return;
    }

    var maxHp = Math.max.apply(
      null,
      allCars.map(function (c) {
        return c.horsepower;
      })
    );
    var maxSpeed = Math.max.apply(
      null,
      allCars.map(function (c) {
        return c.topSpeed;
      })
    );
    var maxPwr = Math.max.apply(
      null,
      allCars.map(function (c) {
        return c.powerToWeight;
      })
    );
    var minAccel = Math.min.apply(
      null,
      allCars.map(function (c) {
        return c.accelZeroToHundred;
      })
    );

    var U = getUnits();
    var metrics = [
      {
        title: '最大馬力輸出',
        unitNote: U.getPowerUnitLabel(),
        getRatio: function (c) {
          return c.horsepower / maxHp;
        },
        formatVal: function (c) {
          return U.formatPower(c.horsepower);
        }
      },
      {
        title: U.getZeroToHundredLabel() + ' 加速爆發力',
        unitNote: '秒數越短條越長',
        getRatio: function (c) {
          return Math.min(1, minAccel / c.accelZeroToHundred);
        },
        formatVal: function (c) {
          return U.formatAccel(c.accelZeroToHundred);
        }
      },
      {
        title: '極速推進極限',
        unitNote: U.getSpeedUnitLabel(),
        getRatio: function (c) {
          return c.topSpeed / maxSpeed;
        },
        formatVal: function (c) {
          return U.formatSpeed(c.topSpeed);
        }
      },
      {
        title: '馬力重量比',
        unitNote: U.getPowerToWeightUnitLabel(),
        getRatio: function (c) {
          return c.powerToWeight / maxPwr;
        },
        formatVal: function (c) {
          return U.formatPowerToWeight(c.powerToWeight);
        }
      }
    ];

    metrics.forEach(function (m) {
      var group = document.createElement('div');
      group.className = 'metric-group';

      var head = document.createElement('div');
      head.className = 'metric-group-head';
      head.innerHTML = '<span>' + m.title + '</span><span class="panel-note">' + m.unitNote + '</span>';
      group.appendChild(head);

      cars.forEach(function (car, idx) {
        var color = SLOT_COLORS[idx % SLOT_COLORS.length];
        var pct = Math.max(8, Math.round(m.getRatio(car) * 100));

        var row = document.createElement('div');
        row.className = 'metric-bar-row';
        row.innerHTML =
          '<span class="metric-car-name" title="' +
          car.country +
          ' ' +
          car.model +
          '">' +
          car.country +
          ' · ' +
          car.brand +
          '</span>' +
          '<div class="bar-track"><div class="bar-fill" style="width:' +
          pct +
          '%;background:' +
          color +
          '"></div></div>' +
          '<span class="metric-val tabular-nums">' +
          m.formatVal(car) +
          '</span>';
        group.appendChild(row);
      });

      container.appendChild(group);
    });
  }

  function buildSmoothCurvePath(points) {
    if (!points || points.length === 0) return '';
    if (points.length === 1) {
      return 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
    }

    var d = 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
    for (var i = 0; i < points.length - 1; i++) {
      var p0 = points[i];
      var p1 = points[i + 1];
      var midX = (p0.x + p1.x) / 2;
      d +=
        ' C ' +
        midX.toFixed(1) +
        ' ' +
        p0.y.toFixed(1) +
        ', ' +
        midX.toFixed(1) +
        ' ' +
        p1.y.toFixed(1) +
        ', ' +
        p1.x.toFixed(1) +
        ' ' +
        p1.y.toFixed(1);
    }
    return d;
  }

  function renderLineage(container, car) {
    if (!container || !car || !Array.isArray(car.lineage) || car.lineage.length === 0) {
      return;
    }

    container.innerHTML = '';
    var list = car.lineage.slice().sort(function (a, b) {
      return a.year - b.year;
    });

    var U = getUnits();
    var firstGen = list[0];
    var latestGen = list[list.length - 1];
    var totalGain = latestGen.horsepower - firstGen.horsepower;
    var growthPct =
      firstGen.horsepower > 0 ? Math.round((totalGain / firstGen.horsepower) * 100) : 0;

    // 頂部統計摘要與互動讀數列
    var summaryRow = document.createElement('div');
    summaryRow.className = 'lineage-summary-row';

    var spanMeta = document.createElement('div');
    spanMeta.className = 'lineage-span-meta';
    spanMeta.innerHTML =
      '<span class="tabular-nums">' +
      firstGen.year +
      '–' +
      latestGen.year +
      '</span> · 共 <span class="tabular-nums">' +
      list.length +
      '</span> 個關鍵世代 · 累計進化 <strong class="lineage-gain tabular-nums">' +
      U.formatPowerDelta(totalGain) +
      ' (' +
      (growthPct >= 0 ? '+' : '') +
      growthPct +
      '%)</strong>';

    var focusReadout = document.createElement('div');
    focusReadout.className = 'lineage-focus-readout';
    focusReadout.setAttribute('aria-live', 'polite');

    summaryRow.appendChild(spanMeta);
    summaryRow.appendChild(focusReadout);
    container.appendChild(summaryRow);

    // SVG 馬力演進折線圖
    var chartWrap = document.createElement('div');
    chartWrap.className = 'lineage-chart-wrap';

    var svgW = 680;
    var svgH = 216;
    var pad = { top: 26, right: 34, bottom: 38, left: 58 };
    var plotW = svgW - pad.left - pad.right;
    var plotH = svgH - pad.top - pad.bottom;

    var hpValues = list.map(function (item) {
      return item.horsepower;
    });
    var rawMin = Math.min.apply(null, hpValues);
    var rawMax = Math.max.apply(null, hpValues);
    var yMin = Math.max(0, Math.floor((rawMin * 0.72) / 50) * 50);
    var yMax = Math.ceil((rawMax * 1.12) / 50) * 50;
    if (yMax <= yMin) yMax = yMin + 100;

    var points = list.map(function (item, idx) {
      var ratioX = list.length === 1 ? 0.5 : idx / (list.length - 1);
      var ratioY = (item.horsepower - yMin) / (yMax - yMin);
      return {
        x: pad.left + ratioX * plotW,
        y: pad.top + (1 - ratioY) * plotH,
        item: item,
        idx: idx
      };
    });

    var svg = createSvgElement('svg', {
      viewBox: '0 0 ' + svgW + ' ' + svgH,
      class: 'lineage-svg',
      role: 'img',
      'aria-label': car.brand + ' ' + car.model + ' 歷代馬力進化折線圖'
    });

    var gradId = 'lineage-area-grad-' + String(car.id || 'car').replace(/[^a-z0-9_-]/gi, '');
    var defs = createSvgElement('defs');
    var grad = createSvgElement('linearGradient', {
      id: gradId,
      x1: '0',
      y1: '0',
      x2: '0',
      y2: '1'
    });
    grad.appendChild(
      createSvgElement('stop', {
        offset: '0%',
        'stop-color': '#f59e0b',
        'stop-opacity': '0.28'
      })
    );
    grad.appendChild(
      createSvgElement('stop', {
        offset: '100%',
        'stop-color': '#f59e0b',
        'stop-opacity': '0.0'
      })
    );
    defs.appendChild(grad);
    svg.appendChild(defs);

    var P = getThemePalette();
    // 水平參考網格與 Y 軸刻度
    var gridSteps = 4;
    for (var step = 0; step <= gridSteps; step++) {
      var val = Math.round(yMin + ((yMax - yMin) / gridSteps) * step);
      var gy = pad.top + (1 - step / gridSteps) * plotH;

      svg.appendChild(
        createSvgElement('line', {
          x1: pad.left,
          y1: gy.toFixed(1),
          x2: svgW - pad.right,
          y2: gy.toFixed(1),
          stroke: step === 0 ? P.axisLine : P.gridLine,
          'stroke-dasharray': step === 0 ? 'none' : '3 4',
          'stroke-width': '1'
        })
      );

      var yLabel = createSvgElement('text', {
        x: pad.left - 10,
        y: (gy + 4).toFixed(1),
        fill: P.textMuted,
        'font-size': '11',
        'font-family': 'JetBrains Mono, monospace',
        'text-anchor': 'end'
      });
      yLabel.textContent = U.convertPower(val).toLocaleString('en-US');
      svg.appendChild(yLabel);
    }

    var unitText = createSvgElement('text', {
      x: pad.left - 10,
      y: pad.top - 12,
      fill: P.textMuted,
      'font-size': '10',
      'font-family': 'JetBrains Mono, monospace',
      'text-anchor': 'end'
    });
    unitText.textContent = U.getPowerUnitLabel();
    svg.appendChild(unitText);

    // 曲線面積填色與主折線
    var curvePath = buildSmoothCurvePath(points);
    var baseY = (pad.top + plotH).toFixed(1);
    var areaPath =
      curvePath +
      ' L ' +
      points[points.length - 1].x.toFixed(1) +
      ' ' +
      baseY +
      ' L ' +
      points[0].x.toFixed(1) +
      ' ' +
      baseY +
      ' Z';

    svg.appendChild(
      createSvgElement('path', {
        d: areaPath,
        fill: 'url(#' + gradId + ')'
      })
    );

    svg.appendChild(
      createSvgElement('path', {
        d: curvePath,
        fill: 'none',
        stroke: '#f59e0b',
        'stroke-width': '2.5',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      })
    );

    // 互動對準垂線與光環
    var guideLine = createSvgElement('line', {
      x1: points[0].x.toFixed(1),
      y1: pad.top,
      x2: points[0].x.toFixed(1),
      y2: pad.top + plotH,
      stroke: 'rgba(245, 158, 11, 0.45)',
      'stroke-dasharray': '3 3',
      'stroke-width': '1.2'
    });
    svg.appendChild(guideLine);

    var activeHalo = createSvgElement('circle', {
      cx: points[0].x.toFixed(1),
      cy: points[0].y.toFixed(1),
      r: '10',
      fill: 'rgba(245, 158, 11, 0.18)',
      stroke: 'rgba(245, 158, 11, 0.65)',
      'stroke-width': '1.2'
    });
    svg.appendChild(activeHalo);

    var svgNodeCircles = [];
    var svgValueTexts = [];
    var svgYearTexts = [];
    var timelineEls = [];

    function setActiveGeneration(activeIdx) {
      var pt = points[activeIdx];
      if (!pt) return;

      guideLine.setAttribute('x1', pt.x.toFixed(1));
      guideLine.setAttribute('x2', pt.x.toFixed(1));
      activeHalo.setAttribute('cx', pt.x.toFixed(1));
      activeHalo.setAttribute('cy', pt.y.toFixed(1));

      var prevItem = activeIdx > 0 ? list[activeIdx - 1] : null;
      var stepDelta = prevItem ? pt.item.horsepower - prevItem.horsepower : 0;
      var deltaLabel = !prevItem
        ? '初世代基準'
        : stepDelta !== 0
          ? '較前代 ' + U.formatPowerDelta(stepDelta)
          : '與前代持平';

      focusReadout.innerHTML =
        '<span class="lineage-focus-year tabular-nums">' +
        pt.item.year +
        '</span>' +
        '<span class="lineage-focus-gen">' +
        pt.item.generation +
        '</span>' +
        '<strong class="lineage-focus-hp tabular-nums">' +
        U.formatPower(pt.item.horsepower) +
        '</strong>' +
        '<span class="lineage-focus-delta tabular-nums">(' +
        deltaLabel +
        ')</span>';

      svgNodeCircles.forEach(function (circleEl, idx) {
        var isCurr = idx === activeIdx;
        circleEl.setAttribute('r', isCurr ? '6' : '4.5');
        circleEl.setAttribute('fill', isCurr ? P.accentStrong : P.accent);
      });

      svgValueTexts.forEach(function (txtEl, idx) {
        var isCurr = idx === activeIdx;
        txtEl.setAttribute('fill', isCurr ? P.textPrimary : P.textSecondary);
        txtEl.setAttribute('font-weight', isCurr ? '700' : '500');
      });

      svgYearTexts.forEach(function (txtEl, idx) {
        var isCurr = idx === activeIdx;
        txtEl.setAttribute('fill', isCurr ? P.accentStrong : P.textMuted);
        txtEl.setAttribute('font-weight', isCurr ? '700' : '500');
      });

      timelineEls.forEach(function (liEl, idx) {
        liEl.classList.toggle('is-active', idx === activeIdx);
      });
    }

    // 繪製節點與年份 / 馬力標註
    points.forEach(function (pt, idx) {
      var hpLabel = createSvgElement('text', {
        x: pt.x.toFixed(1),
        y: Math.max(14, pt.y - 12).toFixed(1),
        fill: P.textSecondary,
        'font-size': '11',
        'font-family': 'JetBrains Mono, monospace',
        'text-anchor': 'middle'
      });
      hpLabel.textContent = U.formatPower(pt.item.horsepower);
      svg.appendChild(hpLabel);
      svgValueTexts.push(hpLabel);

      var yearLabel = createSvgElement('text', {
        x: pt.x.toFixed(1),
        y: (svgH - 12).toFixed(1),
        fill: P.textMuted,
        'font-size': '11.5',
        'font-family': 'JetBrains Mono, monospace',
        'text-anchor': 'middle'
      });
      yearLabel.textContent = String(pt.item.year);
      svg.appendChild(yearLabel);
      svgYearTexts.push(yearLabel);

      var dot = createSvgElement('circle', {
        cx: pt.x.toFixed(1),
        cy: pt.y.toFixed(1),
        r: '4.5',
        fill: P.accent,
        stroke: P.dotStroke,
        'stroke-width': '2'
      });
      svg.appendChild(dot);
      svgNodeCircles.push(dot);

      var hit = createSvgElement('circle', {
        cx: pt.x.toFixed(1),
        cy: pt.y.toFixed(1),
        r: '18',
        fill: 'transparent',
        tabindex: '0',
        role: 'button',
        'aria-label': pt.item.year + ' ' + pt.item.generation + ' ' + U.formatPower(pt.item.horsepower),
        style: 'cursor: pointer'
      });
      var tip = createSvgElement('title');
      tip.textContent =
        pt.item.year + ' · ' + pt.item.generation + ' (' + U.formatPower(pt.item.horsepower) + ')';
      hit.appendChild(tip);

      hit.addEventListener('mouseenter', function () {
        setActiveGeneration(idx);
      });
      hit.addEventListener('focus', function () {
        setActiveGeneration(idx);
      });
      hit.addEventListener('click', function () {
        setActiveGeneration(idx);
      });
      hit.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setActiveGeneration(idx);
        }
      });
      svg.appendChild(hit);
    });

    chartWrap.appendChild(svg);
    container.appendChild(chartWrap);

    // 同步時間軸清單
    var timelineList = document.createElement('ol');
    timelineList.className = 'lineage-timeline';

    list.forEach(function (item, idx) {
      var prev = idx > 0 ? list[idx - 1] : null;
      var diff = prev ? item.horsepower - prev.horsepower : 0;
      var diffStr = !prev
        ? '初世代基準'
        : diff !== 0
          ? U.formatPowerDelta(diff)
          : '持平';

      var li = document.createElement('li');
      li.className = 'lineage-item';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lineage-item-btn';
      btn.innerHTML =
        '<div class="lineage-item-head">' +
        '<span class="lineage-year tabular-nums">' +
        item.year +
        '</span>' +
        '<strong class="lineage-gen">' +
        item.generation +
        '</strong>' +
        '<span class="lineage-hp tabular-nums">' +
        U.formatPower(item.horsepower) +
        ' · <em class="lineage-diff">' +
        diffStr +
        '</em></span>' +
        '</div>' +
        '<p class="lineage-highlight">' +
        item.highlight +
        '</p>';

      btn.addEventListener('mouseenter', function () {
        setActiveGeneration(idx);
      });
      btn.addEventListener('focus', function () {
        setActiveGeneration(idx);
      });
      btn.addEventListener('click', function () {
        setActiveGeneration(idx);
      });

      li.appendChild(btn);
      timelineList.appendChild(li);
      timelineEls.push(li);
    });

    container.appendChild(timelineList);
    setActiveGeneration(list.length - 1);
  }

  function getCarUpperSurfaceY(profile, xNorm, wingPitchNorm) {
    // 車身在畫布中的 X 正規化區間 [0, 1]，回傳車身上緣離地高度 (px)
    if (xNorm < 0 || xNorm > 1) return 0;

    if (profile === 'hot-hatch') {
      if (xNorm < 0.14) return 14 + (xNorm / 0.14) * 18;
      if (xNorm < 0.34) return 32 + ((xNorm - 0.14) / 0.2) * 32;
      if (xNorm < 0.78) return 64 - ((xNorm - 0.34) / 0.44) * 3;
      if (xNorm < 0.96) return 61 - ((xNorm - 0.78) / 0.18) * 18;
      return 43 - ((xNorm - 0.96) / 0.04) * 14;
    }

    if (profile === 'low-drag-hyper') {
      if (xNorm < 0.22) return 11 + Math.sin((xNorm / 0.22) * (Math.PI / 2)) * 18;
      if (xNorm < 0.42) return 29 + Math.sin(((xNorm - 0.22) / 0.2) * (Math.PI / 2)) * 22;
      if (xNorm < 0.64) return 51 - ((xNorm - 0.42) / 0.22) * 11;
      if (xNorm < 0.95) return 40 - ((xNorm - 0.64) / 0.31) * 13;
      return 27 + wingPitchNorm * 6;
    }

    if (profile === 'gt-coupe') {
      if (xNorm < 0.25) return 12 + (xNorm / 0.25) * 20;
      if (xNorm < 0.44) return 32 + ((xNorm - 0.25) / 0.19) * 26;
      if (xNorm < 0.68) return 58 - ((xNorm - 0.44) / 0.24) * 13;
      if (xNorm < 0.92) return 45 - ((xNorm - 0.68) / 0.24) * 12;
      return 48 + wingPitchNorm * 9;
    }

    // track-wing / supercar-wing / mid-supercar
    if (xNorm < 0.22) return 10 + Math.sin((xNorm / 0.22) * (Math.PI / 2)) * 17;
    if (xNorm < 0.42) return 27 + Math.sin(((xNorm - 0.22) / 0.2) * (Math.PI / 2)) * 24;
    if (xNorm < 0.65) return 51 - ((xNorm - 0.42) / 0.23) * 13;
    if (xNorm < 0.88) return 38 - ((xNorm - 0.65) / 0.23) * 8;
    if (profile === 'track-wing' || profile === 'supercar-wing') {
      return 46 + wingPitchNorm * 12;
    }
    return 33 + wingPitchNorm * 7;
  }

  function drawWindTunnelCarSilhouette(ctx, carX, groundY, carW, profile, wingPitchNorm, wheelAngle) {
    // 車頭朝左 (x = carX) 迎向左側來流，車尾在右 (x = carX + carW)
    var frontWheelX = carX + carW * 0.21;
    var rearWheelX = carX + carW * 0.78;
    var wheelR = carW * 0.088;
    var wheelY = groundY - wheelR;

    ctx.save();
    ctx.beginPath();

    // 從前下巴起筆（車頭朝右 -> 氣流由左向右吹或車頭朝左？讓車頭朝左迎向左側來流最直覺！）
    // 本設計採「車頭朝左 (x = carX)」直接迎向左側來流，車尾在右 (x = carX + carW)
    ctx.moveTo(carX + 4, groundY - 9);

    var steps = 40;
    for (var s = 0; s <= steps; s++) {
      var xn = s / steps;
      var px = carX + xn * carW;
      var py = groundY - getCarUpperSurfaceY(profile, xn, wingPitchNorm) - 7;
      ctx.lineTo(px, py);
    }

    // 沿車尾垂直收尾至車底擴散器
    ctx.lineTo(carX + carW, groundY - 14);
    ctx.lineTo(carX + carW - 14, groundY - 7);
    ctx.lineTo(carX + 10, groundY - 7);
    ctx.closePath();

    var bodyGrad = ctx.createLinearGradient(carX, groundY - 68, carX + carW, groundY);
    bodyGrad.addColorStop(0, '#1e293b');
    bodyGrad.addColorStop(0.55, '#141c28');
    bodyGrad.addColorStop(1, '#0f1621');
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.stroke();

    // 側窗座艙輪廓
    ctx.beginPath();
    if (profile === 'hot-hatch') {
      ctx.moveTo(carX + carW * 0.28, groundY - 40);
      ctx.lineTo(carX + carW * 0.41, groundY - 62);
      ctx.lineTo(carX + carW * 0.76, groundY - 60);
      ctx.lineTo(carX + carW * 0.85, groundY - 41);
    } else {
      ctx.moveTo(carX + carW * 0.27, groundY - 34);
      ctx.lineTo(carX + carW * 0.43, groundY - 52);
      ctx.lineTo(carX + carW * 0.64, groundY - 45);
      ctx.lineTo(carX + carW * 0.71, groundY - 35);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 主動/固定式尾翼（非低風阻純鰭片車型繪製尾翼翼面，低風阻極速車繪製垂直穩定鰭）
    var tailX = carX + carW;
    if (profile === 'low-drag-hyper') {
      ctx.beginPath();
      ctx.moveTo(tailX - 36, groundY - 34);
      ctx.lineTo(tailX - 4, groundY - 45 - wingPitchNorm * 4);
      ctx.lineTo(tailX + 4, groundY - 31);
      ctx.closePath();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.3)';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (profile !== 'hot-hatch') {
      var wingY = groundY - (profile === 'track-wing' ? 61 : 54) - wingPitchNorm * 6;
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tailX - 24, groundY - 34);
      ctx.lineTo(tailX - 14, wingY + 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(tailX - 10, wingY);
      ctx.rotate(-0.08 - wingPitchNorm * 0.19);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-16, -2, 30, 4);
      ctx.restore();
    }

    // 前擾流下巴與車尾文氏擴散器琥珀高亮線
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(carX - 4, groundY - 8);
    ctx.lineTo(carX + 26, groundY - 8);
    ctx.moveTo(tailX - 34, groundY - 8);
    ctx.lineTo(tailX + 2, groundY - 12);
    ctx.stroke();

    // 繪製前後輪與動態轉動輻條
    [frontWheelX, rearWheelX].forEach(function (wx) {
      ctx.beginPath();
      ctx.arc(wx, wheelY, wheelR, 0, Math.PI * 2);
      ctx.fillStyle = '#090c12';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(wx, wheelY, wheelR * 0.62, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      for (var k = 0; k < 5; k++) {
        var ang = wheelAngle + (k * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(wx, wheelY);
        ctx.lineTo(
          wx + Math.cos(ang) * wheelR * 0.58,
          wheelY + Math.sin(ang) * wheelR * 0.58
        );
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    });

    ctx.restore();
  }

  function renderWindTunnel(container, car) {
    if (!container || !car || !car.aero) return { stop: function () {} };
    container.innerHTML = '';

    var U = getUnits();
    var aero = car.aero;
    var minSpeed = 100;
    var maxSpeed = Math.max(240, car.topSpeed || 320);
    var defaultSpeed = Math.min(maxSpeed, Math.max(minSpeed, Math.round(maxSpeed * 0.78 / 10) * 10));

    var tunnelState = {
      mode: 'standard', // 'low-drag' | 'standard' | 'high-downforce'
      windSpeedKmh: defaultSpeed,
      paused: false,
      stopped: false,
      rafId: 0,
      pointerX: null,
      pointerY: null
    };

    var reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function getModeParams() {
      if (tunnelState.mode === 'low-drag') {
        return {
          label: '低風阻極速模式 (DRS 開啟)',
          cd: aero.lowDragCd,
          dfMult: 0.72,
          wingPitch: 0.15
        };
      }
      if (tunnelState.mode === 'high-downforce') {
        return {
          label: '賽道高下壓力模式',
          cd: aero.highDownforceCd,
          dfMult: 1.18,
          wingPitch: 1.0
        };
      }
      return {
        label: '標準均衡設定',
        cd: aero.dragCd,
        dfMult: 1.0,
        wingPitch: 0.58
      };
    }

    // 頂部控制列：主動空力說明 + 模式切換
    var topBar = document.createElement('div');
    topBar.className = 'wt-top-bar';

    var aeroInfo = document.createElement('div');
    aeroInfo.className = 'wt-aero-info';
    aeroInfo.innerHTML =
      '<span class="wt-active-label">' +
      aero.activeAero +
      '</span>' +
      '<span class="wt-cda-meta tabular-nums">迎風面積 ' +
      aero.frontalArea.toFixed(2) +
      ' m² · 基準 Cd ' +
      aero.dragCd.toFixed(3).replace(/0$/, '') +
      ' · CdA ' +
      (aero.dragCd * aero.frontalArea).toFixed(3) +
      ' m²</span>';

    var modeBar = document.createElement('div');
    modeBar.className = 'segmented-bar wt-mode-bar';
    modeBar.setAttribute('role', 'group');
    modeBar.setAttribute('aria-label', '風洞空力模式切換');

    var modes = [
      { id: 'low-drag', label: '低風阻極速' },
      { id: 'standard', label: '標準均衡' },
      { id: 'high-downforce', label: '賽道高下壓力' }
    ];

    var modeButtons = [];
    modes.forEach(function (m) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seg-btn' + (tunnelState.mode === m.id ? ' is-active' : '');
      btn.textContent = m.label;
      btn.addEventListener('click', function () {
        tunnelState.mode = m.id;
        modeButtons.forEach(function (b, i) {
          b.classList.toggle('is-active', modes[i].id === tunnelState.mode);
        });
        updateTelemetryReadout();
        if (reducedMotion || tunnelState.paused) drawFrame(0);
      });
      modeBar.appendChild(btn);
      modeButtons.push(btn);
    });

    topBar.appendChild(aeroInfo);
    topBar.appendChild(modeBar);
    container.appendChild(topBar);

    // 4 格即時氣動遙測讀數
    var kpiRow = document.createElement('div');
    kpiRow.className = 'wt-kpi-grid';
    kpiRow.innerHTML =
      '<div class="wt-kpi-cell"><span class="telemetry-label">風洞模擬風速</span><strong id="wt-val-speed" class="telemetry-value tabular-nums"></strong></div>' +
      '<div class="wt-kpi-cell"><span class="telemetry-label">即時風阻係數 (Cd)</span><strong id="wt-val-cd" class="telemetry-value tabular-nums wt-cd-accent"></strong></div>' +
      '<div class="wt-kpi-cell"><span class="telemetry-label">動態下壓力</span><strong id="wt-val-df" class="telemetry-value tabular-nums"></strong></div>' +
      '<div class="wt-kpi-cell"><span class="telemetry-label">風阻阻力 / 消耗功率</span><strong id="wt-val-drag" class="telemetry-value tabular-nums"></strong></div>';
    container.appendChild(kpiRow);

    var valSpeedEl = kpiRow.querySelector('#wt-val-speed');
    var valCdEl = kpiRow.querySelector('#wt-val-cd');
    var valDfEl = kpiRow.querySelector('#wt-val-df');
    var valDragEl = kpiRow.querySelector('#wt-val-drag');

    function computeAeroMetrics() {
      var mp = getModeParams();
      var vMs = tunnelState.windSpeedKmh / 3.6;
      var refVMs = (aero.refSpeedKmh || 260) / 3.6;
      var rho = 1.225;
      var dragForceN = 0.5 * rho * vMs * vMs * mp.cd * aero.frontalArea;
      var dragPowerPs = (dragForceN * vMs) / 735.49875;
      var downforceKg = (car.downforceKg || 200) * mp.dfMult * Math.pow(vMs / refVMs, 2);
      return {
        modeLabel: mp.label,
        cd: mp.cd,
        wingPitch: mp.wingPitch,
        dragForceN: Math.round(dragForceN),
        dragPowerPs: Math.round(dragPowerPs),
        downforceKg: Math.round(downforceKg)
      };
    }

    function updateTelemetryReadout() {
      var metrics = computeAeroMetrics();
      if (valSpeedEl) valSpeedEl.textContent = U.formatSpeed(tunnelState.windSpeedKmh);
      if (valCdEl) valCdEl.textContent = metrics.cd.toFixed(3).replace(/0$/, '');
      if (valDfEl) valDfEl.textContent = U.formatWeight(metrics.downforceKg);
      if (valDragEl) {
        valDragEl.textContent =
          metrics.dragForceN.toLocaleString('zh-TW') + ' N · ' + U.formatPower(metrics.dragPowerPs);
      }
      updateCdScalePointer(metrics.cd);
    }

    // 風洞畫布視窗與偵測游標列
    var stage = document.createElement('div');
    stage.className = 'wt-canvas-stage';

    var hudRow = document.createElement('div');
    hudRow.className = 'wt-hud-row';
    var probeLabel = document.createElement('span');
    probeLabel.className = 'wt-probe-readout tabular-nums';
    probeLabel.textContent = '移動游標至風洞氣流中可探測局部流速與氣動分區';

    var pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'wt-pause-btn';
    pauseBtn.textContent = reducedMotion ? '靜態模式' : '暫停氣流';
    if (reducedMotion) {
      tunnelState.paused = true;
      pauseBtn.disabled = true;
    } else {
      pauseBtn.addEventListener('click', function () {
        tunnelState.paused = !tunnelState.paused;
        pauseBtn.textContent = tunnelState.paused ? '恢復氣流' : '暫停氣流';
        if (!tunnelState.paused && !tunnelState.stopped) {
          lastTime = performance.now();
          tunnelState.rafId = window.requestAnimationFrame(tick);
        }
      });
    }

    hudRow.appendChild(probeLabel);
    hudRow.appendChild(pauseBtn);
    stage.appendChild(hudRow);

    var canvas = document.createElement('canvas');
    canvas.className = 'wt-canvas';
    var logicalW = 680;
    var logicalH = 224;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    stage.appendChild(canvas);
    container.appendChild(stage);

    // 速度控制條與預設風速
    var ctrlBar = document.createElement('div');
    ctrlBar.className = 'wt-controls-bar';

    var sliderWrap = document.createElement('div');
    sliderWrap.className = 'wt-slider-wrap';
    var sliderLabel = document.createElement('label');
    sliderLabel.className = 'wt-slider-label';
    sliderLabel.setAttribute('for', 'wt-speed-slider');
    sliderLabel.innerHTML =
      '<span>風洞測試風速調整</span><span class="tabular-nums">' +
      U.convertSpeed(minSpeed) +
      '–' +
      U.formatSpeed(maxSpeed) +
      '</span>';

    var slider = document.createElement('input');
    slider.id = 'wt-speed-slider';
    slider.type = 'range';
    slider.className = 'sim-range';
    slider.min = String(minSpeed);
    slider.max = String(maxSpeed);
    slider.step = '5';
    slider.value = String(tunnelState.windSpeedKmh);

    sliderWrap.appendChild(sliderLabel);
    sliderWrap.appendChild(slider);

    var presetGroup = document.createElement('div');
    presetGroup.className = 'wt-presets';
    var presets = [
      { speed: 120, label: U.convertSpeed(120) + ' 巡航' },
      { speed: Math.min(maxSpeed, 250), label: U.convertSpeed(Math.min(maxSpeed, 250)) + ' 賽道' },
      { speed: maxSpeed, label: U.convertSpeed(maxSpeed) + ' 極速' }
    ];

    presets.forEach(function (p) {
      var pBtn = document.createElement('button');
      pBtn.type = 'button';
      pBtn.className = 'wt-preset-btn tabular-nums';
      pBtn.textContent = p.label;
      pBtn.addEventListener('click', function () {
        tunnelState.windSpeedKmh = p.speed;
        slider.value = String(p.speed);
        updateTelemetryReadout();
        if (tunnelState.paused) drawFrame(0);
      });
      presetGroup.appendChild(pBtn);
    });

    slider.addEventListener('input', function () {
      tunnelState.windSpeedKmh = Number(slider.value) || defaultSpeed;
      updateTelemetryReadout();
      if (tunnelState.paused) drawFrame(0);
    });

    ctrlBar.appendChild(sliderWrap);
    ctrlBar.appendChild(presetGroup);
    container.appendChild(ctrlBar);

    // 全車庫風阻係數 Cd 座標尺比較
    var scaleBox = document.createElement('div');
    scaleBox.className = 'wt-cd-scale-box';
    scaleBox.innerHTML =
      '<div class="wt-cd-scale-head">' +
      '<span>全資料庫風阻係數（Cd）定位</span>' +
      '<span class="tabular-nums">低風阻極速 0.278 ↔ 高下壓力賽道 0.390</span>' +
      '</div>' +
      '<div class="wt-cd-scale-track">' +
      '<div class="wt-cd-scale-fill"></div>' +
      '<div class="wt-cd-scale-marker" id="wt-cd-marker"></div>' +
      '</div>' +
      '<div class="wt-cd-scale-labels tabular-nums">' +
      '<span>0.268 · Jesko 低風阻極限</span>' +
      '<span>0.320 · 現代超跑均衡值</span>' +
      '<span>0.420 · GT3 高下壓力翼面</span>' +
      '</div>';
    container.appendChild(scaleBox);

    var cdMarker = scaleBox.querySelector('#wt-cd-marker');
    function updateCdScalePointer(cdVal) {
      if (!cdMarker) return;
      var pct = Math.max(2, Math.min(98, ((cdVal - 0.26) / (0.43 - 0.26)) * 100));
      cdMarker.style.left = pct.toFixed(1) + '%';
    }

    // Canvas 氣流線條與游標氣動探針幾何設定
    var ctx = canvas.getContext('2d');
    var carW = 290;
    var carX = 165;
    var groundY = 186;
    var phase = 0;
    var wheelAngle = 0;
    var lastTime = performance.now();

    var streamRows = [];
    for (var r = 0; r < 14; r++) {
      streamRows.push({
        baseHeight: 10 + r * 12.2,
        phaseOffset: (r * 0.23) % 1
      });
    }

    function updateProbeText(px, py) {
      if (px === null || py === null) {
        probeLabel.textContent = '移動游標至風洞氣流中可探測局部流速與氣動分區';
        return;
      }
      var xn = (px - carX) / carW;
      var zone = '自由來流區';
      var localMult = 1.0;

      if (xn < -0.04) {
        zone = '前方自由來流層流區';
        localMult = 1.0;
      } else if (xn >= -0.04 && xn < 0.22) {
        zone = '車鼻駐點分流與下巴進氣區';
        localMult = py > groundY - 22 ? 1.12 : 0.78;
      } else if (xn >= 0.22 && xn < 0.68) {
        zone = py > groundY - 20 ? '車底平底板高速負壓通道' : '座艙頂部低壓加速區';
        localMult = py > groundY - 20 ? 1.24 : 1.18;
      } else if (xn >= 0.68 && xn <= 1.04) {
        zone = py > groundY - 25 ? '車尾擴散器引流區' : '尾翼負壓下洗區';
        localMult = 1.08;
      } else {
        zone = '車尾低壓紊流尾跡區';
        localMult = 0.66;
      }

      var localSpeed = Math.round(tunnelState.windSpeedKmh * localMult);
      probeLabel.textContent =
        '氣流探針：' + zone + ' · 局部推算流速 ' + U.formatSpeed(localSpeed);
    }

    canvas.addEventListener('pointermove', function (e) {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      tunnelState.pointerX = ((e.clientX - rect.left) / rect.width) * logicalW;
      tunnelState.pointerY = ((e.clientY - rect.top) / rect.height) * logicalH;
      updateProbeText(tunnelState.pointerX, tunnelState.pointerY);
      if (tunnelState.paused) drawFrame(0);
    });

    canvas.addEventListener('pointerleave', function () {
      tunnelState.pointerX = null;
      tunnelState.pointerY = null;
      updateProbeText(null, null);
      if (tunnelState.paused) drawFrame(0);
    });

    function drawFrame(dtSec) {
      if (!ctx) return;
      var metrics = computeAeroMetrics();
      var speedRatio = tunnelState.windSpeedKmh / 240;
      var cdRatio = Math.max(0.15, Math.min(1.2, (metrics.cd - 0.25) / 0.18));

      phase = (phase + dtSec * speedRatio * 1.45) % 1;
      wheelAngle = (wheelAngle - dtSec * speedRatio * 10.5) % (Math.PI * 2);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, logicalW, logicalH);

      // 風洞背景與測站網格
      var bgGrad = ctx.createLinearGradient(0, 0, 0, logicalH);
      bgGrad.addColorStop(0, '#090d14');
      bgGrad.addColorStop(1, '#0e1420');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, logicalW, logicalH);

      ctx.strokeStyle = 'rgba(248, 250, 252, 0.05)';
      ctx.lineWidth = 1;
      for (var gx = 40; gx < logicalW; gx += 64) {
        ctx.beginPath();
        ctx.moveTo(gx, 16);
        ctx.lineTo(gx, groundY);
        ctx.stroke();
      }
      for (var gy = 34; gy < groundY; gy += 38) {
        ctx.beginPath();
        ctx.moveTo(16, gy);
        ctx.lineTo(logicalW - 16, gy);
        ctx.stroke();
      }

      // 風洞滾動測試地面線
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(12, groundY);
      ctx.lineTo(logicalW - 12, groundY);
      ctx.stroke();

      // 移動路面刻痕提示風速感
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 1.2;
      var tickSpacing = 46;
      var tickShift = (phase * tickSpacing * 3) % tickSpacing;
      for (var tx = 20 + tickShift; tx < logicalW - 20; tx += tickSpacing) {
        ctx.beginPath();
        ctx.moveTo(tx, groundY + 6);
        ctx.lineTo(tx + 12, groundY + 6);
        ctx.stroke();
      }

      // 繪製流線 (Streamlines)
      var segCount = 46;
      streamRows.forEach(function (row, rowIdx) {
        var baseH = row.baseHeight;
        var isUnderbody = baseH < 12;

        ctx.beginPath();
        var pts = [];

        for (var i = 0; i <= segCount; i++) {
          var x = 14 + (i / segCount) * (logicalW - 28);
          var xn = (x - carX) / carW;
          var y = groundY - baseH;

          if (isUnderbody) {
            // 車底貼地文氏高速通道流線
            if (xn > -0.1 && xn < 1.05) {
              var venturiDip = Math.sin(Math.max(0, Math.min(1, xn)) * Math.PI) * 3.2;
              y = groundY - Math.max(3, baseH - venturiDip);
            }
          } else {
            // 車身上方流線平滑繞流偏折
            var bodyTop = 0;
            if (xn >= -0.18 && xn <= 1.15) {
              var clampedXn = Math.max(0, Math.min(1, xn));
              bodyTop = getCarUpperSurfaceY(aero.bodyProfile, clampedXn, metrics.wingPitch);
              var edgeEase = 1;
              if (xn < 0) edgeEase = 1 - Math.abs(xn) / 0.18;
              else if (xn > 1) edgeEase = 1 - (xn - 1) / 0.15;
              edgeEase = Math.max(0, edgeEase * edgeEase * (3 - 2 * edgeEase));

              var influence = Math.exp(-Math.max(0, baseH - 20) / 88);
              var liftPx = bodyTop * edgeEase * influence * 0.92;
              y = Math.min(y, groundY - baseH - liftPx);
            }

            // 車尾擾流尾跡波紋（與 Cd 係數成正比）
            if (xn > 0.92 && baseH < 86) {
              var wakeFade = Math.max(0, 1 - (xn - 0.92) / 0.95) * (1 - baseH / 95);
              var wakeAmp = (2.5 + cdRatio * 9.5) * wakeFade;
              var waveFreq = 13;
              var wavePhase = xn * waveFreq - phase * Math.PI * 6 + rowIdx * 0.9;
              y += Math.sin(wavePhase) * wakeAmp - metrics.wingPitch * 6 * wakeFade;
            }
          }

          pts.push({ x: x, y: y, xn: xn });
        }

        // 依氣流區域分層設色（來流青藍 -> 加速區琥珀 -> 尾跡淡紅）
        var lineGrad = ctx.createLinearGradient(14, 0, logicalW - 14, 0);
        lineGrad.addColorStop(0, 'rgba(56, 189, 248, 0.15)');
        lineGrad.addColorStop(0.24, 'rgba(56, 189, 248, 0.65)');
        lineGrad.addColorStop(0.48, 'rgba(245, 158, 11, 0.85)');
        lineGrad.addColorStop(0.72, 'rgba(251, 113, 133, ' + (0.28 + cdRatio * 0.42).toFixed(2) + ')');
        lineGrad.addColorStop(1, 'rgba(56, 189, 248, 0.12)');

        ctx.moveTo(pts[0].x, pts[0].y);
        for (var p = 1; p < pts.length; p++) {
          ctx.lineTo(pts[p].x, pts[p].y);
        }
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = rowIdx % 3 === 0 ? 1.5 : 1.05;
        ctx.stroke();

        // 沿流線移動的高亮空氣粒子
        if (!reducedMotion) {
          for (var d = 0; d < 2; d++) {
            var u = (phase + row.phaseOffset + d * 0.5) % 1;
            var segFloat = u * (pts.length - 1);
            var idx0 = Math.floor(segFloat);
            var idx1 = Math.min(pts.length - 1, idx0 + 1);
            var frac = segFloat - idx0;
            var dx = pts[idx0].x + (pts[idx1].x - pts[idx0].x) * frac;
            var dy = pts[idx0].y + (pts[idx1].y - pts[idx0].y) * frac;

            ctx.beginPath();
            ctx.arc(dx, dy, 2.1, 0, Math.PI * 2);
            var isPeak = dx > carX + carW * 0.2 && dx < carX + carW * 0.95;
            ctx.fillStyle = isPeak ? '#fbbf24' : '#7dd3fc';
            ctx.fill();
          }
        }
      });

      // 繪製主車身輪廓
      drawWindTunnelCarSilhouette(
        ctx,
        carX,
        groundY,
        carW,
        aero.bodyProfile,
        metrics.wingPitch,
        wheelAngle
      );

      // 下壓力向量箭頭（隨即時下壓力強度縮放）
      var dfScale = Math.max(0.3, Math.min(1.25, metrics.downforceKg / 700));
      var arrowLen = 18 + dfScale * 26;
      [
        { x: carX + 36, y: groundY - 34, label: '前軸下壓' },
        { x: carX + carW - 16, y: groundY - 68 - metrics.wingPitch * 8, label: '尾翼下壓' }
      ].forEach(function (arrow) {
        var topY = arrow.y - arrowLen;
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(arrow.x, topY);
        ctx.lineTo(arrow.x, arrow.y);
        ctx.moveTo(arrow.x - 4.5, arrow.y - 6);
        ctx.lineTo(arrow.x, arrow.y);
        ctx.lineTo(arrow.x + 4.5, arrow.y - 6);
        ctx.stroke();

        ctx.fillStyle = 'rgba(251, 191, 36, 0.92)';
        ctx.font = '10px Noto Sans TC, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(arrow.label, arrow.x, topY - 5);
      });

      // 游標氣動探針線
      if (tunnelState.pointerX !== null) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tunnelState.pointerX, 12);
        ctx.lineTo(tunnelState.pointerX, groundY);
        ctx.stroke();
        ctx.setLineDash([]);

        if (tunnelState.pointerY !== null) {
          ctx.beginPath();
          ctx.arc(tunnelState.pointerX, tunnelState.pointerY, 4, 0, Math.PI * 2);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    function tick(now) {
      if (tunnelState.stopped || !canvas.isConnected) return;
      var dtSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      drawFrame(dtSec);
      if (!tunnelState.paused && !tunnelState.stopped) {
        tunnelState.rafId = window.requestAnimationFrame(tick);
      }
    }

    updateTelemetryReadout();
    drawFrame(0);
    if (!tunnelState.paused) {
      tunnelState.rafId = window.requestAnimationFrame(tick);
    }

    return {
      stop: function () {
        tunnelState.stopped = true;
        if (tunnelState.rafId) {
          window.cancelAnimationFrame(tunnelState.rafId);
          tunnelState.rafId = 0;
        }
      }
    };
  }

  function renderScatterPlot(container, legendContainer, readoutEl, cars, options) {
    if (!container || !legendContainer) return;
    container.innerHTML = '';
    legendContainer.innerHTML = '';

    var opts = options || {};
    var U = getUnits();
    var P = getThemePalette();
    var onSelectCar = typeof opts.onSelectCar === 'function' ? opts.onSelectCar : null;
    var customCar = opts.customCar || null;
    var noteEl = opts.noteEl || null;
    var xKey = opts.xAxis || 'horsepower';
    var yKey = opts.yAxis || 'topSpeed';
    var ptFilter = opts.powertrainFilter || 'all';
    var brandCatFilter = opts.brandCategoryFilter || 'all';
    var onToggleBrandCat = typeof opts.onToggleBrandCategory === 'function' ? opts.onToggleBrandCategory : null;

    var AXIS_META = {
      horsepower: {
        label: function () { return '最大馬力 (' + U.getPowerUnitLabel() + ')'; },
        getRaw: function (c) { return typeof c.horsepower === 'number' ? c.horsepower : null; },
        formatTick: function (v) { return U.convertPower(v).toLocaleString('en-US'); },
        formatVal: function (v) { return U.formatPower(v); }
      },
      torque: {
        label: function () { return '峰值扭力 (' + U.getTorqueUnitLabel() + ')'; },
        getRaw: function (c) { return typeof c.torque === 'number' ? c.torque : null; },
        formatTick: function (v) { return U.convertTorque(v).toLocaleString('en-US'); },
        formatVal: function (v) { return U.formatTorque(v); }
      },
      curbWeight: {
        label: function () { return '整備車重 (' + U.getWeightUnitLabel() + ')'; },
        getRaw: function (c) { return typeof c.curbWeight === 'number' ? c.curbWeight : null; },
        formatTick: function (v) { return U.convertWeight(v).toLocaleString('en-US'); },
        formatVal: function (v) { return U.formatWeight(v); }
      },
      year: {
        label: function () { return '出廠年份'; },
        getRaw: function (c) { return typeof c.year === 'number' ? c.year : null; },
        formatTick: function (v) { return String(Math.round(v)); },
        formatVal: function (v) { return Math.round(v) + ' 年式'; }
      },
      priceUsdK: {
        label: function () { return '參考售價 (' + (U.getCurrencyUnitHeaderLabel ? U.getCurrencyUnitHeaderLabel() : '萬 USD') + ')'; },
        getRaw: function (c) { return typeof c.priceUsdK === 'number' ? c.priceUsdK : null; },
        formatTick: function (v) { return U.formatPriceCompact ? U.formatPriceCompact(v) : '$' + (v / 10).toFixed(v >= 1000 ? 0 : 1); },
        formatVal: function (v) { return U.formatPrice ? U.formatPrice(v) : '$' + (v / 10).toFixed(v >= 1000 ? 0 : 1) + ' 萬 USD'; }
      },
      dragCd: {
        label: function () { return '風阻係數 (Cd)'; },
        getRaw: function (c) { return c.aero && typeof c.aero.dragCd === 'number' ? c.aero.dragCd : null; },
        formatTick: function (v) { return v.toFixed(2); },
        formatVal: function (v) { return v.toFixed(3).replace(/0$/, '') + ' Cd'; }
      },
      powerToWeight: {
        label: function () { return '推重比 (' + U.getPowerToWeightUnitLabel() + ')'; },
        getRaw: function (c) { return typeof c.powerToWeight === 'number' ? c.powerToWeight : null; },
        formatTick: function (v) { return U.convertPowerToWeight(v).toLocaleString('en-US'); },
        formatVal: function (v) { return U.formatPowerToWeight(v); }
      },
      topSpeed: {
        label: function () { return '最高極速 (' + U.getSpeedUnitLabel() + ')'; },
        getRaw: function (c) { return typeof c.topSpeed === 'number' ? c.topSpeed : null; },
        formatTick: function (v) { return U.convertSpeed(v).toLocaleString('en-US'); },
        formatVal: function (v) { return U.formatSpeed(v); }
      },
      accelZeroToHundred: {
        label: function () { return U.getZeroToHundredLabel() + ' 加速 (秒)'; },
        getRaw: function (c) { return typeof c.accelZeroToHundred === 'number' ? c.accelZeroToHundred : null; },
        formatTick: function (v) { return v.toFixed(1); },
        formatVal: function (v) { return U.formatAccel(v); }
      },
      quarterMileSec: {
        label: function () { return '0–400m 零四 (秒)'; },
        getRaw: function (c) { return typeof c.quarterMileSec === 'number' ? c.quarterMileSec : null; },
        formatTick: function (v) { return v.toFixed(1); },
        formatVal: function (v) { return Number(v).toFixed(2).replace(/0$/, '') + ' 秒'; }
      },
      nurburgringSeconds: {
        label: function () { return '紐柏林北環單圈 (秒)'; },
        getRaw: function (c) {
          return c.nurburgring && typeof c.nurburgring.lapSeconds === 'number'
            ? c.nurburgring.lapSeconds
            : null;
        },
        formatTick: function (v) {
          var mins = Math.floor(v / 60);
          var secs = Math.round(v % 60);
          return mins + ':' + String(secs).padStart(2, '0');
        },
        formatVal: function (v, c) {
          return c.nurburgring && c.nurburgring.lapDisplay ? c.nurburgring.lapDisplay : v.toFixed(1) + ' s';
        }
      },
      downforceKg: {
        label: function () { return '動態下壓力 (' + U.getWeightUnitLabel() + ')'; },
        getRaw: function (c) { return typeof c.downforceKg === 'number' ? c.downforceKg : null; },
        formatTick: function (v) { return U.convertWeight(v).toLocaleString('en-US'); },
        formatVal: function (v) { return U.formatWeight(v); }
      }
    };

    var xMeta = AXIS_META[xKey] || AXIS_META.horsepower;
    var yMeta = AXIS_META[yKey] || AXIS_META.topSpeed;

    var rawDataset = (Array.isArray(cars) ? cars : []).filter(function (c) {
      if (ptFilter !== 'all' && c.powertrainType !== ptFilter) return false;
      if (brandCatFilter !== 'all' && c.brandCategory !== brandCatFilter) return false;
      return true;
    });
    if (customCar && (ptFilter === 'all' || customCar.powertrainType === ptFilter)) {
      rawDataset.push(customCar);
    }

    var dataset = [];
    var skippedCount = 0;
    rawDataset.forEach(function (c) {
      var xv = xMeta.getRaw(c);
      var yv = yMeta.getRaw(c);
      if (typeof xv === 'number' && !isNaN(xv) && typeof yv === 'number' && !isNaN(yv)) {
        dataset.push({ car: c, xVal: xv, yVal: yv });
      } else {
        skippedCount += 1;
      }
    });

    if (noteEl) {
      if (skippedCount > 0) {
        noteEl.textContent =
          '目前組合已略過 ' + skippedCount + ' 輛缺乏該項官方數據的車款（例如未公布北環單圈或自訂車款售價）。';
      } else {
        noteEl.textContent = '';
      }
    }

    var brandCats = Array.isArray(globalScope.BRAND_CATEGORIES) ? globalScope.BRAND_CATEGORIES : [];
    var BRAND_COLOR_MAP = {};
    var BRAND_LABEL_MAP = {};
    brandCats.forEach(function (cat) {
      BRAND_COLOR_MAP[cat.key] = P.isLight ? cat.colorLight : cat.colorDark;
      BRAND_LABEL_MAP[cat.key] = cat.label;
    });

    function buildScatterLegend() {
      brandCats.forEach(function (cat) {
        var isSelected = brandCatFilter === cat.key;
        var isDimmed = brandCatFilter !== 'all' && !isSelected;
        var color = P.isLight ? cat.colorLight : cat.colorDark;
        if (onToggleBrandCat) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'legend-chip-btn' + (isSelected ? ' is-active' : '') + (isDimmed ? ' is-dimmed' : '');
          btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
          btn.innerHTML =
            '<span class="legend-swatch" style="background:' +
            color +
            '"></span><span>' +
            cat.label +
            '</span>';
          btn.addEventListener('click', function () {
            onToggleBrandCat(isSelected ? 'all' : cat.key);
          });
          legendContainer.appendChild(btn);
        } else {
          var item = document.createElement('div');
          item.className = 'legend-item';
          item.innerHTML =
            '<span class="legend-swatch" style="background:' +
            color +
            '"></span><span>' +
            cat.label +
            '</span>';
          legendContainer.appendChild(item);
        }
      });

      if (customCar && (ptFilter === 'all' || customCar.powertrainType === ptFilter)) {
        var customItem = document.createElement('div');
        customItem.className = 'legend-item';
        customItem.innerHTML =
          '<span class="legend-diamond" aria-hidden="true"></span><span>自訂試算車款</span>';
        legendContainer.appendChild(customItem);
      }
    }

    if (dataset.length === 0) {
      container.innerHTML = '<p class="panel-note" style="padding:20px;text-align:center;">目前篩選條件下無可繪製的車款數據，請切換品牌分類、動力篩選或座標軸。</p>';
      buildScatterLegend();
      return;
    }

    var svgW = 760;
    var svgH = 330;
    var pad = { top: 26, right: 36, bottom: 48, left: 74 };
    var plotW = svgW - pad.left - pad.right;
    var plotH = svgH - pad.top - pad.bottom;

    var xVals = dataset.map(function (d) { return d.xVal; });
    var yVals = dataset.map(function (d) { return d.yVal; });
    var rawPwrs = dataset.map(function (d) { return d.car.powerToWeight || 400; });

    var xRawMin = Math.min.apply(null, xVals);
    var xRawMax = Math.max.apply(null, xVals);
    var xSpan = Math.max(xRawMax - xRawMin, xKey === 'dragCd' ? 0.04 : 1);
    var minX = xRawMin - xSpan * 0.1;
    var maxX = xRawMax + xSpan * 0.1;
    if (minX < 0 && xKey !== 'dragCd') minX = 0;

    var yRawMin = Math.min.apply(null, yVals);
    var yRawMax = Math.max.apply(null, yVals);
    var ySpan = Math.max(yRawMax - yRawMin, yKey === 'accelZeroToHundred' ? 0.5 : 1);
    var minY = yRawMin - ySpan * 0.12;
    var maxY = yRawMax + ySpan * 0.12;
    if (minY < 0) minY = 0;

    var minPwr = Math.min.apply(null, rawPwrs);
    var maxPwr = Math.max.apply(null, rawPwrs);

    function mapX(v) {
      return pad.left + ((v - minX) / (maxX - minX)) * plotW;
    }

    function mapY(v) {
      return pad.top + (1 - (v - minY) / (maxY - minY)) * plotH;
    }

    function mapR(pwr) {
      if (maxPwr <= minPwr) return 9;
      var t = (pwr - minPwr) / (maxPwr - minPwr);
      return 6.5 + Math.sqrt(Math.max(0, t)) * 8.5;
    }

    var svg = createSvgElement('svg', {
      viewBox: '0 0 ' + svgW + ' ' + svgH,
      class: 'scatter-svg',
      role: 'img',
      'aria-label': xMeta.label() + ' 與 ' + yMeta.label() + ' 分佈散佈圖'
    });

    // 網格與軸刻度
    var xSteps = 5;
    for (var xi = 0; xi <= xSteps; xi++) {
      var xTick = minX + ((maxX - minX) / xSteps) * xi;
      var xPos = mapX(xTick);
      svg.appendChild(
        createSvgElement('line', {
          x1: xPos.toFixed(1),
          y1: pad.top,
          x2: xPos.toFixed(1),
          y2: (pad.top + plotH).toFixed(1),
          stroke: xi === 0 ? P.axisLine : P.gridLine,
          'stroke-dasharray': xi === 0 ? 'none' : '3 4',
          'stroke-width': '1'
        })
      );
      var xLabel = createSvgElement('text', {
        x: xPos.toFixed(1),
        y: (pad.top + plotH + 18).toFixed(1),
        fill: P.textMuted,
        'font-size': '11',
        'font-family': 'JetBrains Mono, monospace',
        'text-anchor': 'middle'
      });
      xLabel.textContent = xMeta.formatTick(xTick);
      svg.appendChild(xLabel);
    }

    var ySteps = 4;
    for (var yi = 0; yi <= ySteps; yi++) {
      var yTick = minY + ((maxY - minY) / ySteps) * yi;
      var yPos = mapY(yTick);
      svg.appendChild(
        createSvgElement('line', {
          x1: pad.left,
          y1: yPos.toFixed(1),
          x2: (pad.left + plotW).toFixed(1),
          y2: yPos.toFixed(1),
          stroke: yi === 0 ? P.axisLine : P.gridLine,
          'stroke-dasharray': yi === 0 ? 'none' : '3 4',
          'stroke-width': '1'
        })
      );
      var yLabel = createSvgElement('text', {
        x: (pad.left - 10).toFixed(1),
        y: (yPos + 4).toFixed(1),
        fill: P.textMuted,
        'font-size': '11',
        'font-family': 'JetBrains Mono, monospace',
        'text-anchor': 'end'
      });
      yLabel.textContent = yMeta.formatTick(yTick);
      svg.appendChild(yLabel);
    }

    // 軸名稱
    var xAxisTitle = createSvgElement('text', {
      x: (pad.left + plotW / 2).toFixed(1),
      y: String(svgH - 10),
      fill: P.textSecondary,
      'font-size': '11.5',
      'font-weight': '500',
      'text-anchor': 'middle'
    });
    xAxisTitle.textContent = xMeta.label();
    svg.appendChild(xAxisTitle);

    var yAxisTitle = createSvgElement('text', {
      x: '16',
      y: (pad.top + plotH / 2).toFixed(1),
      fill: P.textSecondary,
      'font-size': '11.5',
      'font-weight': '500',
      'text-anchor': 'middle',
      transform: 'rotate(-90 16 ' + (pad.top + plotH / 2).toFixed(1) + ')'
    });
    yAxisTitle.textContent = yMeta.label();
    svg.appendChild(yAxisTitle);

    // 動態準心線
    var crossV = createSvgElement('line', {
      x1: pad.left,
      y1: pad.top,
      x2: pad.left,
      y2: pad.top + plotH,
      stroke: P.crosshair,
      'stroke-dasharray': '3 3',
      'stroke-width': '1',
      opacity: '0'
    });
    var crossH = createSvgElement('line', {
      x1: pad.left,
      y1: pad.top,
      x2: pad.left + plotW,
      y2: pad.top,
      stroke: P.crosshair,
      'stroke-dasharray': '3 3',
      'stroke-width': '1',
      opacity: '0'
    });
    svg.appendChild(crossV);
    svg.appendChild(crossH);

    function setReadout(entry, isCustom) {
      if (!readoutEl) return;
      var car = entry.car;
      var catTxt = !isCustom && car.brandCategoryLabel ? ' [' + car.brandCategoryLabel + ']' : '';
      var labelPrefix = isCustom
        ? '自訂試算 · ' + car.brand
        : car.country + ' · ' + car.brand + ' ' + car.model + catTxt;
      readoutEl.textContent =
        labelPrefix +
        ' ｜ ' +
        xMeta.label() +
        '：' +
        xMeta.formatVal(entry.xVal, car) +
        ' · ' +
        yMeta.label() +
        '：' +
        yMeta.formatVal(entry.yVal, car) +
        ' · 推重比 ' +
        U.formatPowerToWeight(car.powerToWeight);
    }

    var defaultHint = '移動游標至氣泡查看品牌分類與座標落點，點擊可直接開啟規格檔案';
    if (readoutEl) readoutEl.textContent = defaultHint;

    function clearReadout() {
      crossV.setAttribute('opacity', '0');
      crossH.setAttribute('opacity', '0');
      if (readoutEl) readoutEl.textContent = defaultHint;
    }

    var visibleCarIds = dataset
      .filter(function (d) { return !(customCar && d.car.id === customCar.id); })
      .map(function (d) { return d.car.id; });

    // 先以推重比排序決定預設標籤顯示優先順序（避免重疊）
    var labelOrder = dataset.slice().sort(function (a, b) {
      var aCustom = customCar && a.car.id === customCar.id ? 1 : 0;
      var bCustom = customCar && b.car.id === customCar.id ? 1 : 0;
      if (aCustom !== bCustom) return bCustom - aCustom;
      return (b.car.powerToWeight || 0) - (a.car.powerToWeight || 0);
    });
    var placedRects = [];
    var showLabelIds = {};
    labelOrder.forEach(function (entry) {
      var isCustom = customCar && entry.car.id === customCar.id;
      var cx = mapX(entry.xVal);
      var cy = mapY(entry.yVal);
      var r = mapR(entry.car.powerToWeight);
      var labelTxt = isCustom ? '自訂試算' : entry.car.brand.split(' ')[0];
      var estW = Math.max(28, labelTxt.length * 6.8 + 6);
      var estH = 13;
      var labelY = cy - (isCustom ? 15 : r + 6);
      if (labelY < pad.top + 10) labelY = cy + (isCustom ? 20 : r + 13);
      var rect = {
        x1: cx - estW / 2,
        x2: cx + estW / 2,
        y1: labelY - estH,
        y2: labelY + 2
      };
      var collides = placedRects.some(function (pr) {
        return !(rect.x2 < pr.x1 || rect.x1 > pr.x2 || rect.y2 < pr.y1 || rect.y1 > pr.y2);
      });
      if (isCustom || !collides) {
        placedRects.push(rect);
        showLabelIds[entry.car.id] = true;
      }
    });

    dataset.forEach(function (entry) {
      var car = entry.car;
      var isCustom = customCar && car.id === customCar.id;
      var cx = mapX(entry.xVal);
      var cy = mapY(entry.yVal);
      var r = mapR(car.powerToWeight);
      var color = BRAND_COLOR_MAP[car.brandCategory] || P.accent;

      var g = createSvgElement('g', {
        class: 'scatter-node' + (isCustom ? ' is-custom' : ''),
        tabindex: '0',
        role: 'button',
        'aria-label':
          (isCustom
            ? '自訂試算 ' + car.brand
            : car.country + ' ' + car.brand + ' ' + car.model + (car.brandCategoryLabel ? '（' + car.brandCategoryLabel + '）' : '')) +
          '，' +
          xMeta.formatVal(entry.xVal, car) +
          '，' +
          yMeta.formatVal(entry.yVal, car),
        style: 'cursor: pointer'
      });

      if (isCustom) {
        var diamond = createSvgElement('polygon', {
          points:
            cx.toFixed(1) + ',' + (cy - 11).toFixed(1) + ' ' +
            (cx + 11).toFixed(1) + ',' + cy.toFixed(1) + ' ' +
            cx.toFixed(1) + ',' + (cy + 11).toFixed(1) + ' ' +
            (cx - 11).toFixed(1) + ',' + cy.toFixed(1),
          fill: P.isLight ? 'rgba(217, 119, 6, 0.25)' : 'rgba(245, 158, 11, 0.25)',
          stroke: P.textPrimary,
          'stroke-width': '2'
        });
        var centerDot = createSvgElement('circle', {
          cx: cx.toFixed(1),
          cy: cy.toFixed(1),
          r: '3',
          fill: P.accent
        });
        g.appendChild(diamond);
        g.appendChild(centerDot);
      } else {
        var circle = createSvgElement('circle', {
          cx: cx.toFixed(1),
          cy: cy.toFixed(1),
          r: r.toFixed(1),
          fill: color,
          'fill-opacity': P.isLight ? '0.28' : '0.34',
          stroke: color,
          'stroke-width': '2'
        });
        var core = createSvgElement('circle', {
          cx: cx.toFixed(1),
          cy: cy.toFixed(1),
          r: '2.2',
          fill: P.textPrimary
        });
        g.appendChild(circle);
        g.appendChild(core);
      }

      var tagText = isCustom ? '自訂試算' : car.brand.split(' ')[0];
      var labelY = cy - (isCustom ? 15 : r + 6);
      if (labelY < pad.top + 10) labelY = cy + (isCustom ? 20 : r + 13);

      var nameTag = createSvgElement('text', {
        x: cx.toFixed(1),
        y: labelY.toFixed(1),
        fill: isCustom ? P.textPrimary : P.textSecondary,
        'font-size': '10',
        'font-weight': isCustom ? '700' : '600',
        'text-anchor': 'middle',
        'pointer-events': 'none',
        class: showLabelIds[car.id] ? 'scatter-label-default' : 'scatter-label-hover'
      });
      nameTag.textContent = tagText;
      g.appendChild(nameTag);

      var tip = createSvgElement('title');
      tip.textContent =
        (isCustom
          ? '自訂試算 · ' + car.brand
          : car.country + ' · ' + car.brand + ' ' + car.model + ' [' + (BRAND_LABEL_MAP[car.brandCategory] || '') + ']') +
        ' (' +
        xMeta.formatVal(entry.xVal, car) +
        ', ' +
        yMeta.formatVal(entry.yVal, car) +
        ')';
      g.appendChild(tip);

      function activate() {
        crossV.setAttribute('x1', cx.toFixed(1));
        crossV.setAttribute('x2', cx.toFixed(1));
        crossV.setAttribute('opacity', '1');
        crossH.setAttribute('y1', cy.toFixed(1));
        crossH.setAttribute('y2', cy.toFixed(1));
        crossH.setAttribute('opacity', '1');
        g.classList.add('is-hovered');
        setReadout(entry, isCustom);
      }

      function deactivate() {
        g.classList.remove('is-hovered');
        clearReadout();
      }

      g.addEventListener('mouseenter', activate);
      g.addEventListener('focus', activate);
      g.addEventListener('mouseleave', deactivate);
      g.addEventListener('blur', deactivate);
      g.addEventListener('click', function () {
        activate();
        if (onSelectCar) onSelectCar(car, isCustom, visibleCarIds);
      });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
          if (onSelectCar) onSelectCar(car, isCustom, visibleCarIds);
        }
      });

      svg.appendChild(g);
    });

    container.appendChild(svg);
    buildScatterLegend();
  }

  function renderDragRaceSimulator(controlsContainer, stageContainer, cars) {
    if (!controlsContainer || !stageContainer) return { stop: function () {} };
    controlsContainer.innerHTML = '';
    stageContainer.innerHTML = '';

    if (!cars || cars.length === 0) {
      stageContainer.innerHTML = '<p class="panel-note">請選擇至少兩輛車以開始直線加速模擬。</p>';
      return { stop: function () {} };
    }

    var U = getUnits();
    var reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var raceState = {
      mode: 'qmile', // 'sprint100' | 'sprint200' | 'qmile'
      speedScale: 1,
      elapsed: 0,
      running: false,
      stopped: false,
      rafId: 0,
      lastTs: 0
    };

    function getModeSpec() {
      if (raceState.mode === 'sprint100') {
        return {
          key: 'sprint100',
          label: U.getZeroToHundredLabel(),
          targetSpeedKmh: 100,
          targetDistM: null,
          getFinishTime: function (c) { return c.accelZeroToHundred || 3.2; },
          getTrapSpeedKmh: function () { return 100; }
        };
      }
      if (raceState.mode === 'sprint200') {
        return {
          key: 'sprint200',
          label: U.getZeroToTwoHundredLabel(),
          targetSpeedKmh: 200,
          targetDistM: null,
          getFinishTime: function (c) { return c.accelZeroToTwoHundred || 9.0; },
          getTrapSpeedKmh: function () { return 200; }
        };
      }
      return {
        key: 'qmile',
        label: '0–400m 零四',
        targetSpeedKmh: null,
        targetDistM: 400,
        getFinishTime: function (c) {
          return typeof c.quarterMileSec === 'number'
            ? c.quarterMileSec
            : Number((c.accelZeroToHundred * 1.45 + 6.4).toFixed(2));
        },
        getTrapSpeedKmh: function (c) {
          return typeof c.quarterMileSpeedKmh === 'number'
            ? c.quarterMileSpeedKmh
            : Math.min(c.topSpeed || 300, Math.round(180 + (c.horsepower || 600) * 0.055));
        }
      };
    }

    function computeLaneMetrics(car, t, spec) {
      var finishTime = spec.getFinishTime(car);
      var ratio = Math.max(0, Math.min(1, t / Math.max(0.1, finishTime)));
      // 模擬加速曲線（起步扭力爆發較快，尾段受風阻略緩）
      var speedPct = Math.pow(ratio, 0.72);
      var distPct = spec.targetDistM ? Math.pow(ratio, 1.52) : ratio;
      var trapSpeed = spec.getTrapSpeedKmh(car);
      var curSpeedKmh = ratio >= 1 ? trapSpeed : trapSpeed * speedPct;
      var finished = t >= finishTime - 0.0005;
      return {
        finishTime: finishTime,
        progressPct: Math.max(0, Math.min(100, distPct * 100)),
        curSpeedKmh: curSpeedKmh,
        trapSpeedKmh: trapSpeed,
        curDistM: spec.targetDistM ? Math.min(400, distPct * 400) : null,
        finished: finished
      };
    }

    // 控制列
    var modeBar = document.createElement('div');
    modeBar.className = 'segmented-bar drag-mode-bar';
    modeBar.setAttribute('role', 'group');
    modeBar.setAttribute('aria-label', '競速距離切換');

    var modes = [
      { id: 'sprint100', label: U.getZeroToHundredLabel() },
      { id: 'sprint200', label: U.getZeroToTwoHundredLabel() },
      { id: 'qmile', label: '0–400m 零四' }
    ];
    var modeBtns = [];
    modes.forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg-btn' + (raceState.mode === m.id ? ' is-active' : '');
      b.textContent = m.label;
      b.addEventListener('click', function () {
        raceState.mode = m.id;
        modeBtns.forEach(function (btnEl, i) {
          btnEl.classList.toggle('is-active', modes[i].id === raceState.mode);
        });
        resetRace();
        if (reducedMotion) finishInstantly();
      });
      modeBar.appendChild(b);
      modeBtns.push(b);
    });

    var slowBtn = document.createElement('button');
    slowBtn.type = 'button';
    slowBtn.className = 'wt-preset-btn';
    slowBtn.textContent = '1× 常速';
    slowBtn.addEventListener('click', function () {
      raceState.speedScale = raceState.speedScale === 1 ? 0.5 : 1;
      slowBtn.textContent = raceState.speedScale === 1 ? '1× 常速' : '0.5× 慢動作';
    });

    var startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'btn btn-primary drag-action-btn';
    startBtn.textContent = '起跑模擬';

    var finishBtn = document.createElement('button');
    finishBtn.type = 'button';
    finishBtn.className = 'btn btn-subtle drag-action-btn';
    finishBtn.textContent = '瞬移終點';

    var resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-subtle drag-action-btn';
    resetBtn.textContent = '重設';

    controlsContainer.appendChild(modeBar);
    controlsContainer.appendChild(slowBtn);
    controlsContainer.appendChild(startBtn);
    controlsContainer.appendChild(finishBtn);
    controlsContainer.appendChild(resetBtn);

    // 賽道主畫面
    var hud = document.createElement('div');
    hud.className = 'drag-hud';
    hud.innerHTML =
      '<div class="drag-clock-wrap">' +
      '<span class="telemetry-label">即時競速碼錶</span>' +
      '<strong class="drag-clock tabular-nums" id="drag-clock-val">0.000 s</strong>' +
      '</div>' +
      '<div class="drag-winner-wrap" id="drag-winner-summary">點擊「起跑模擬」比較各車加速區段與衝線秒差</div>';
    stageContainer.appendChild(hud);

    var clockEl = hud.querySelector('#drag-clock-val');
    var winnerEl = hud.querySelector('#drag-winner-summary');

    var lanesWrap = document.createElement('div');
    lanesWrap.className = 'drag-lanes';

    var esc = function (s) {
      return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    };

    var laneRefs = cars.map(function (car, idx) {
      var color = SLOT_COLORS[idx % SLOT_COLORS.length];
      var lane = document.createElement('div');
      lane.className = 'drag-lane';

      lane.innerHTML =
        '<div class="drag-lane-head">' +
        '<span class="drag-lane-name">' +
        '<span class="drag-color-dot" style="background:' +
        color +
        '"></span>' +
        '<strong>' +
        esc(car.country) +
        '</strong> · ' +
        esc(car.brand) +
        ' ' +
        esc(car.model) +
        '</span>' +
        '<span class="drag-lane-stats tabular-nums"></span>' +
        '</div>' +
        '<div class="drag-track">' +
        '<div class="drag-track-fill" style="background:' +
        color +
        '"></div>' +
        '<div class="drag-car-marker" style="border-color:' +
        color +
        '"></div>' +
        '<span class="drag-finish-line" aria-hidden="true"></span>' +
        '</div>';

      lanesWrap.appendChild(lane);
      return {
        car: car,
        lane: lane,
        statsEl: lane.querySelector('.drag-lane-stats'),
        fillEl: lane.querySelector('.drag-track-fill'),
        markerEl: lane.querySelector('.drag-car-marker')
      };
    });

    stageContainer.appendChild(lanesWrap);

    function getMaxFinishTime(spec) {
      return Math.max.apply(
        null,
        cars.map(function (c) { return spec.getFinishTime(c); })
      );
    }

    function updateLanes() {
      var spec = getModeSpec();
      var minTime = Math.min.apply(
        null,
        cars.map(function (c) { return spec.getFinishTime(c); })
      );
      var maxTime = getMaxFinishTime(spec);

      if (clockEl) {
        clockEl.textContent = raceState.elapsed.toFixed(3) + ' s';
      }

      var finishedCount = 0;
      var winnerCar = null;

      laneRefs.forEach(function (ref) {
        var m = computeLaneMetrics(ref.car, raceState.elapsed, spec);
        ref.fillEl.style.width = m.progressPct.toFixed(2) + '%';
        ref.markerEl.style.left = m.progressPct.toFixed(2) + '%';
        ref.lane.classList.toggle('is-finished', m.finished);

        if (m.finished) {
          finishedCount += 1;
          var gap = m.finishTime - minTime;
          var isWinner = gap <= 0.001;
          if (isWinner) winnerCar = ref.car;
          var badge = isWinner ? '領先衝線' : '+' + gap.toFixed(2) + ' s';
          ref.statsEl.textContent =
            U.formatSpeed(m.trapSpeedKmh) +
            ' · ' +
            m.finishTime.toFixed(2) +
            ' s · ' +
            badge;
        } else {
          var partText = spec.targetDistM
            ? Math.round(m.curDistM) + ' m · ' + U.formatSpeed(m.curSpeedKmh)
            : U.formatSpeed(m.curSpeedKmh);
          ref.statsEl.textContent = partText;
        }
      });

      if (winnerEl) {
        if (raceState.elapsed === 0) {
          winnerEl.textContent = '點擊「起跑模擬」比較各車加速區段與衝線秒差';
        } else if (finishedCount === cars.length && winnerCar) {
          winnerEl.textContent =
            spec.label +
            ' 完賽冠軍：' +
            winnerCar.country +
            ' · ' +
            winnerCar.brand +
            ' ' +
            winnerCar.model +
            '（' +
            minTime.toFixed(2) +
            ' s）';
        } else if (winnerCar) {
          winnerEl.textContent =
            winnerCar.country + ' ' + winnerCar.brand + ' 率先通過終點（' + minTime.toFixed(2) + ' s）！';
        } else {
          winnerEl.textContent = spec.label + ' 衝刺進行中...';
        }
      }

      return raceState.elapsed >= maxTime;
    }

    function stopLoop() {
      raceState.running = false;
      if (raceState.rafId) {
        window.cancelAnimationFrame(raceState.rafId);
        raceState.rafId = 0;
      }
      startBtn.textContent =
        raceState.elapsed > 0 && raceState.elapsed < getMaxFinishTime(getModeSpec())
          ? '繼續起跑'
          : '重新起跑';
    }

    function resetRace() {
      stopLoop();
      raceState.elapsed = 0;
      startBtn.textContent = '起跑模擬';
      updateLanes();
    }

    function finishInstantly() {
      stopLoop();
      raceState.elapsed = getMaxFinishTime(getModeSpec());
      startBtn.textContent = '重新起跑';
      updateLanes();
    }

    function tick(now) {
      if (raceState.stopped || !raceState.running || !stageContainer.isConnected) return;
      var dt = Math.min(0.05, Math.max(0.001, (now - raceState.lastTs) / 1000));
      raceState.lastTs = now;
      raceState.elapsed += dt * raceState.speedScale;
      var allDone = updateLanes();
      if (allDone) {
        raceState.elapsed = getMaxFinishTime(getModeSpec());
        updateLanes();
        stopLoop();
        return;
      }
      raceState.rafId = window.requestAnimationFrame(tick);
    }

    startBtn.addEventListener('click', function () {
      var spec = getModeSpec();
      if (raceState.running) {
        stopLoop();
        return;
      }
      if (raceState.elapsed >= getMaxFinishTime(spec)) {
        raceState.elapsed = 0;
      }
      raceState.running = true;
      raceState.lastTs = performance.now();
      startBtn.textContent = '暫停模擬';
      raceState.rafId = window.requestAnimationFrame(tick);
    });

    finishBtn.addEventListener('click', finishInstantly);
    resetBtn.addEventListener('click', resetRace);

    if (reducedMotion) {
      finishInstantly();
    } else {
      updateLanes();
    }

    return {
      stop: function () {
        raceState.stopped = true;
        if (raceState.rafId) {
          window.cancelAnimationFrame(raceState.rafId);
          raceState.rafId = 0;
        }
      }
    };
  }

  function renderOriginMap(container, countries, options) {
    if (!container || !Array.isArray(countries) || countries.length === 0) return;
    container.innerHTML = '';

    var opts = options || {};
    var P = getThemePalette();
    var activeCountry = opts.activeCountry || countries[0].country;
    var zoomMode =
      opts.zoomMode === 'europe' || opts.zoomMode === 'asia-oceania'
        ? opts.zoomMode
        : 'global';
    var onSelectCountry = typeof opts.onSelectCountry === 'function' ? opts.onSelectCountry : null;
    var cars = Array.isArray(opts.cars) ? opts.cars : [];
    var geoCountries = Array.isArray(globalScope.WORLD_GEO_COUNTRIES)
      ? globalScope.WORLD_GEO_COUNTRIES
      : [];

    var W = 820;
    var H = 430;

    // 三種投影範圍：全球（含大洋洲與澳洲）、歐洲造車聚落、亞太與澳洲
    var boundsMap = {
      global: { minLon: -145, maxLon: 168, minLat: -46, maxLat: 72 },
      europe: { minLon: -11, maxLon: 24, minLat: 35.5, maxLat: 62 },
      'asia-oceania': { minLon: 94, maxLon: 162, minLat: -44, maxLat: 49 }
    };
    var bounds = boundsMap[zoomMode];

    function proj(lon, lat) {
      var x = ((lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * W;
      var y = ((bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat)) * H;
      return [x, y];
    }

    function ringsToPath(rings) {
      var parts = [];
      for (var i = 0; i < rings.length; i++) {
        var r = rings[i];
        if (!r || r.length < 3) continue;
        var seg = '';
        for (var j = 0; j < r.length; j++) {
          var p = proj(r[j][0], r[j][1]);
          seg += (j === 0 ? 'M' : 'L') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
        }
        parts.push(seg + 'Z');
      }
      return parts.join('');
    }

    var isLight = document.documentElement.getAttribute('data-theme') === 'light';
    var oceanTop = isLight ? '#dce6f2' : '#08101c';
    var oceanBot = isLight ? '#cfdce9' : '#0d1726';
    var landFill = isLight ? '#eef2f7' : '#182233';
    var landActiveFill = isLight ? 'rgba(217, 119, 6, 0.38)' : 'rgba(245, 158, 11, 0.36)';
    var landAtlasFill = isLight ? '#cbd8ea' : '#22334b';
    var landStroke = isLight ? 'rgba(15, 23, 42, 0.22)' : 'rgba(148, 163, 184, 0.26)';
    var gridColor = isLight ? 'rgba(15, 23, 42, 0.07)' : 'rgba(148, 163, 184, 0.09)';
    var activePin = isLight ? '#d97706' : '#f59e0b';
    var pinFill = isLight ? '#0284c7' : '#38bdf8';

    // 建立 ISO 數字代碼 -> 國家資料對照表
    var isoMap = {};
    countries.forEach(function (c) {
      if (c.isoNumeric) isoMap[String(c.isoNumeric).padStart(3, '0')] = c;
    });

    var svg = createSvgElement('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      class: 'origin-map-svg',
      role: 'img',
      'aria-label':
        zoomMode === 'europe'
          ? '歐洲汽車產地聚落真實邊界互動地圖'
          : zoomMode === 'asia-oceania'
            ? '亞太與澳洲汽車產地互動地圖'
            : '全球十五國汽車產地真實輪廓互動地圖'
    });

    var defs = createSvgElement('defs');
    var oceanGrad = createSvgElement('linearGradient', {
      id: 'map-ocean-grad',
      x1: '0%',
      y1: '0%',
      x2: '0%',
      y2: '100%'
    });
    oceanGrad.appendChild(createSvgElement('stop', { offset: '0%', 'stop-color': oceanTop }));
    oceanGrad.appendChild(createSvgElement('stop', { offset: '100%', 'stop-color': oceanBot }));
    defs.appendChild(oceanGrad);

    var glowFilter = createSvgElement('filter', {
      id: 'map-active-glow',
      x: '-40%',
      y: '-40%',
      width: '180%',
      height: '180%'
    });
    glowFilter.appendChild(createSvgElement('feGaussianBlur', { stdDeviation: '3', result: 'blur' }));
    var merge = createSvgElement('feMerge');
    merge.appendChild(createSvgElement('feMergeNode', { in: 'blur' }));
    merge.appendChild(createSvgElement('feMergeNode', { in: 'SourceGraphic' }));
    glowFilter.appendChild(merge);
    defs.appendChild(glowFilter);

    svg.appendChild(defs);

    // 海洋漸層底圖
    svg.appendChild(
      createSvgElement('rect', {
        x: 0,
        y: 0,
        width: W,
        height: H,
        fill: 'url(#map-ocean-grad)'
      })
    );

    // 經緯網格線與座標刻度
    var lonStep = zoomMode === 'global' ? 30 : zoomMode === 'asia-oceania' ? 15 : 5;
    var latStep = zoomMode === 'global' ? 20 : zoomMode === 'asia-oceania' ? 15 : 5;
    for (var lon = Math.ceil(bounds.minLon / lonStep) * lonStep; lon <= bounds.maxLon; lon += lonStep) {
      var lx = proj(lon, bounds.maxLat)[0];
      svg.appendChild(
        createSvgElement('line', {
          x1: lx.toFixed(1),
          y1: 0,
          x2: lx.toFixed(1),
          y2: H,
          stroke: gridColor,
          'stroke-width': 1
        })
      );
      if (lx > 28 && lx < W - 28) {
        var lonLabel = createSvgElement('text', {
          x: lx.toFixed(1),
          y: 13,
          'text-anchor': 'middle',
          fill: isLight ? 'rgba(51,65,85,0.5)' : 'rgba(148,163,184,0.4)',
          'font-size': '9',
          'font-family': 'Noto Sans TC, sans-serif'
        });
        lonLabel.textContent = lon === 0 ? '0°' : lon > 0 ? lon + '°E' : Math.abs(lon) + '°W';
        svg.appendChild(lonLabel);
      }
    }
    for (var lat = Math.ceil(bounds.minLat / latStep) * latStep; lat <= bounds.maxLat; lat += latStep) {
      var ly = proj(bounds.minLon, lat)[1];
      svg.appendChild(
        createSvgElement('line', {
          x1: 0,
          y1: ly.toFixed(1),
          x2: W,
          y2: ly.toFixed(1),
          stroke: lat === 0 ? (isLight ? 'rgba(2,132,199,0.22)' : 'rgba(56,189,248,0.2)') : gridColor,
          'stroke-width': lat === 0 ? 1.1 : 1,
          'stroke-dasharray': lat === 0 ? '5 4' : ''
        })
      );
      if (ly > 24 && ly < H - 18) {
        var latLabel = createSvgElement('text', {
          x: 8,
          y: (ly - 4).toFixed(1),
          'text-anchor': 'start',
          fill: isLight ? 'rgba(51,65,85,0.5)' : 'rgba(148,163,184,0.4)',
          'font-size': '9',
          'font-family': 'Noto Sans TC, sans-serif'
        });
        latLabel.textContent = lat === 0 ? '赤道 0°' : lat > 0 ? lat + '°N' : Math.abs(lat) + '°S';
        svg.appendChild(latLabel);
      }
    }

    // 繪製真實 176 國輪廓與國界（背景國 -> 圖鑑 15 國 -> 當前焦點國置頂）
    var geoLayer = createSvgElement('g', { class: 'map-geo-layer' });
    var activeGeoPath = null;

    geoCountries.forEach(function (feat) {
      var matched = isoMap[feat.id];
      var d = ringsToPath(feat.r);
      if (!d) return;

      if (matched && matched.country === activeCountry) {
        activeGeoPath = { d: d, item: matched };
        return;
      }

      var attrs = {
        d: d,
        fill: matched ? landAtlasFill : landFill,
        stroke: matched ? (isLight ? 'rgba(2,132,199,0.48)' : 'rgba(56,189,248,0.42)') : landStroke,
        'stroke-width': matched ? 1.1 : 0.65,
        'stroke-linejoin': 'round'
      };
      if (matched) {
        attrs.class = 'map-country-poly is-atlas';
      }
      var pathEl = createSvgElement('path', attrs);
      if (matched) {
        var polyTip = createSvgElement('title');
        polyTip.textContent = '點擊探索 ' + matched.country + '（' + matched.hub + '）';
        pathEl.appendChild(polyTip);
        pathEl.addEventListener('click', function () {
          if (onSelectCountry) onSelectCountry(matched.country);
        });
      }
      geoLayer.appendChild(pathEl);
    });

    if (activeGeoPath) {
      var activePoly = createSvgElement('path', {
        d: activeGeoPath.d,
        class: 'map-country-poly is-active',
        fill: landActiveFill,
        stroke: activePin,
        'stroke-width': 1.6,
        'stroke-linejoin': 'round'
      });
      activePoly.addEventListener('click', function () {
        if (onSelectCountry) onSelectCountry(activeGeoPath.item.country);
      });
      geoLayer.appendChild(activePoly);
    }

    svg.appendChild(geoLayer);

    // 柔和航線弧光（自當前焦點國連往視窗內其他製造國）
    var activeItem = countries.find(function (c) { return c.country === activeCountry; });
    if (activeItem) {
      var ap = proj(activeItem.lon, activeItem.lat);
      if (ap[0] >= -20 && ap[0] <= W + 20 && ap[1] >= -20 && ap[1] <= H + 20) {
        var arcGroup = createSvgElement('g', { class: 'map-arcs-layer', 'pointer-events': 'none' });
        countries.forEach(function (peer) {
          if (peer.country === activeCountry) return;
          var pp = proj(peer.lon, peer.lat);
          if (pp[0] < -20 || pp[0] > W + 20 || pp[1] < -20 || pp[1] > H + 20) return;
          var dist = Math.hypot(ap[0] - pp[0], ap[1] - pp[1]);
          var midX = (ap[0] + pp[0]) / 2;
          var midY = (ap[1] + pp[1]) / 2 - Math.min(60, dist * 0.16);
          arcGroup.appendChild(
            createSvgElement('path', {
              d:
                'M ' + ap[0].toFixed(1) + ' ' + ap[1].toFixed(1) +
                ' Q ' + midX.toFixed(1) + ' ' + midY.toFixed(1) +
                ' ' + pp[0].toFixed(1) + ' ' + pp[1].toFixed(1),
              fill: 'none',
              stroke: isLight ? 'rgba(217,119,6,0.28)' : 'rgba(245,158,11,0.25)',
              'stroke-width': 1.15,
              'stroke-dasharray': '4 4'
            })
          );
        });
        svg.appendChild(arcGroup);
      }
    }

    // 精準調校 15 國標籤引線偏移避免重疊
    var LABEL_OFFSETS = {
      global: {
        '美國': { dx: 0, dy: 24, anchor: 'middle' },
        '英國': { dx: -32, dy: -22, anchor: 'end' },
        '荷蘭': { dx: -4, dy: -46, anchor: 'end' },
        '西班牙': { dx: -40, dy: 14, anchor: 'end' },
        '法國': { dx: -44, dy: -2, anchor: 'end' },
        '德國': { dx: 8, dy: -36, anchor: 'middle' },
        '瑞典': { dx: 20, dy: -16, anchor: 'start' },
        '捷克': { dx: 38, dy: -26, anchor: 'start' },
        '奧地利': { dx: 48, dy: -4, anchor: 'start' },
        '義大利': { dx: -16, dy: 34, anchor: 'middle' },
        '克羅埃西亞': { dx: 38, dy: 18, anchor: 'start' },
        '中國': { dx: -24, dy: 18, anchor: 'end' },
        '韓國': { dx: 6, dy: -24, anchor: 'middle' },
        '日本': { dx: 20, dy: 6, anchor: 'start' },
        '澳洲': { dx: 0, dy: 26, anchor: 'middle' }
      },
      europe: {
        '英國': { dx: -26, dy: -18, anchor: 'end' },
        '荷蘭': { dx: -18, dy: -26, anchor: 'end' },
        '法國': { dx: -34, dy: 18, anchor: 'end' },
        '西班牙': { dx: -22, dy: 24, anchor: 'end' },
        '德國': { dx: 0, dy: -34, anchor: 'middle' },
        '瑞典': { dx: 24, dy: -12, anchor: 'start' },
        '捷克': { dx: 34, dy: -18, anchor: 'start' },
        '奧地利': { dx: 38, dy: 6, anchor: 'start' },
        '義大利': { dx: -20, dy: 30, anchor: 'end' },
        '克羅埃西亞': { dx: 32, dy: 22, anchor: 'start' }
      },
      'asia-oceania': {
        '中國': { dx: -22, dy: 16, anchor: 'end' },
        '韓國': { dx: -12, dy: -24, anchor: 'end' },
        '日本': { dx: 22, dy: 4, anchor: 'start' },
        '澳洲': { dx: 0, dy: 26, anchor: 'middle' }
      }
    };

    var offsetMap = LABEL_OFFSETS[zoomMode];

    // 繪製國家標記（active 國家置頂）
    var orderedCountries = countries.slice().sort(function (a, b) {
      return (a.country === activeCountry ? 1 : 0) - (b.country === activeCountry ? 1 : 0);
    });

    orderedCountries.forEach(function (item) {
      var pt = proj(item.lon, item.lat);
      if (pt[0] < -10 || pt[0] > W + 10 || pt[1] < -10 || pt[1] > H + 10) return;
      var cx = pt[0];
      var cy = pt[1];
      var isActive = item.country === activeCountry;
      var count = cars.filter(function (c) { return c.country === item.country; }).length;
      var off = offsetMap[item.country] || { dx: 0, dy: -18, anchor: 'middle' };

      var g = createSvgElement('g', {
        class: 'map-pin' + (isActive ? ' is-active' : ''),
        role: 'button',
        tabindex: '0',
        'aria-label': item.country + '（' + count + ' 輛代表車）'
      });

      if (isActive) {
        g.appendChild(
          createSvgElement('circle', {
            class: 'map-pin-pulse',
            cx: cx.toFixed(1),
            cy: cy.toFixed(1),
            r: 18,
            fill: 'none',
            stroke: activePin,
            'stroke-width': 1.4
          })
        );
        g.appendChild(
          createSvgElement('circle', {
            cx: cx.toFixed(1),
            cy: cy.toFixed(1),
            r: 12,
            fill: isLight ? 'rgba(217,119,6,0.2)' : 'rgba(245,158,11,0.26)',
            stroke: activePin,
            'stroke-width': 1.3
          })
        );
      }

      var lx2 = cx + off.dx;
      var ly2 = cy + off.dy;
      var clampLx = Math.max(48, Math.min(W - 48, lx2));
      var clampLy = Math.max(22, Math.min(H - 22, ly2));

      g.appendChild(
        createSvgElement('line', {
          x1: cx.toFixed(1),
          y1: cy.toFixed(1),
          x2: clampLx.toFixed(1),
          y2: (clampLy - 3).toFixed(1),
          stroke: isActive ? activePin : (isLight ? 'rgba(15,23,42,0.45)' : 'rgba(203,213,225,0.48)'),
          'stroke-width': isActive ? 1.4 : 0.9
        })
      );

      g.appendChild(
        createSvgElement('circle', {
          cx: cx.toFixed(1),
          cy: cy.toFixed(1),
          r: isActive ? 6.8 : zoomMode === 'global' ? 4.4 : 5.4,
          fill: isActive ? activePin : pinFill,
          stroke: isLight ? '#ffffff' : '#08101c',
          'stroke-width': 1.8,
          filter: isActive ? 'url(#map-active-glow)' : ''
        })
      );

      var showLabel = zoomMode !== 'global' || isActive || ['美國', '英國', '德國', '瑞典', '西班牙', '義大利', '中國', '韓國', '日本', '澳洲'].indexOf(item.country) !== -1;
      if (showLabel) {
        var labelText = createSvgElement('text', {
          x: clampLx.toFixed(1),
          y: clampLy.toFixed(1),
          'text-anchor': off.anchor,
          fill: isActive ? (isLight ? '#0f172a' : '#fef3c7') : P.axisLabel,
          'font-size': isActive ? '12.5' : zoomMode === 'global' ? '10.2' : '11.4',
          'font-weight': isActive ? '700' : '600',
          'font-family': 'Noto Sans TC, sans-serif'
        });
        labelText.textContent = item.country + (zoomMode !== 'global' ? ' (' + count + ')' : '');
        labelText.setAttribute('paint-order', 'stroke');
        labelText.setAttribute('stroke', oceanTop);
        labelText.setAttribute('stroke-width', '3.6');
        labelText.setAttribute('stroke-linejoin', 'round');
        g.appendChild(labelText);
      }

      var tip = createSvgElement('title');
      tip.textContent = item.country + ' · ' + item.hub + '（' + count + ' 輛代表車）';
      g.appendChild(tip);

      g.addEventListener('click', function () {
        if (onSelectCountry) onSelectCountry(item.country);
      });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (onSelectCountry) onSelectCountry(item.country);
        }
      });

      svg.appendChild(g);
    });

    // 左下角精緻圖例條
    var legendBg = createSvgElement('rect', {
      x: 12,
      y: H - 30,
      width: 332,
      height: 20,
      rx: 4,
      fill: isLight ? 'rgba(255,255,255,0.82)' : 'rgba(11,16,25,0.82)',
      stroke: isLight ? 'rgba(15,23,42,0.14)' : 'rgba(248,250,252,0.12)',
      'stroke-width': 0.8
    });
    svg.appendChild(legendBg);

    var dot1 = createSvgElement('circle', { cx: 24, cy: H - 20, r: 4, fill: activePin });
    svg.appendChild(dot1);
    var t1 = createSvgElement('text', {
      x: 33,
      y: H - 16.5,
      fill: isLight ? '#0f172a' : '#e2e8f0',
      'font-size': '10',
      'font-weight': '600',
      'font-family': 'Noto Sans TC, sans-serif'
    });
    t1.textContent = '焦點國家';
    svg.appendChild(t1);

    var dot2 = createSvgElement('circle', { cx: 88, cy: H - 20, r: 4, fill: pinFill });
    svg.appendChild(dot2);
    var t2 = createSvgElement('text', {
      x: 97,
      y: H - 16.5,
      fill: isLight ? '#334155' : '#94a3b8',
      'font-size': '10',
      'font-weight': '600',
      'font-family': 'Noto Sans TC, sans-serif'
    });
    t2.textContent = '圖鑑收錄（' + countries.length + ' 國 · ' + cars.length + ' 輛）· 點擊國家邊界切換';
    svg.appendChild(t2);

    container.appendChild(svg);
  }

  function renderCountryInsightsChart(container, countries, cars, metricKey, onSelectCountry) {
    if (!container || !Array.isArray(countries) || !Array.isArray(cars)) return;
    container.innerHTML = '';

    var P = getThemePalette();
    var U = getUnits();
    var isLight = P.isLight;

    var metricDefs = {
      avgHp: {
        label: '平均最大馬力',
        unit: U.getPowerUnitLabel(),
        lowerBetter: false,
        extract: function (list) {
          var avg = list.reduce(function (s, c) { return s + c.horsepower; }, 0) / list.length;
          return avg;
        },
        format: function (val) { return U.convertPower(val).toLocaleString('zh-TW') + ' ' + U.getPowerUnitLabel(); }
      },
      avgTopSpeed: {
        label: '平均最高極速',
        unit: U.getSpeedUnitLabel(),
        lowerBetter: false,
        extract: function (list) {
          return list.reduce(function (s, c) { return s + c.topSpeed; }, 0) / list.length;
        },
        format: function (val) { return U.convertSpeed(val).toLocaleString('zh-TW') + ' ' + U.getSpeedUnitLabel(); }
      },
      avgAccel: {
        label: '平均 ' + U.getZeroToHundredLabel(),
        unit: '秒',
        lowerBetter: true,
        extract: function (list) {
          return list.reduce(function (s, c) { return s + c.accelZeroToHundred; }, 0) / list.length;
        },
        format: function (val) { return val.toFixed(2) + ' 秒'; }
      },
      avgPwr: {
        label: '平均推重比',
        unit: U.getPowerToWeightUnitLabel(),
        lowerBetter: false,
        extract: function (list) {
          return list.reduce(function (s, c) { return s + c.powerToWeight; }, 0) / list.length;
        },
        format: function (val) { return U.convertPowerToWeight(val).toLocaleString('zh-TW') + ' ' + U.getPowerToWeightUnitLabel(); }
      },
      avgPriceUsdK: {
        label: '平均參考售價',
        unit: '萬 USD',
        lowerBetter: false,
        extract: function (list) {
          var priced = list.filter(function (c) { return typeof c.priceUsdK === 'number'; });
          if (!priced.length) return 0;
          return priced.reduce(function (s, c) { return s + c.priceUsdK; }, 0) / priced.length;
        },
        format: function (val) {
          return '$' + (val / 10).toFixed(val >= 1000 ? 0 : 1) + ' 萬';
        }
      }
    };

    var def = metricDefs[metricKey] || metricDefs.avgHp;

    var rows = countries
      .map(function (c) {
        var list = cars.filter(function (car) { return car.country === c.country; });
        if (!list.length) return null;
        return {
          country: c.country,
          region: c.region,
          count: list.length,
          value: def.extract(list),
          minVal: Math.min.apply(null, list.map(function (car) { return metricKey === 'avgAccel' ? car.accelZeroToHundred : (metricKey === 'avgTopSpeed' ? car.topSpeed : (metricKey === 'avgPwr' ? car.powerToWeight : (metricKey === 'avgPriceUsdK' ? (car.priceUsdK || 0) : car.horsepower))); })),
          maxVal: Math.max.apply(null, list.map(function (car) { return metricKey === 'avgAccel' ? car.accelZeroToHundred : (metricKey === 'avgTopSpeed' ? car.topSpeed : (metricKey === 'avgPwr' ? car.powerToWeight : (metricKey === 'avgPriceUsdK' ? (car.priceUsdK || 0) : car.horsepower))); }))
        };
      })
      .filter(Boolean);

    rows.sort(function (a, b) {
      return def.lowerBetter ? a.value - b.value : b.value - a.value;
    });

    if (!rows.length) return;

    var maxVal = Math.max.apply(null, rows.map(function (r) { return r.value; })) || 1;
    var minVal = Math.min.apply(null, rows.map(function (r) { return r.value; }));

    var regionColor = {
      europe: isLight ? '#0284c7' : '#38bdf8',
      asia: isLight ? '#d97706' : '#f59e0b',
      americas: isLight ? '#e11d48' : '#fb7185',
      oceania: isLight ? '#059669' : '#34d399'
    };

    var rowH = 30;
    var padTop = 18;
    var padBottom = 18;
    var labelW = 104;
    var valueW = 104;
    var W = 680;
    var barAreaW = W - labelW - valueW - 18;
    var H = padTop + rows.length * rowH + padBottom;

    var svg = createSvgElement('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      class: 'insights-bar-svg',
      role: 'img',
      'aria-label': '十五國' + def.label + '橫向比較圖'
    });

    // Subtle vertical guide lines
    [0.25, 0.5, 0.75, 1].forEach(function (frac) {
      var gx = labelW + frac * barAreaW;
      svg.appendChild(
        createSvgElement('line', {
          x1: gx.toFixed(1),
          y1: padTop - 4,
          x2: gx.toFixed(1),
          y2: H - padBottom,
          stroke: P.gridLine,
          'stroke-width': 1,
          'stroke-dasharray': frac === 1 ? '' : '3 4'
        })
      );
    });

    rows.forEach(function (row, idx) {
      var y = padTop + idx * rowH;
      var cy = y + rowH / 2;
      var ratio;
      if (def.lowerBetter) {
        // Faster (smaller seconds) gets a longer bar relative to slowest
        ratio = Math.max(0.16, Math.min(1, (minVal / Math.max(0.01, row.value))));
      } else {
        ratio = Math.max(0.06, Math.min(1, row.value / maxVal));
      }
      var barW = ratio * barAreaW;
      var fillColor = regionColor[row.region] || P.accent;

      var g = createSvgElement('g', {
        class: 'insights-bar-row' + (idx === 0 ? ' is-leader' : ''),
        role: 'button',
        tabindex: '0',
        'aria-label': row.country + ' ' + def.label + ' ' + def.format(row.value)
      });

      var hitRect = createSvgElement('rect', {
        x: 0,
        y: y + 1,
        width: W,
        height: rowH - 2,
        rx: 4,
        fill: 'transparent',
        class: 'insights-row-bg'
      });
      g.appendChild(hitRect);

      var rankText = createSvgElement('text', {
        x: 8,
        y: cy + 4,
        fill: idx === 0 ? P.accent : P.textMuted,
        'font-size': '10.5',
        'font-weight': '600',
        'font-family': 'JetBrains Mono, monospace'
      });
      rankText.textContent = String(idx + 1).padStart(2, '0');
      g.appendChild(rankText);

      var nameText = createSvgElement('text', {
        x: 32,
        y: cy + 4.5,
        fill: idx === 0 ? P.textPrimary : P.textSecondary,
        'font-size': '12',
        'font-weight': idx === 0 ? '700' : '500',
        'font-family': 'Noto Sans TC, sans-serif'
      });
      nameText.textContent = row.country;
      g.appendChild(nameText);

      // Track
      g.appendChild(
        createSvgElement('rect', {
          x: labelW,
          y: cy - 7,
          width: barAreaW,
          height: 14,
          rx: 3,
          fill: isLight ? 'rgba(15,23,42,0.06)' : 'rgba(248,250,252,0.05)'
        })
      );

      // Value bar
      g.appendChild(
        createSvgElement('rect', {
          x: labelW,
          y: cy - 7,
          width: Math.max(4, barW).toFixed(1),
          height: 14,
          rx: 3,
          fill: idx === 0 ? P.accent : fillColor,
          opacity: idx === 0 ? 1 : 0.85
        })
      );

      var valText = createSvgElement('text', {
        x: W - 8,
        y: cy + 4,
        'text-anchor': 'end',
        fill: idx === 0 ? P.accentStrong || P.accent : P.textPrimary,
        'font-size': '11.5',
        'font-weight': idx === 0 ? '700' : '600',
        'font-family': 'JetBrains Mono, monospace'
      });
      valText.textContent = def.format(row.value);
      g.appendChild(valText);

      var tip = createSvgElement('title');
      tip.textContent = row.country + '（' + row.count + ' 輛）· ' + def.label + '：' + def.format(row.value) + '（點擊於車庫篩選）';
      g.appendChild(tip);

      g.addEventListener('click', function () {
        if (onSelectCountry) onSelectCountry(row.country);
      });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (onSelectCountry) onSelectCountry(row.country);
        }
      });

      svg.appendChild(g);
    });

    container.appendChild(svg);
  }

  function renderBrandCategoryInsightsChart(container, brandCategories, cars, metricKey, onSelectBrandCat) {
    if (!container || !Array.isArray(brandCategories) || !Array.isArray(cars)) return;
    container.innerHTML = '';

    var P = getThemePalette();
    var U = getUnits();
    var isLight = P.isLight;

    var metricDefs = {
      avgHp: {
        label: '平均最大馬力',
        lowerBetter: false,
        extract: function (list) {
          return list.reduce(function (s, c) { return s + c.horsepower; }, 0) / list.length;
        },
        format: function (val) { return U.convertPower(val).toLocaleString('zh-TW') + ' ' + U.getPowerUnitLabel(); }
      },
      avgTopSpeed: {
        label: '平均最高極速',
        lowerBetter: false,
        extract: function (list) {
          return list.reduce(function (s, c) { return s + c.topSpeed; }, 0) / list.length;
        },
        format: function (val) { return U.convertSpeed(val).toLocaleString('zh-TW') + ' ' + U.getSpeedUnitLabel(); }
      },
      avgAccel: {
        label: '平均 ' + U.getZeroToHundredLabel(),
        lowerBetter: true,
        extract: function (list) {
          return list.reduce(function (s, c) { return s + c.accelZeroToHundred; }, 0) / list.length;
        },
        format: function (val) { return val.toFixed(2) + ' 秒'; }
      },
      avgPwr: {
        label: '平均推重比',
        lowerBetter: false,
        extract: function (list) {
          return list.reduce(function (s, c) { return s + c.powerToWeight; }, 0) / list.length;
        },
        format: function (val) { return U.convertPowerToWeight(val).toLocaleString('zh-TW') + ' ' + U.getPowerToWeightUnitLabel(); }
      },
      avgPriceUsdK: {
        label: '平均參考售價',
        lowerBetter: false,
        extract: function (list) {
          var priced = list.filter(function (c) { return typeof c.priceUsdK === 'number'; });
          if (!priced.length) return 0;
          return priced.reduce(function (s, c) { return s + c.priceUsdK; }, 0) / priced.length;
        },
        format: function (val) {
          return '$' + (val / 10).toFixed(val >= 1000 ? 0 : 1) + ' 萬';
        }
      }
    };

    var def = metricDefs[metricKey] || metricDefs.avgHp;

    var rows = brandCategories
      .map(function (cat) {
        var list = cars.filter(function (car) { return car.brandCategory === cat.key; });
        if (!list.length) return null;
        var uniqueBrands = {};
        list.forEach(function (car) { uniqueBrands[car.brand] = true; });
        return {
          key: cat.key,
          label: cat.label,
          shortLabel: cat.shortLabel || cat.label,
          color: isLight ? cat.colorLight : cat.colorDark,
          count: list.length,
          brandCount: Object.keys(uniqueBrands).length,
          value: def.extract(list)
        };
      })
      .filter(Boolean);

    rows.sort(function (a, b) {
      return def.lowerBetter ? a.value - b.value : b.value - a.value;
    });

    if (!rows.length) return;

    var maxVal = Math.max.apply(null, rows.map(function (r) { return r.value; })) || 1;
    var minVal = Math.min.apply(null, rows.map(function (r) { return r.value; }));

    var rowH = 42;
    var padTop = 16;
    var padBottom = 16;
    var labelW = 148;
    var valueW = 114;
    var W = 680;
    var barAreaW = W - labelW - valueW - 18;
    var H = padTop + rows.length * rowH + padBottom;

    var svg = createSvgElement('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      class: 'insights-bar-svg insights-brand-bar-svg',
      role: 'img',
      'aria-label': '六大品牌分類' + def.label + '比較圖'
    });

    [0.25, 0.5, 0.75, 1].forEach(function (frac) {
      var gx = labelW + frac * barAreaW;
      svg.appendChild(
        createSvgElement('line', {
          x1: gx.toFixed(1),
          y1: padTop - 4,
          x2: gx.toFixed(1),
          y2: H - padBottom,
          stroke: P.gridLine,
          'stroke-width': 1,
          'stroke-dasharray': frac === 1 ? '' : '3 4'
        })
      );
    });

    rows.forEach(function (row, idx) {
      var y = padTop + idx * rowH;
      var cy = y + rowH / 2;
      var ratio;
      if (def.lowerBetter) {
        ratio = Math.max(0.18, Math.min(1, minVal / Math.max(0.01, row.value)));
      } else {
        ratio = Math.max(0.08, Math.min(1, row.value / maxVal));
      }
      var barW = ratio * barAreaW;

      var g = createSvgElement('g', {
        class: 'insights-bar-row insights-brand-row' + (idx === 0 ? ' is-leader' : ''),
        role: 'button',
        tabindex: '0',
        'aria-label': row.label + '（' + row.brandCount + ' 品牌 · ' + row.count + ' 輛）' + def.label + ' ' + def.format(row.value)
      });

      g.appendChild(
        createSvgElement('rect', {
          x: 0,
          y: y + 2,
          width: W,
          height: rowH - 4,
          rx: 5,
          fill: 'transparent',
          class: 'insights-row-bg'
        })
      );

      var dot = createSvgElement('circle', {
        cx: 12,
        cy: cy,
        r: 5,
        fill: row.color
      });
      g.appendChild(dot);

      var nameText = createSvgElement('text', {
        x: 26,
        y: cy - 2,
        fill: idx === 0 ? P.textPrimary : P.textSecondary,
        'font-size': '12.5',
        'font-weight': idx === 0 ? '700' : '600',
        'font-family': 'Noto Sans TC, sans-serif'
      });
      nameText.textContent = row.label;
      g.appendChild(nameText);

      var subText = createSvgElement('text', {
        x: 26,
        y: cy + 12.5,
        fill: P.textMuted,
        'font-size': '10',
        'font-family': 'JetBrains Mono, Noto Sans TC, sans-serif'
      });
      subText.textContent = row.brandCount + ' 品牌 · ' + row.count + ' 輛車';
      g.appendChild(subText);

      g.appendChild(
        createSvgElement('rect', {
          x: labelW,
          y: cy - 8,
          width: barAreaW,
          height: 16,
          rx: 4,
          fill: isLight ? 'rgba(15,23,42,0.06)' : 'rgba(248,250,252,0.05)'
        })
      );

      g.appendChild(
        createSvgElement('rect', {
          x: labelW,
          y: cy - 8,
          width: Math.max(6, barW).toFixed(1),
          height: 16,
          rx: 4,
          fill: row.color,
          opacity: idx === 0 ? 1 : 0.86
        })
      );

      var valText = createSvgElement('text', {
        x: W - 8,
        y: cy + 4.5,
        'text-anchor': 'end',
        fill: idx === 0 ? P.textPrimary : P.textSecondary,
        'font-size': '12',
        'font-weight': idx === 0 ? '700' : '600',
        'font-family': 'JetBrains Mono, monospace'
      });
      valText.textContent = def.format(row.value);
      g.appendChild(valText);

      var tip = createSvgElement('title');
      tip.textContent = row.label + '（' + row.brandCount + ' 品牌 · ' + row.count + ' 輛）· ' + def.label + '：' + def.format(row.value) + '（點擊篩選此品牌系）';
      g.appendChild(tip);

      g.addEventListener('click', function () {
        if (onSelectBrandCat) onSelectBrandCat(row.key, row.label);
      });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (onSelectBrandCat) onSelectBrandCat(row.key, row.label);
        }
      });

      svg.appendChild(g);
    });

    container.appendChild(svg);
  }

  globalScope.CarCharts = {
    SLOT_COLORS: SLOT_COLORS,
    renderRadarChart: renderRadarChart,
    renderSprintBars: renderSprintBars,
    renderLineage: renderLineage,
    renderWindTunnel: renderWindTunnel,
    renderScatterPlot: renderScatterPlot,
    renderDragRaceSimulator: renderDragRaceSimulator,
    renderOriginMap: renderOriginMap,
    renderCountryInsightsChart: renderCountryInsightsChart,
    renderBrandCategoryInsightsChart: renderBrandCategoryInsightsChart
  };
})(window);
