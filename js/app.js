/* 全球汽車性能圖鑑 — 純原生 JavaScript SPA 控制器 */
(function () {
  'use strict';

  var STORAGE_KEY = 'global_car_duel_ids_v1';
  var FAVORITES_STORAGE_KEY = 'global_car_favorites_v1';
  var CUSTOM_SIM_STORAGE_KEY = 'global_car_custom_sim_v1';
  var SAVED_BUILDS_STORAGE_KEY = 'global_car_saved_builds_v1';
  var THEME_STORAGE_KEY = 'global_car_theme_v1';
  var RECENT_STORAGE_KEY = 'global_car_recent_v1';
  var QUIZ_BEST_STORAGE_KEY = 'global_car_quiz_best_v1';
  var CUSTOM_CAR_ID = 'custom-sim';
  var SAVED_PREFIX = 'saved:';
  var MAX_COMPARE = 4;
  var cars = Array.isArray(window.CAR_DATABASE) ? window.CAR_DATABASE : [];
  var countriesData = Array.isArray(window.COUNTRY_MAP_DATA) ? window.COUNTRY_MAP_DATA : [];
  var brandCategories = Array.isArray(window.BRAND_CATEGORIES) ? window.BRAND_CATEGORIES : [];

  function getCurrentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function U() {
    if (window.CarUnits) return window.CarUnits;
    return {
      getUnits: function () { return { power: 'ps', speed: 'kmh', weight: 'kg' }; },
      setUnit: function () { return { power: 'ps', speed: 'kmh', weight: 'kg' }; },
      applyPreset: function () { return { power: 'ps', speed: 'kmh', weight: 'kg' }; },
      getPowerUnitLabel: function () { return 'PS'; },
      getSpeedUnitLabel: function () { return 'km/h'; },
      getWeightUnitLabel: function () { return 'kg'; },
      getTorqueUnitLabel: function () { return 'Nm'; },
      getPowerToWeightUnitLabel: function () { return 'PS/t'; },
      getZeroToHundredLabel: function () { return '0–100 km/h'; },
      getZeroToTwoHundredLabel: function () { return '0–200 km/h'; },
      getSummaryBadgeText: function () { return 'PS · km/h · kg'; },
      convertPower: function (v) { return Math.round(v); },
      convertPowerFromInput: function (v) { return Math.round(v); },
      convertSpeed: function (v) { return Math.round(v); },
      convertWeight: function (v) { return Math.round(v); },
      convertWeightFromInput: function (v) { return Math.round(v); },
      convertTorque: function (v) { return Math.round(v); },
      convertPowerToWeight: function (v) { return Math.round(v); },
      formatPower: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' PS'; },
      formatPowerDelta: function (v) {
        var n = Math.round(v);
        return (n > 0 ? '+' : '') + n.toLocaleString('zh-TW') + ' PS';
      },
      formatSpeed: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' km/h'; },
      formatWeight: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' kg'; },
      formatTorque: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' Nm'; },
      formatPowerToWeight: function (v) { return Math.round(v).toLocaleString('zh-TW') + ' PS/t'; },
      formatAccel: function (v) { return Number(v).toFixed(2).replace(/0$/, '') + ' 秒'; }
    };
  }

  function formatPriceUsd(priceUsdK) {
    if (typeof priceUsdK !== 'number' || !isFinite(priceUsdK)) return '—';
    return '$' + (priceUsdK / 10).toFixed(priceUsdK >= 1000 ? 0 : 1) + ' 萬 USD';
  }

  function getDefaultCustomSim() {
    return {
      name: '自訂性能概念車',
      horsepower: 750,
      curbWeight: 1420,
      powertrainType: 'ice',
      drivetrainType: 'rwd',
      aeroPreset: 'sport',
      benchmarkId: 'germany'
    };
  }

  function normalizeSimData(raw) {
    var def = getDefaultCustomSim();
    if (!raw || typeof raw !== 'object') return def;
    return {
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 40) : def.name,
      horsepower: clampNum(Number(raw.horsepower) || def.horsepower, 120, 2500),
      curbWeight: clampNum(Number(raw.curbWeight) || def.curbWeight, 700, 2800),
      powertrainType: ['ice', 'hybrid', 'ev'].indexOf(raw.powertrainType) !== -1 ? raw.powertrainType : def.powertrainType,
      drivetrainType: ['awd', 'rwd', 'fwd'].indexOf(raw.drivetrainType) !== -1 ? raw.drivetrainType : def.drivetrainType,
      aeroPreset: ['street', 'sport', 'track'].indexOf(raw.aeroPreset) !== -1 ? raw.aeroPreset : def.aeroPreset,
      benchmarkId: typeof raw.benchmarkId === 'string' ? raw.benchmarkId : def.benchmarkId
    };
  }

  function loadSavedBuilds() {
    try {
      var raw = window.localStorage.getItem(SAVED_BUILDS_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .filter(function (item) {
              return item && typeof item.id === 'string' && item.id.length > 0;
            })
            .slice(0, 20)
            .map(function (item) {
              var norm = normalizeSimData(item);
              norm.id = item.id;
              norm.updatedAt = Number(item.updatedAt) || Date.now();
              return norm;
            });
        }
      }
    } catch (_err) {
      // 忽略無痕模式或儲存限制
    }
    return [];
  }

  function saveSavedBuilds() {
    try {
      window.localStorage.setItem(SAVED_BUILDS_STORAGE_KEY, JSON.stringify(state.savedBuilds));
    } catch (_err) {
      // 忽略儲存例外
    }
  }

  var state = {
    theme: getCurrentTheme(),
    featuredId: 'germany',
    mapCountry: '德國',
    mapZoom: 'global',
    garageView: 'all',
    region: 'all',
    powertrain: 'all',
    era: 'all',
    brandCategory: 'all',
    brandName: 'all',
    search: '',
    garageSort: 'hp-desc',
    finderOpen: false,
    finderBudget: 'all',
    finderStyle: 'balanced',
    finderPowertrain: 'all',
    compareIds: [],
    favoriteIds: loadSavedFavoriteIds(),
    customSim: loadSavedCustomSim(),
    savedBuilds: loadSavedBuilds(),
    activeSimBuildId: null,
    scatterIncludeCustom: true,
    scatterXAxis: 'horsepower',
    scatterYAxis: 'topSpeed',
    scatterPtFilter: 'all',
    scatterBrandFilter: 'all',
    tableSortKey: 'horsepower',
    tableSortDir: 'desc',
    lbRegion: 'all',
    lbPowertrain: 'all',
    lbEra: 'all',
    lbBrandCategory: 'all',
    lbBrandName: 'all',
    insightsMetric: 'avgHp',
    brandDirCat: 'all',
    brandDirSearch: '',
    brandDirSort: 'hp-desc',
    quizMode: 'mixed',
    quizStreak: 0,
    quizBestStreak: loadQuizBestStreak(),
    quizCorrect: 0,
    quizTotal: 0,
    quizRound: null,
    quizAnswered: false,
    quizPickedId: null,
    filtersHydrated: false,
    qsActiveIndex: 0,
    qsItems: [],
    qsLastFocusedEl: null,
    recentIds: loadRecentCarIds(),
    activeModalCarId: null,
    activeBrandModalName: null,
    modalNavIds: null,
    modalNavLabel: '',
    activeModalTab: 'specs',
    activeWindTunnelCtrl: null,
    activeDragRaceCtrl: null,
    statusTimerId: null,
    toastTimerId: null,
    lastFocusedEl: null,
    brandLastFocusedEl: null
  };

  state.compareIds = loadSavedCompareIds();

  function loadQuizBestStreak() {
    try {
      var val = parseInt(window.localStorage.getItem(QUIZ_BEST_STORAGE_KEY), 10);
      return isFinite(val) && val > 0 ? val : 0;
    } catch (_err) {
      return 0;
    }
  }

  function saveQuizBestStreak(val) {
    try {
      window.localStorage.setItem(QUIZ_BEST_STORAGE_KEY, String(val));
    } catch (_err) {
      // 忽略儲存例外
    }
  }

  function isValidCompareId(id) {
    if (id === CUSTOM_CAR_ID) return true;
    if (typeof id === 'string' && id.indexOf(SAVED_PREFIX) === 0) {
      var buildId = id.slice(SAVED_PREFIX.length);
      return state.savedBuilds.some(function (b) {
        return b.id === buildId;
      });
    }
    return cars.some(function (c) {
      return c.id === id;
    });
  }

  function loadSavedCompareIds() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length >= 2) {
          var valid = parsed.filter(isValidCompareId);
          if (valid.length >= 2) return valid.slice(0, MAX_COMPARE);
        }
      }
    } catch (_err) {
      // 忽略無痕模式或儲存權限限制
    }
    return ['germany', 'italy'];
  }

  function saveCompareIds() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.compareIds));
    } catch (_err) {
      // 忽略儲存例外
    }
  }

  function loadSavedFavoriteIds() {
    try {
      var raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter(function (id) {
            return cars.some(function (c) {
              return c.id === id;
            });
          });
        }
      }
    } catch (_err) {
      // 忽略無痕模式或儲存權限限制
    }
    return [];
  }

  function saveFavoriteIds() {
    try {
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(state.favoriteIds));
    } catch (_err) {
      // 忽略儲存例外
    }
  }

  function loadRecentCarIds() {
    try {
      var raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .filter(function (id) {
              return cars.some(function (c) {
                return c.id === id;
              });
            })
            .slice(0, 6);
        }
      }
    } catch (_err) {
      // 忽略無痕模式或儲存權限限制
    }
    return [];
  }

  function saveRecentCarIds() {
    try {
      window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(state.recentIds));
    } catch (_err) {
      // 忽略儲存例外
    }
  }

  function recordRecentCar(carId) {
    if (!cars.some(function (c) { return c.id === carId; })) return;
    state.recentIds = [carId]
      .concat(
        state.recentIds.filter(function (id) {
          return id !== carId;
        })
      )
      .slice(0, 6);
    saveRecentCarIds();
    renderRecentViewedBar();
  }

  function getNurburgringRankMap() {
    var timed = cars
      .filter(function (c) {
        return getNurburgringSeconds(c) !== null;
      })
      .sort(function (a, b) {
        return getNurburgringSeconds(a) - getNurburgringSeconds(b);
      });
    var map = {};
    timed.forEach(function (c, idx) {
      map[c.id] = idx + 1;
    });
    return { map: map, total: timed.length };
  }

  function renderRecentViewedBar() {
    var bar = document.getElementById('recent-viewed-bar');
    var listEl = document.getElementById('recent-viewed-list');
    if (!bar || !listEl) return;

    var items = state.recentIds
      .map(function (id) {
        return cars.find(function (c) { return c.id === id; });
      })
      .filter(Boolean);

    if (items.length === 0) {
      bar.hidden = true;
      listEl.innerHTML = '';
      return;
    }

    bar.hidden = false;
    listEl.innerHTML = '';
    var itemIds = items.map(function (c) { return c.id; });

    items.forEach(function (car) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'recent-item-btn';
      btn.innerHTML =
        '<img class="recent-thumb" src="' +
        escapeHtml(car.image) +
        '" alt="" loading="lazy" referrerpolicy="no-referrer" />' +
        '<span class="recent-item-text">' +
        '<strong class="recent-item-name">' +
        escapeHtml(car.brand + ' ' + car.model) +
        '</strong>' +
        '<span class="recent-item-meta tabular-nums">' +
        escapeHtml(car.country + ' · ' + (car.year || '')) +
        '</span>' +
        '</span>';
      btn.addEventListener('click', function () {
        openCarModal(car.id, btn, null, itemIds, '最近瀏覽');
      });
      listEl.appendChild(btn);
    });
  }

  function renderInsightsSection() {
    var ptGrid = document.getElementById('insights-powertrain-grid');
    var chartEl = document.getElementById('insights-country-chart');
    var priceBandsEl = document.getElementById('insights-price-bands');
    var eraSummaryEl = document.getElementById('insights-era-summary');
    if (!ptGrid && !chartEl && !priceBandsEl) return;

    var u = U();
    var total = cars.length || 1;

    if (ptGrid) {
      var ptDefs = [
        { key: 'ice', label: '純燃油', cls: 'pt-ice' },
        { key: 'hybrid', label: '油電混合', cls: 'pt-hybrid' },
        { key: 'ev', label: '純電動', cls: 'pt-ev' }
      ];
      ptGrid.innerHTML = ptDefs
        .map(function (def) {
          var group = cars.filter(function (c) { return c.powertrainType === def.key; });
          var count = group.length;
          var pct = Math.round((count / total) * 100);
          var avgHp = count ? group.reduce(function (s, c) { return s + c.horsepower; }, 0) / count : 0;
          var avgAccel = count ? group.reduce(function (s, c) { return s + c.accelZeroToHundred; }, 0) / count : 0;
          var avgSpeed = count ? group.reduce(function (s, c) { return s + c.topSpeed; }, 0) / count : 0;
          var priced = group.filter(function (c) { return typeof c.priceUsdK === 'number'; });
          var avgPrice = priced.length
            ? priced.reduce(function (s, c) { return s + c.priceUsdK; }, 0) / priced.length
            : 0;
          return (
            '<article class="insights-pt-card">' +
            '<div class="insights-pt-head">' +
            '<span class="insights-pt-name"><i class="pt-swatch ' +
            def.cls +
            '"></i>' +
            def.label +
            '</span>' +
            '<span class="insights-pt-count tabular-nums">' +
            count +
            ' 輛 (' +
            pct +
            '%)</span>' +
            '</div>' +
            '<div class="insights-pt-bar"><span class="insights-pt-fill ' +
            def.cls +
            '" style="width:' +
            pct +
            '%"></span></div>' +
            '<div class="insights-pt-metrics tabular-nums">' +
            '<div><span class="spec-label">均馬力</span><strong>' +
            u.formatPower(avgHp) +
            '</strong></div>' +
            '<div><span class="spec-label">均 ' +
            u.getZeroToHundredLabel().replace(' km/h', '').replace(' mph', '') +
            '</span><strong>' +
            avgAccel.toFixed(2) +
            ' 秒</strong></div>' +
            '<div><span class="spec-label">均極速</span><strong>' +
            u.formatSpeed(avgSpeed) +
            '</strong></div>' +
            '<div><span class="spec-label">均售價</span><strong>' +
            formatPriceUsd(avgPrice).replace(' USD', '') +
            '</strong></div>' +
            '</div>' +
            '</article>'
          );
        })
        .join('');
    }

    if (chartEl && window.CarCharts && typeof window.CarCharts.renderCountryInsightsChart === 'function') {
      window.CarCharts.renderCountryInsightsChart(
        chartEl,
        countriesData,
        cars,
        state.insightsMetric,
        function (countryName) {
          state.garageView = 'all';
          state.region = 'all';
          state.powertrain = 'all';
          state.era = 'all';
          state.brandCategory = 'all';
          state.brandName = 'all';
          state.search = countryName;
          var searchEl = document.getElementById('car-search');
          if (searchEl) searchEl.value = countryName;
          var brandSelectEl = document.getElementById('brand-select');
          if (brandSelectEl) brandSelectEl.value = 'all';
          syncSegmentedButtons('#region-filters', 'data-region', 'all');
          syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
          syncSegmentedButtons('#era-filters', 'data-era', 'all');
          syncSegmentedButtons('#brand-category-filters', 'data-brand-cat', 'all');
          updateGarageViewTabsUI();
          renderGarage();
          scrollToSection('garage');
          showToast('已於車庫篩選「' + countryName + '」全部代表車款');
        }
      );
    }

    var brandChartEl = document.getElementById('insights-brand-chart');
    var brandMetricLabelEl = document.getElementById('insights-brand-metric-label');
    if (brandMetricLabelEl) {
      var metricNames = {
        avgHp: '平均馬力',
        avgTopSpeed: '平均極速',
        avgAccel: '平均加速',
        avgPwr: '平均推重比',
        avgPriceUsdK: '平均售價'
      };
      brandMetricLabelEl.textContent = '目前指標：' + (metricNames[state.insightsMetric] || '平均馬力');
    }
    if (brandChartEl && window.CarCharts && typeof window.CarCharts.renderBrandCategoryInsightsChart === 'function') {
      window.CarCharts.renderBrandCategoryInsightsChart(
        brandChartEl,
        brandCategories,
        cars,
        state.insightsMetric,
        function (catKey, catLabel) {
          state.garageView = 'all';
          state.region = 'all';
          state.powertrain = 'all';
          state.era = 'all';
          state.brandCategory = catKey;
          state.brandName = 'all';
          state.search = '';
          var searchEl = document.getElementById('car-search');
          if (searchEl) searchEl.value = '';
          var brandSelectEl = document.getElementById('brand-select');
          if (brandSelectEl) brandSelectEl.value = 'all';
          syncSegmentedButtons('#region-filters', 'data-region', 'all');
          syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
          syncSegmentedButtons('#era-filters', 'data-era', 'all');
          syncSegmentedButtons('#brand-category-filters', 'data-brand-cat', catKey);
          updateGarageViewTabsUI();
          renderGarage();
          scrollToSection('garage');
          showToast('已於車庫篩選「' + catLabel + '」品牌分類車款');
        }
      );
    }

    if (priceBandsEl) {
      var bands = [
        { label: '親民性能 (<$15 萬)', test: function (p) { return p < 150; } },
        { label: '主力超跑 ($15–$50 萬)', test: function (p) { return p >= 150 && p < 500; } },
        { label: '頂級收藏 ($50–$150 萬)', test: function (p) { return p >= 500 && p < 1500; } },
        { label: '殿堂極限量 ($150 萬+)', test: function (p) { return p >= 1500; } }
      ];
      priceBandsEl.innerHTML = bands
        .map(function (b) {
          var list = cars.filter(function (c) {
            return typeof c.priceUsdK === 'number' && b.test(c.priceUsdK);
          });
          var cnt = list.length;
          var ice = list.filter(function (c) { return c.powertrainType === 'ice'; }).length;
          var hyb = list.filter(function (c) { return c.powertrainType === 'hybrid'; }).length;
          var ev = list.filter(function (c) { return c.powertrainType === 'ev'; }).length;
          var sharePct = Math.round((cnt / total) * 100);
          var avgHp = cnt ? list.reduce(function (s, c) { return s + c.horsepower; }, 0) / cnt : 0;
          var iceW = cnt ? (ice / cnt) * 100 : 0;
          var hybW = cnt ? (hyb / cnt) * 100 : 0;
          var evW = cnt ? (ev / cnt) * 100 : 0;
          return (
            '<div class="price-band-row">' +
            '<div class="price-band-head">' +
            '<span class="price-band-label">' +
            b.label +
            '</span>' +
            '<span class="price-band-meta tabular-nums">' +
            cnt +
            ' 輛 (' +
            sharePct +
            '%) · 均 ' +
            u.formatPower(avgHp) +
            '</span>' +
            '</div>' +
            '<div class="price-band-track" role="img" aria-label="' +
            b.label +
            '：純燃油 ' +
            ice +
            ' 輛、油電 ' +
            hyb +
            ' 輛、純電 ' +
            ev +
            ' 輛">' +
            (iceW ? '<span class="pt-ice" style="width:' + iceW.toFixed(1) + '%"></span>' : '') +
            (hybW ? '<span class="pt-hybrid" style="width:' + hybW.toFixed(1) + '%"></span>' : '') +
            (evW ? '<span class="pt-ev" style="width:' + evW.toFixed(1) + '%"></span>' : '') +
            '</div>' +
            '</div>'
          );
        })
        .join('');
    }

    if (eraSummaryEl) {
      var modern = cars.filter(function (c) { return (c.year || 2024) >= 2018; });
      var classic = cars.filter(function (c) { return (c.year || 2024) <= 2017; });
      var mAvgHp = modern.length ? modern.reduce(function (s, c) { return s + c.horsepower; }, 0) / modern.length : 0;
      var cAvgHp = classic.length ? classic.reduce(function (s, c) { return s + c.horsepower; }, 0) / classic.length : 0;
      var minYear = Math.min.apply(null, cars.map(function (c) { return c.year || 2024; }));
      var maxYear = Math.max.apply(null, cars.map(function (c) { return c.year || 2024; }));
      eraSummaryEl.innerHTML =
        '<div class="era-stat-box">' +
        '<span class="spec-label">現代車款 (2018–' + maxYear + ')</span>' +
        '<strong class="tabular-nums">' + modern.length + ' 輛 · 均 ' + u.formatPower(mAvgHp) + '</strong>' +
        '</div>' +
        '<div class="era-stat-box">' +
        '<span class="spec-label">經典傳奇 (' + minYear + '–2017)</span>' +
        '<strong class="tabular-nums">' + classic.length + ' 輛 · 均 ' + u.formatPower(cAvgHp) + '</strong>' +
        '</div>';
    }
  }

  function buildDuelShareUrl() {
    var base = window.location.href.split('#')[0].split('?')[0];
    var validIds = state.compareIds.filter(function (id) {
      return id === CUSTOM_CAR_ID || cars.some(function (c) { return c.id === id; });
    });
    if (validIds.length < 2) {
      return null;
    }
    var params = new URLSearchParams();
    params.set('duel', validIds.join(','));
    return base + '?' + params.toString() + '#compare';
  }

  function hydrateDuelFromUrl() {
    if (!window.location.search) return;
    try {
      var params = new URLSearchParams(window.location.search);
      var duelParam = params.get('duel');
      if (!duelParam) return;
      var ids = duelParam
        .split(',')
        .map(function (s) { return s.trim(); })
        .filter(function (id) {
          return id === CUSTOM_CAR_ID || cars.some(function (c) { return c.id === id; });
        })
        .filter(function (id, idx, arr) {
          return arr.indexOf(id) === idx;
        })
        .slice(0, MAX_COMPARE);
      if (ids.length >= 2) {
        state.compareIds = ids;
        saveCompareIds();
        window.setTimeout(function () {
          showToast('已從分享連結載入 ' + ids.length + ' 車對決組合');
          scrollToSection('compare');
        }, 160);
      }
    } catch (_err) {
      // 忽略無效網址參數
    }
  }

  function buildFavoritesShareUrl() {
    var base = window.location.href.split('#')[0].split('?')[0];
    var validIds = state.favoriteIds.filter(function (id) {
      return cars.some(function (c) { return c.id === id; });
    });
    if (!validIds.length) {
      return null;
    }
    var params = new URLSearchParams();
    params.set('favs', validIds.join(','));
    return base + '?' + params.toString() + '#favorites';
  }

  function hydrateFavoritesFromUrl() {
    if (!window.location.search) return;
    try {
      var params = new URLSearchParams(window.location.search);
      var favParam = params.get('favs');
      if (!favParam) return;
      var incomingIds = favParam
        .split(',')
        .map(function (s) { return s.trim(); })
        .filter(function (id) {
          return cars.some(function (c) { return c.id === id; });
        })
        .filter(function (id, idx, arr) {
          return arr.indexOf(id) === idx;
        });
      if (!incomingIds.length) return;
      var merged = incomingIds.slice();
      state.favoriteIds.forEach(function (existingId) {
        if (merged.indexOf(existingId) === -1 && cars.some(function (c) { return c.id === existingId; })) {
          merged.push(existingId);
        }
      });
      state.favoriteIds = merged;
      saveFavoriteIds();
      state.garageView = 'favorites';
      window.setTimeout(function () {
        updateGarageViewTabsUI();
        renderGarage();
        scrollToSection('favorites');
        showToast('已從分享連結載入 ' + incomingIds.length + ' 輛收藏車款');
      }, 180);
    } catch (_err) {
      // 忽略無效網址參數
    }
  }

  function isFavorite(carId) {
    return state.favoriteIds.indexOf(carId) !== -1;
  }

  function bookmarkSvg(filled) {
    return (
      '<svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true" fill="' +
      (filled ? 'currentColor' : 'none') +
      '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>' +
      '</svg>'
    );
  }

  function clampNum(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function loadSavedCustomSim() {
    var def = getDefaultCustomSim();
    try {
      var raw = window.localStorage.getItem(CUSTOM_SIM_STORAGE_KEY);
      if (raw) {
        return normalizeSimData(JSON.parse(raw));
      }
    } catch (_err) {
      // 忽略儲存限制
    }
    return def;
  }

  function saveCustomSim() {
    try {
      window.localStorage.setItem(CUSTOM_SIM_STORAGE_KEY, JSON.stringify(state.customSim));
    } catch (_err) {
      // 忽略儲存例外
    }
  }

  function buildCustomCarObject(sim, overrideId) {
    var u = U();
    var hp = clampNum(Number(sim.horsepower) || 750, 120, 2500);
    var weight = clampNum(Number(sim.curbWeight) || 1420, 700, 2800);
    var pt = sim.powertrainType || 'ice';
    var dt = sim.drivetrainType || 'rwd';
    var aero = sim.aeroPreset || 'sport';
    var name = (sim.name || '').trim() || '自訂性能概念車';

    var powerToWeight = Math.round((hp / weight) * 1000);

    var ptLabelMap = { ice: '純燃油', hybrid: '油電混合', ev: '純電動' };
    var dtLabelMap = {
      awd: '四輪驅動 (AWD)',
      rwd: '後輪驅動 (MR/RR)',
      fwd: '前輪驅動 (FF)'
    };
    var aeroLabelMap = {
      street: '低風阻街道空力',
      sport: '平衡空力套件',
      track: '高下壓力賽道尾翼'
    };

    var driveMult = dt === 'awd' ? 0.86 : dt === 'fwd' ? 1.24 : 1.0;
    var ptLaunchMult = pt === 'ev' ? 0.9 : pt === 'hybrid' ? 0.94 : 1.02;
    var estZeroToHundred = Number(
      clampNum(1.35 + Math.pow(700 / Math.max(80, powerToWeight), 0.72) * 1.12 * driveMult * ptLaunchMult, 1.65, 9.8).toFixed(2)
    );
    var estZeroToTwoHundred = Number(
      clampNum(estZeroToHundred * 2.45 + Math.max(0, (1800 - powerToWeight) * 0.0022), 4.1, 28.5).toFixed(1)
    );

    var aeroSpeedMult = aero === 'street' ? 1.05 : aero === 'track' ? 0.93 : 0.99;
    var ptSpeedMult = pt === 'ev' ? 0.92 : pt === 'hybrid' ? 1.0 : 1.01;
    var estTopSpeed = Math.round(
      clampNum(224 * Math.pow(hp / 220, 0.36) * aeroSpeedMult * ptSpeedMult, 195, 540)
    );

    var ptTorqueRatio = pt === 'ev' ? 1.16 : pt === 'hybrid' ? 0.98 : 0.92;
    var estTorque = Math.round(hp * ptTorqueRatio);
    var estDownforce = aero === 'track' ? Math.round(460 + hp * 0.14) : aero === 'sport' ? Math.round(240 + hp * 0.09) : Math.round(95 + hp * 0.05);

    var powerScore = Math.round(clampNum(14 + 86 * Math.pow(hp / 2107, 0.56), 15, 100));
    var pwrScore = Math.round(clampNum(10 + 90 * Math.pow(powerToWeight / 1180, 0.54), 15, 100));
    var accelScore = Math.round(clampNum(114 - estZeroToHundred * 12.2, 18, 100));
    var speedScore = Math.round(clampNum(((estTopSpeed - 180) / 350) * 85 + 15, 18, 100));

    var aeroHandlingBonus = aero === 'track' ? 9 : aero === 'sport' ? 4 : -1;
    var driveHandlingBonus = dt === 'rwd' ? 3 : dt === 'awd' ? 2 : -6;
    var handlingScore = Math.round(
      clampNum(
        89 - Math.max(0, (weight - 1300) * 0.017) + Math.max(0, (1300 - weight) * 0.014) + aeroHandlingBonus + driveHandlingBonus,
        32,
        100
      )
    );
    var aeroBase = aero === 'track' ? 91 : aero === 'sport' ? 78 : 60;
    var aeroScore = Math.round(clampNum(aeroBase + Math.min(7, hp / 320), 40, 100));

    var overallScore = Math.round(
      (powerScore + pwrScore + accelScore + speedScore + handlingScore + aeroScore) / 6
    );

    var estQuarterMileSec = Number(
      clampNum(estZeroToHundred * 1.15 + Math.pow(1000 / Math.max(120, powerToWeight), 0.58) * 5.4, 7.6, 15.8).toFixed(2)
    );
    var estQuarterMileSpeedKmh = Math.min(
      estTopSpeed,
      Math.round(clampNum(142 + Math.pow(powerToWeight, 0.52) * 4.35, 145, 315))
    );
    var aeroBrakeBonus = aero === 'track' ? -1.4 : aero === 'sport' ? -0.5 : 0.4;
    var estBrakingM = Number(
      clampNum(28.8 + Math.max(0, (weight - 1250) * 0.0042) + aeroBrakeBonus, 27.5, 37.5).toFixed(1)
    );
    var redlineMap = {
      ev: '18,000 rpm（電驅）',
      hybrid: '8,500 rpm（油電）',
      ice: '8,200 rpm（模擬）'
    };
    var powerBandMap = {
      ev: '0 rpm 起即輸出峰值扭力，全速域線性推力',
      hybrid: '低轉電驅填補渦輪遲滯，高轉內燃機接力延展',
      ice: '依排氣量與空力設定推估，中高轉速輸出最為飽滿'
    };

    return {
      id: overrideId || CUSTOM_CAR_ID,
      country: overrideId && overrideId.indexOf(SAVED_PREFIX) === 0 ? '已存清單' : '自訂試算',
      countryEn: 'Custom',
      city: aeroLabelMap[aero],
      region: 'custom',
      regionLabel: '試算',
      brand: name,
      model: u.formatPower(hp) + ' · ' + u.formatWeight(weight),
      year: 2025,
      powertrainType: pt,
      powertrainLabel: ptLabelMap[pt],
      brandCategory: 'custom',
      brandCategoryLabel: '自訂試算',
      engine: '模擬推算 · ' + ptLabelMap[pt] + ' (' + u.formatPower(hp) + ')',
      transmission: pt === 'ev' ? '多速/單速電驅直驅推算' : '高效能雙離合器模擬',
      drivetrain: dtLabelMap[dt],
      horsepower: hp,
      torque: estTorque,
      accelZeroToHundred: estZeroToHundred,
      accelZeroToTwoHundred: estZeroToTwoHundred,
      quarterMileSec: estQuarterMileSec,
      quarterMileSpeedKmh: estQuarterMileSpeedKmh,
      brakingHundredToZeroM: estBrakingM,
      priceUsdK: null,
      redlineLabel: redlineMap[pt] || '8,200 rpm（模擬）',
      powerBandNote: powerBandMap[pt] || powerBandMap.ice,
      eraHighlight: '依自訂馬力、車重與傳動架構即時演算之性能概念方案',
      topSpeed: estTopSpeed,
      curbWeight: weight,
      powerToWeight: powerToWeight,
      downforceKg: estDownforce,
      overallScore: overallScore,
      trackNote: '試算綜合評級 ' + overallScore + ' / 100',
      radar: {
        power: powerScore,
        accel: accelScore,
        topSpeed: speedScore,
        powerToWeight: pwrScore,
        handling: handlingScore,
        aero: aeroScore
      }
    };
  }

  function getCarById(id) {
    if (id === CUSTOM_CAR_ID) {
      return buildCustomCarObject(state.customSim, CUSTOM_CAR_ID);
    }
    if (typeof id === 'string' && id.indexOf(SAVED_PREFIX) === 0) {
      var buildId = id.slice(SAVED_PREFIX.length);
      var foundBuild = state.savedBuilds.find(function (b) {
        return b.id === buildId;
      });
      if (foundBuild) {
        return buildCustomCarObject(foundBuild, id);
      }
    }
    return (
      cars.find(function (c) {
        return c.id === id;
      }) || cars[0]
    );
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function bindImageFallback(imgEl, car) {
    if (!imgEl) return;
    imgEl.onerror = function () {
      var parent = imgEl.parentNode;
      if (!parent) return;
      var fallback = document.createElement('div');
      fallback.className = 'media-fallback';
      fallback.innerHTML =
        '<strong>' +
        escapeHtml(car.country + ' · ' + car.brand + ' ' + car.model) +
        '</strong>' +
        '<span>' +
        escapeHtml(car.engine) +
        '</span>';
      parent.replaceChild(fallback, imgEl);
    };
  }

  /* ========================================================================
     Hero 焦點展示與快速國家切換
     ======================================================================== */

  function renderHeroCountryTabs() {
    var tabsRoot = document.getElementById('hero-country-tabs');
    if (!tabsRoot) return;
    tabsRoot.innerHTML = '';

    var featuredCandidates = ['germany', 'italy', 'japan', 'usa', 'uk', 'sweden'];
    featuredCandidates.forEach(function (id) {
      var car = getCarById(id);
      if (!car) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seg-btn' + (state.featuredId === id ? ' is-active' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', state.featuredId === id ? 'true' : 'false');
      btn.textContent = car.country;
      btn.addEventListener('click', function () {
        state.featuredId = id;
        renderHeroCountryTabs();
        renderHeroShowcase();
      });
      tabsRoot.appendChild(btn);
    });
  }

  function renderHeroShowcase() {
    var car = getCarById(state.featuredId);
    if (!car) return;

    var frame = document.getElementById('hero-media-frame');
    var img = document.getElementById('hero-car-image');
    var meta = document.getElementById('hero-car-meta');
    var name = document.getElementById('hero-car-name');
    var telemetry = document.getElementById('hero-telemetry-row');
    var inspectBtn = document.getElementById('hero-inspect-btn');

    if (frame && (!img || img.tagName !== 'IMG')) {
      var freshImg = document.createElement('img');
      freshImg.id = 'hero-car-image';
      freshImg.setAttribute('referrerpolicy', 'no-referrer');
      frame.insertBefore(freshImg, frame.firstChild);
      img = freshImg;
    }

    if (img) {
      img.src = car.image;
      img.alt = car.country + ' ' + car.brand + ' ' + car.model;
      bindImageFallback(img, car);
    }

    if (meta) {
      meta.textContent = car.country + ' · ' + car.city + ' · ' + car.engine;
    }
    if (name) {
      name.textContent = car.brand + ' ' + car.model;
    }
    if (inspectBtn) {
      inspectBtn.onclick = function () {
        openCarModal(car.id, inspectBtn);
      };
    }

    if (telemetry) {
      var u = U();
      telemetry.innerHTML =
        '<div class="telemetry-cell">' +
        '<span class="telemetry-label">最大馬力</span>' +
        '<strong class="telemetry-value tabular-nums">' +
        u.formatPower(car.horsepower) +
        '</strong>' +
        '</div>' +
        '<div class="telemetry-cell">' +
        '<span class="telemetry-label">' +
        u.getZeroToHundredLabel() +
        '</span>' +
        '<strong class="telemetry-value tabular-nums">' +
        u.formatAccel(car.accelZeroToHundred) +
        '</strong>' +
        '</div>' +
        '<div class="telemetry-cell">' +
        '<span class="telemetry-label">最高極速</span>' +
        '<strong class="telemetry-value tabular-nums">' +
        u.formatSpeed(car.topSpeed) +
        '</strong>' +
        '</div>' +
        '<div class="telemetry-cell">' +
        '<span class="telemetry-label">馬力重量比</span>' +
        '<strong class="telemetry-value tabular-nums">' +
        u.formatPowerToWeight(car.powerToWeight) +
        '</strong>' +
        '</div>';
    }
  }

  function renderHeroKpiStrip() {
    if (cars.length === 0) return;
    var u = U();
    var maxHp = Math.max.apply(null, cars.map(function (c) { return c.horsepower; }));
    var minAccel = Math.min.apply(null, cars.map(function (c) { return c.accelZeroToHundred; }));
    var maxSpeed = Math.max.apply(null, cars.map(function (c) { return c.topSpeed; }));

    var totalCarsEl = document.getElementById('kpi-total-cars');
    var maxHpEl = document.getElementById('kpi-max-hp');
    var bestAccelLabelEl = document.getElementById('kpi-best-accel-label');
    var bestAccelEl = document.getElementById('kpi-best-accel');
    var maxSpeedEl = document.getElementById('kpi-max-speed');

    if (totalCarsEl) {
      var nationCount = countriesData.length || 15;
      totalCarsEl.innerHTML =
        nationCount +
        ' <span class="kpi-unit">國</span> · ' +
        cars.length +
        ' <span class="kpi-unit">輛</span>';
    }
    if (maxHpEl) {
      maxHpEl.innerHTML =
        u.convertPower(maxHp).toLocaleString('zh-TW') +
        ' <span class="kpi-unit">' +
        u.getPowerUnitLabel() +
        '</span>';
    }
    if (bestAccelLabelEl) {
      bestAccelLabelEl.textContent = '最快 ' + u.getZeroToHundredLabel();
    }
    if (bestAccelEl) {
      bestAccelEl.innerHTML =
        Number(minAccel).toFixed(2).replace(/0$/, '') + ' <span class="kpi-unit">秒</span>';
    }
    if (maxSpeedEl) {
      maxSpeedEl.innerHTML =
        u.convertSpeed(maxSpeed).toLocaleString('zh-TW') +
        ' <span class="kpi-unit">' +
        u.getSpeedUnitLabel() +
        '</span>';
    }
  }

  /* ========================================================================
     互動式十國產地分布地圖
     ======================================================================== */

  function selectMapCountry(countryName) {
    if (!countryName) return;
    state.mapCountry = countryName;
    renderOriginMapSection();
  }

  function renderOriginMapSection() {
    var svgWrap = document.getElementById('origin-map-svg-wrap');
    var stripEl = document.getElementById('origin-map-strip');
    var detailEl = document.getElementById('origin-map-detail');
    if (!svgWrap || !countriesData.length) return;

    var activeCountryObj =
      countriesData.find(function (c) {
        return c.country === state.mapCountry;
      }) || countriesData[0];
    state.mapCountry = activeCountryObj.country;

    if (window.CarCharts && typeof window.CarCharts.renderOriginMap === 'function') {
      window.CarCharts.renderOriginMap(svgWrap, countriesData, {
        activeCountry: state.mapCountry,
        zoomMode: state.mapZoom,
        cars: cars,
        onSelectCountry: selectMapCountry
      });
    }

    if (stripEl) {
      stripEl.innerHTML = '';
      countriesData.forEach(function (item) {
        var count = cars.filter(function (c) {
          return c.country === item.country;
        }).length;
        var isActive = item.country === state.mapCountry;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'map-strip-btn' + (isActive ? ' is-active' : '');
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        btn.innerHTML =
          '<span>' +
          escapeHtml(item.country) +
          '</span>' +
          '<span class="map-strip-count tabular-nums">' +
          count +
          '</span>';
        btn.addEventListener('click', function () {
          selectMapCountry(item.country);
        });
        stripEl.appendChild(btn);
      });
    }

    if (detailEl) {
      var u = U();
      var nationCars = cars.filter(function (c) {
        return c.country === activeCountryObj.country;
      });
      var yearSpan =
        nationCars.length > 0
          ? Math.min.apply(
              null,
              nationCars.map(function (c) {
                return c.year || 2024;
              })
            ) +
            '–' +
            Math.max.apply(
              null,
              nationCars.map(function (c) {
                return c.year || 2024;
              })
            )
          : '';

      detailEl.innerHTML = '';

      var head = document.createElement('div');
      head.className = 'map-detail-head';
      head.innerHTML =
        '<div class="map-detail-meta">' +
        escapeHtml(activeCountryObj.countryEn) +
        ' · ' +
        escapeHtml(activeCountryObj.hub) +
        (yearSpan ? ' · ' + escapeHtml(yearSpan) : '') +
        '</div>' +
        '<h3 class="map-detail-title">' +
        escapeHtml(activeCountryObj.country) +
        '代表車款（' +
        nationCars.length +
        ' 輛）</h3>' +
        '<p class="map-detail-tagline">' +
        escapeHtml(activeCountryObj.tagline) +
        '</p>';
      detailEl.appendChild(head);

      var list = document.createElement('div');
      list.className = 'map-detail-cars';

      nationCars.forEach(function (car) {
        var isInDuel = state.compareIds.indexOf(car.id) !== -1;
        var card = document.createElement('article');
        card.className = 'map-car-card';

        var thumbWrap = document.createElement('div');
        thumbWrap.className = 'map-car-thumb';
        var img = document.createElement('img');
        img.src = car.image;
        img.alt = car.country + ' ' + car.brand + ' ' + car.model;
        img.loading = 'lazy';
        img.setAttribute('referrerpolicy', 'no-referrer');
        bindImageFallback(img, car);
        thumbWrap.appendChild(img);

        var info = document.createElement('div');
        info.className = 'map-car-info';

        var meta = document.createElement('div');
        meta.className = 'map-car-meta';
        meta.textContent =
          (car.year ? car.year + ' · ' : '') + car.city + ' · ' + car.powertrainLabel;

        var title = document.createElement('h4');
        title.className = 'map-car-title';
        title.textContent = car.brand + ' ' + car.model;

        var stats = document.createElement('div');
        stats.className = 'map-car-stats tabular-nums';
        stats.innerHTML =
          '<span>' +
          escapeHtml(u.formatPower(car.horsepower)) +
          '</span>' +
          '<span>' +
          escapeHtml(u.getZeroToHundredLabel().replace(' km/h', '').replace(' mph', '')) +
          ' ' +
          escapeHtml(u.formatAccel(car.accelZeroToHundred)) +
          '</span>' +
          '<span>極速 ' +
          escapeHtml(u.formatSpeed(car.topSpeed)) +
          '</span>' +
          '<span>' +
          escapeHtml(formatPriceUsd(car.priceUsdK)) +
          '</span>';

        var actions = document.createElement('div');
        actions.className = 'map-car-actions';

        var detailBtn = document.createElement('button');
        detailBtn.type = 'button';
        detailBtn.className = 'btn btn-secondary';
        detailBtn.textContent = '技術檔案';
        detailBtn.addEventListener('click', function () {
          var mapIds = nationCars.map(function (c) { return c.id; });
          openCarModal(car.id, detailBtn, null, mapIds, activeCountryObj.country);
        });

        var duelBtn = document.createElement('button');
        duelBtn.type = 'button';
        duelBtn.className = 'btn ' + (isInDuel ? 'btn-subtle is-selected' : 'btn-primary');
        duelBtn.textContent = isInDuel ? '已在對決' : '加入對決';
        duelBtn.addEventListener('click', function () {
          toggleCompareCar(car.id);
          renderOriginMapSection();
        });

        actions.appendChild(detailBtn);
        actions.appendChild(duelBtn);

        info.appendChild(meta);
        info.appendChild(title);
        info.appendChild(stats);
        info.appendChild(actions);

        card.appendChild(thumbWrap);
        card.appendChild(info);
        list.appendChild(card);
      });

      detailEl.appendChild(list);

      var battleBtn = document.createElement('button');
      battleBtn.type = 'button';
      battleBtn.className = 'btn btn-primary map-jump-btn';
      var duelCountLabel = nationCars.length === 2 ? '雙車' : nationCars.length === 3 ? '三車' : nationCars.length + '車';
      battleBtn.textContent = '一鍵啟動' + activeCountryObj.country + duelCountLabel + '同國內戰';
      battleBtn.addEventListener('click', function () {
        launchCountryDuel(activeCountryObj.country, true);
      });
      detailEl.appendChild(battleBtn);

      var jumpBtn = document.createElement('button');
      jumpBtn.type = 'button';
      jumpBtn.className = 'btn btn-subtle map-jump-btn';
      jumpBtn.textContent = '在車庫中篩選' + activeCountryObj.country + '全部車款';
      jumpBtn.addEventListener('click', function () {
        state.garageView = 'all';
        state.region = 'all';
        state.powertrain = 'all';
        state.era = 'all';
        state.search = activeCountryObj.country;
        var searchEl = document.getElementById('car-search');
        if (searchEl) searchEl.value = activeCountryObj.country;
        syncSegmentedButtons('#region-filters', 'data-region', 'all');
        syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
        syncSegmentedButtons('#era-filters', 'data-era', 'all');
        updateGarageViewTabsUI();
        renderGarage();
        scrollToSection('garage');
      });
      detailEl.appendChild(jumpBtn);
    }
  }

  function showToast(message) {
    var toast = document.getElementById('toast-banner');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    toast.classList.add('is-visible');
    if (state.toastTimerId) {
      window.clearTimeout(state.toastTimerId);
    }
    state.toastTimerId = window.setTimeout(function () {
      toast.classList.remove('is-visible');
      window.setTimeout(function () {
        if (!toast.classList.contains('is-visible')) {
          toast.hidden = true;
        }
      }, 220);
    }, 2800);
  }

  function launchCountryDuel(countryName, shouldScroll) {
    var lineup = cars
      .filter(function (c) {
        return c.country === countryName;
      })
      .sort(function (a, b) {
        return (b.year || 0) - (a.year || 0);
      })
      .slice(0, MAX_COMPARE);
    if (lineup.length < 2) return;
    state.compareIds = lineup.map(function (c) {
      return c.id;
    });
    saveCompareIds();
    updateDuelCountUI();
    renderGarage();
    renderOriginMapSection();
    renderCompareDashboard();
    if (shouldScroll) {
      scrollToSection('compare');
    }
    showToast('已載入「' + countryName + '」' + lineup.length + ' 車同國內戰對決');
  }

  function renderCountryDuelBar() {
    var bar = document.getElementById('country-duel-bar');
    if (!bar || !countriesData.length) return;
    bar.innerHTML = '';

    var activeCars = state.compareIds
      .map(function (id) {
        return getCarById(id);
      })
      .filter(Boolean);
    var activeNation =
      activeCars.length >= 2 &&
      activeCars.every(function (c) {
        return c.country === activeCars[0].country && !c.isCustom;
      })
        ? activeCars[0].country
        : null;

    countriesData.forEach(function (item) {
      var nationCars = cars.filter(function (c) {
        return c.country === item.country;
      });
      if (nationCars.length < 2) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      var isActive = activeNation === item.country;
      btn.className = 'country-duel-btn' + (isActive ? ' is-active' : '');
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      btn.innerHTML =
        '<span>' +
        escapeHtml(item.country) +
        '</span>' +
        '<span class="country-duel-count tabular-nums">' +
        nationCars.length +
        '</span>';
      btn.addEventListener('click', function () {
        launchCountryDuel(item.country, false);
      });
      bar.appendChild(btn);
    });
  }

  /* ========================================================================
     國家車庫篩選與渲染
     ======================================================================== */

  function populateBrandSelects() {
    var brandCounts = {};
    cars.forEach(function (c) {
      brandCounts[c.brand] = (brandCounts[c.brand] || 0) + 1;
    });
    var brandNames = Object.keys(brandCounts).sort(function (a, b) {
      return a.localeCompare(b, 'zh-Hant');
    });
    var configs = [
      { id: 'brand-select', value: state.brandName },
      { id: 'lb-brand-select', value: state.lbBrandName }
    ];
    configs.forEach(function (cfg) {
      var selectEl = document.getElementById(cfg.id);
      if (!selectEl) return;
      selectEl.innerHTML = '';
      var allOpt = document.createElement('option');
      allOpt.value = 'all';
      allOpt.textContent = '全部品牌 (' + brandNames.length + ')';
      selectEl.appendChild(allOpt);
      brandNames.forEach(function (brand) {
        var opt = document.createElement('option');
        opt.value = brand;
        opt.textContent = brand + ' (' + brandCounts[brand] + ')';
        selectEl.appendChild(opt);
      });
      selectEl.value = cfg.value || 'all';
    });
  }

  function getFilteredGarageCars() {
    var q = state.search.trim().toLowerCase();

    var list = cars.filter(function (car) {
      if (state.garageView === 'favorites' && !isFavorite(car.id)) return false;
      if (state.region !== 'all' && car.region !== state.region) return false;
      if (state.powertrain !== 'all' && car.powertrainType !== state.powertrain) return false;
      if (state.era === 'modern' && (car.year || 2024) < 2018) return false;
      if (state.era === 'classic' && (car.year || 2024) > 2017) return false;
      if (state.brandCategory !== 'all' && car.brandCategory !== state.brandCategory) return false;
      if (state.brandName !== 'all' && car.brand !== state.brandName) return false;
      if (q) {
        var haystack = [
          car.country,
          car.countryEn,
          car.city,
          car.brand,
          car.brandCategoryLabel || '',
          car.model,
          car.engine,
          car.powertrainLabel
        ]
          .join(' ')
          .toLowerCase();
        if (haystack.indexOf(q) === -1) return false;
      }
      return true;
    });

    list.sort(function (a, b) {
      switch (state.garageSort) {
        case 'accel-asc':
          return a.accelZeroToHundred - b.accelZeroToHundred;
        case 'quarter-asc':
          var aq = typeof a.quarterMileSec === 'number' ? a.quarterMileSec : Infinity;
          var bq = typeof b.quarterMileSec === 'number' ? b.quarterMileSec : Infinity;
          return aq - bq;
        case 'speed-desc':
          return b.topSpeed - a.topSpeed;
        case 'pwr-desc':
          return b.powerToWeight - a.powerToWeight;
        case 'price-asc':
          var ap = typeof a.priceUsdK === 'number' ? a.priceUsdK : Infinity;
          var bp = typeof b.priceUsdK === 'number' ? b.priceUsdK : Infinity;
          return ap - bp;
        case 'ring-asc':
          var aSec = a.nurburgring && typeof a.nurburgring.lapSeconds === 'number' ? a.nurburgring.lapSeconds : Infinity;
          var bSec = b.nurburgring && typeof b.nurburgring.lapSeconds === 'number' ? b.nurburgring.lapSeconds : Infinity;
          if (aSec !== bSec) return aSec - bSec;
          return b.horsepower - a.horsepower;
        case 'hp-desc':
        default:
          return b.horsepower - a.horsepower;
      }
    });

    return list;
  }

  function updateGarageViewTabsUI() {
    var allCountEl = document.getElementById('garage-all-count');
    var favCountEl = document.getElementById('garage-fav-count');
    var quickActions = document.getElementById('favorites-quick-actions');
    var compareFavsBtn = document.getElementById('compare-favorites-btn');

    if (allCountEl) allCountEl.textContent = '(' + cars.length + ')';
    if (favCountEl) favCountEl.textContent = '(' + state.favoriteIds.length + ')';

    document.querySelectorAll('#garage-view-tabs [data-garage-view]').forEach(function (tabBtn) {
      var view = tabBtn.getAttribute('data-garage-view');
      var active = state.garageView === view;
      tabBtn.classList.toggle('is-active', active);
      tabBtn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    if (quickActions) {
      var showQuick = state.garageView === 'favorites' && state.favoriteIds.length > 0;
      quickActions.hidden = !showQuick;
    }

    if (compareFavsBtn) {
      compareFavsBtn.hidden = state.favoriteIds.length < 2;
    }
  }

  function setGarageView(viewName) {
    state.garageView = viewName === 'favorites' ? 'favorites' : 'all';
    updateGarageViewTabsUI();
    renderGarage();
  }

  function toggleFavoriteCar(carId) {
    var idx = state.favoriteIds.indexOf(carId);
    if (idx !== -1) {
      state.favoriteIds.splice(idx, 1);
    } else {
      state.favoriteIds.push(carId);
    }
    saveFavoriteIds();
    updateGarageViewTabsUI();
    renderGarage();
  }

  function clearAllFavorites() {
    state.favoriteIds = [];
    saveFavoriteIds();
    updateGarageViewTabsUI();
    renderGarage();
  }

  function compareTopFavorites() {
    if (state.favoriteIds.length < 2) return;
    state.compareIds = state.favoriteIds.slice(0, MAX_COMPARE);
    saveCompareIds();
    updateDuelCountUI();
    renderGarage();
    renderCompareDashboard();
    scrollToSection('compare');
  }

  function renderGarage() {
    var grid = document.getElementById('car-grid');
    var statusEl = document.getElementById('garage-status');
    if (!grid) return;

    updateGarageViewTabsUI();

    var filtered = getFilteredGarageCars();
    var hasActiveFilters =
      state.garageView === 'favorites' ||
      state.region !== 'all' ||
      state.powertrain !== 'all' ||
      state.era !== 'all' ||
      state.brandCategory !== 'all' ||
      state.brandName !== 'all' ||
      Boolean(state.search && state.search.trim()) ||
      state.garageSort !== 'hp-desc';
    var quickResetBtn = document.getElementById('garage-quick-reset-btn');
    if (quickResetBtn) quickResetBtn.hidden = !hasActiveFilters;
    if (state.filtersHydrated) {
      syncGarageFiltersToUrl();
    }

    if (statusEl) {
      if (state.garageView === 'favorites') {
        statusEl.textContent =
          '我的收藏清單：顯示 ' + filtered.length + ' / 共收藏 ' + state.favoriteIds.length + ' 輛車款';
      } else {
        statusEl.textContent = '目前顯示 ' + filtered.length + ' / ' + cars.length + ' 輛代表車款';
      }
    }

    grid.innerHTML = '';

    if (filtered.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'empty-state';

      if (state.garageView === 'favorites' && state.favoriteIds.length === 0) {
        empty.innerHTML =
          '<h3>收藏清單目前為空</h3>' +
          '<p>在各國車庫卡片上點擊「加入收藏夾」，即可將喜愛的性能車款儲存到此清單。</p>' +
          '<button type="button" id="go-all-garage-btn" class="btn btn-primary">瀏覽全部國家車庫</button>';
        grid.appendChild(empty);

        var goAllBtn = document.getElementById('go-all-garage-btn');
        if (goAllBtn) {
          goAllBtn.addEventListener('click', function () {
            setGarageView('all');
          });
        }
      } else {
        empty.innerHTML =
          '<h3>找不到符合條件的國家車款</h3>' +
          '<p>請嘗試清除關鍵字或切換洲別與動力形式篩選條件。</p>' +
          '<button type="button" id="reset-garage-filters" class="btn btn-primary">重設全部篩選條件</button>';
        grid.appendChild(empty);

        var resetBtn = document.getElementById('reset-garage-filters');
        if (resetBtn) {
          resetBtn.addEventListener('click', resetGarageFilters);
        }
      }
      return;
    }

    filtered.forEach(function (car) {
      var isInDuel = state.compareIds.indexOf(car.id) !== -1;
      var favorited = isFavorite(car.id);
      var card = document.createElement('article');
      card.className = 'car-card' + (isInDuel ? ' is-in-duel' : '');

      var media = document.createElement('div');
      media.className = 'car-card-media';
      var img = document.createElement('img');
      img.src = car.image;
      img.alt = car.country + ' ' + car.brand + ' ' + car.model;
      img.loading = 'lazy';
      img.setAttribute('referrerpolicy', 'no-referrer');
      bindImageFallback(img, car);
      media.appendChild(img);

      var body = document.createElement('div');
      body.className = 'car-card-body';

      var meta = document.createElement('div');
      meta.className = 'card-meta-line';
      meta.textContent = car.country + ' · ' + car.city + ' · ' + car.powertrainLabel;

      var brandTagLine = document.createElement('div');
      brandTagLine.className = 'card-brand-row';
      if (car.brandCategory && car.brandCategoryLabel) {
        var brandTag = document.createElement('span');
        brandTag.className = 'card-brand-tag brand-cat-' + car.brandCategory;
        brandTag.textContent = car.brandCategoryLabel;
        brandTagLine.appendChild(brandTag);
      }
      var brandHubBtn = document.createElement('button');
      brandHubBtn.type = 'button';
      brandHubBtn.className = 'card-brand-hub-btn';
      brandHubBtn.textContent = car.brand + ' 專頁 ›';
      brandHubBtn.setAttribute('aria-label', '開啟 ' + car.brand + ' 品牌專頁');
      brandHubBtn.addEventListener('click', function () {
        openBrandModal(car.brand, brandHubBtn);
      });
      brandTagLine.appendChild(brandHubBtn);

      var title = document.createElement('h3');
      title.className = 'card-title';
      title.textContent = car.brand + ' ' + car.model;

      var sub = document.createElement('p');
      sub.className = 'card-subtitle';
      sub.textContent = car.engine;

      var specs = document.createElement('div');
      specs.className = 'card-specs';
      var u = U();
      specs.innerHTML =
        '<div><span class="spec-label">最大馬力</span><strong class="spec-value tabular-nums">' +
        u.formatPower(car.horsepower) +
        '</strong></div>' +
        '<div><span class="spec-label">' +
        u.getZeroToHundredLabel() +
        '</span><strong class="spec-value tabular-nums">' +
        u.formatAccel(car.accelZeroToHundred) +
        '</strong></div>' +
        '<div><span class="spec-label">最高極速</span><strong class="spec-value tabular-nums">' +
        u.formatSpeed(car.topSpeed) +
        '</strong></div>' +
        '<div><span class="spec-label">推重比</span><strong class="spec-value tabular-nums">' +
        u.formatPowerToWeight(car.powerToWeight) +
        '</strong></div>';

      var actions = document.createElement('div');
      actions.className = 'card-actions';

      var ringRankInfo = getNurburgringRankMap();
      var ringRank = ringRankInfo.map[car.id];
      var isClassic = (car.year || 2024) <= 2017;
      var eraTag = (car.year ? car.year + ' 年式 · ' : '') + (isClassic ? '經典傳奇' : '現代世代');
      var ringBadgeText = ringRank
        ? '北環 #' + String(ringRank).padStart(2, '0') + ' · ' + car.nurburgring.lapDisplay
        : '無官方北環計時';

      var badgeLine = document.createElement('div');
      badgeLine.className = 'card-badges-line';
      badgeLine.innerHTML =
        '<span class="card-era-tag' +
        (isClassic ? ' is-classic' : '') +
        '">' +
        escapeHtml(eraTag) +
        '</span>' +
        '<span class="card-ring-tag' +
        (ringRank ? ' is-timed' : '') +
        ' tabular-nums">' +
        escapeHtml(ringBadgeText) +
        '</span>';

      var filteredIds = filtered.map(function (c) { return c.id; });
      var garageNavLabel = state.garageView === 'favorites' ? '收藏清單' : '車庫篩選';

      var detailBtn = document.createElement('button');
      detailBtn.type = 'button';
      detailBtn.className = 'btn btn-secondary';
      detailBtn.textContent = '技術檔案';
      detailBtn.addEventListener('click', function () {
        openCarModal(car.id, detailBtn, null, filteredIds, garageNavLabel);
      });

      var duelBtn = document.createElement('button');
      duelBtn.type = 'button';
      duelBtn.className = 'btn ' + (isInDuel ? 'btn-subtle is-selected' : 'btn-primary');
      duelBtn.textContent = isInDuel ? '已在對決中' : '加入對決';
      duelBtn.addEventListener('click', function () {
        toggleCompareCar(car.id);
      });

      var favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = 'btn btn-fav' + (favorited ? ' is-favorited' : '');
      favBtn.setAttribute('aria-pressed', favorited ? 'true' : 'false');
      favBtn.innerHTML = bookmarkSvg(favorited) + '<span>' + (favorited ? '已收藏（點擊移除）' : '加入收藏夾') + '</span>';
      favBtn.addEventListener('click', function () {
        toggleFavoriteCar(car.id);
      });

      actions.appendChild(detailBtn);
      actions.appendChild(duelBtn);
      actions.appendChild(favBtn);

      body.appendChild(meta);
      if (brandTagLine.firstChild) body.appendChild(brandTagLine);
      body.appendChild(title);
      body.appendChild(sub);
      body.appendChild(badgeLine);
      body.appendChild(specs);
      body.appendChild(actions);

      card.appendChild(media);
      card.appendChild(body);
      attachCardTilt(card);
      grid.appendChild(card);
    });
  }

  function attachCardTilt(card) {
    if (!card) return;
    var supportsFineHover =
      window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!supportsFineHover || reducedMotion) return;

    var rafPending = false;
    var latestEvent = null;

    function updateTilt() {
      rafPending = false;
      if (!latestEvent) return;
      var rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      var relX = Math.max(0, Math.min(1, (latestEvent.clientX - rect.left) / rect.width));
      var relY = Math.max(0, Math.min(1, (latestEvent.clientY - rect.top) / rect.height));

      var tiltY = ((relX - 0.5) * 11).toFixed(2) + 'deg';
      var tiltX = ((0.5 - relY) * 9).toFixed(2) + 'deg';

      card.style.setProperty('--tilt-x', tiltX);
      card.style.setProperty('--tilt-y', tiltY);
      card.style.setProperty('--lift', '-5px');
      card.style.setProperty('--mx', (relX * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (relY * 100).toFixed(1) + '%');
    }

    card.addEventListener('pointerenter', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      card.classList.add('is-tilting');
    });

    card.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      latestEvent = e;
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(updateTilt);
      }
    });

    card.addEventListener('pointerleave', function () {
      latestEvent = null;
      card.classList.remove('is-tilting');
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
      card.style.setProperty('--lift', '0px');
      card.style.setProperty('--mx', '50%');
      card.style.setProperty('--my', '50%');
    });
  }

  function resetGarageFilters() {
    state.region = 'all';
    state.powertrain = 'all';
    state.era = 'all';
    state.brandCategory = 'all';
    state.brandName = 'all';
    state.search = '';
    state.garageSort = 'hp-desc';

    var searchEl = document.getElementById('car-search');
    var sortEl = document.getElementById('car-sort');
    var brandSelectEl = document.getElementById('brand-select');
    if (searchEl) searchEl.value = '';
    if (sortEl) sortEl.value = 'hp-desc';
    if (brandSelectEl) brandSelectEl.value = 'all';

    syncSegmentedButtons('#region-filters', 'data-region', 'all');
    syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
    syncSegmentedButtons('#era-filters', 'data-era', 'all');
    syncSegmentedButtons('#brand-category-filters', 'data-brand-cat', 'all');
    renderGarage();
  }

  function syncSegmentedButtons(rootSelector, attrName, activeValue) {
    var buttons = document.querySelectorAll(rootSelector + ' [' + attrName + ']');
    buttons.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute(attrName) === activeValue);
    });
  }

  /* ========================================================================
     偏好條件推薦代表車款引導
     ======================================================================== */

  function scoreCarForFinder(car) {
    var score = 0;
    var reasons = [];
    var price = typeof car.priceUsdK === 'number' ? car.priceUsdK : 9999;

    // 預算權重（35 分）
    if (state.finderBudget === 'all') {
      score += 30;
    } else if (state.finderBudget === 'entry') {
      if (price < 150) {
        score += 35;
        reasons.push('售價位於親民門檻');
      } else if (price <= 260) {
        score += 18;
      } else {
        score += 4;
      }
    } else if (state.finderBudget === 'mid') {
      if (price >= 150 && price <= 600) {
        score += 35;
        reasons.push('落在主力預算帶');
      } else if (price < 150 || price <= 950) {
        score += 18;
      } else {
        score += 5;
      }
    } else if (state.finderBudget === 'hyper') {
      if (price > 600) {
        score += 35;
        reasons.push('頂級收藏級旗艦定位');
      } else if (price >= 240) {
        score += 19;
      } else {
        score += 6;
      }
    }

    // 動力偏好權重（25 分）
    if (state.finderPowertrain === 'all') {
      score += 22;
    } else if (car.powertrainType === state.finderPowertrain) {
      score += 25;
      reasons.push(car.powertrainLabel + '架構相符');
    } else {
      score += 4;
    }

    // 駕馭取向權重（40 分）
    var r = car.radar || {};
    if (state.finderStyle === 'track') {
      var ringBonus = car.nurburgring && typeof car.nurburgring.lapSeconds === 'number'
        ? clampNum((470 - car.nurburgring.lapSeconds) * 0.25, 0, 14)
        : 0;
      score += Math.round(((r.handling || 70) * 0.45 + (r.aero || 70) * 0.35) * 0.34 + ringBonus);
      reasons.push('彎道下壓力與操控均衡');
    } else if (state.finderStyle === 'speed') {
      score += Math.round(((r.topSpeed || 70) * 0.45 + (r.power || 70) * 0.35 + (r.accel || 70) * 0.2) * 0.4);
      reasons.push('極速與加速數據頂尖');
    } else if (state.finderStyle === 'value') {
      var hpPerK = price > 0 ? car.horsepower / price : 0;
      var valScore = clampNum((hpPerK / 9.8) * 40, 8, 40);
      score += Math.round(valScore);
      reasons.push('每萬美元換得馬力比突出');
    } else {
      var avg =
        ((r.power || 70) +
          (r.accel || 70) +
          (r.topSpeed || 70) +
          (r.powerToWeight || 70) +
          (r.handling || 70) +
          (r.aero || 70)) /
        6;
      score += Math.round(avg * 0.4);
      reasons.push('六維能力曲線最均衡');
    }

    return {
      car: car,
      matchPct: clampNum(Math.round(score), 18, 99),
      reason: reasons[0] || car.eraHighlight || car.trackNote
    };
  }

  function renderCarFinder() {
    var root = document.getElementById('finder-results');
    if (!root) return;

    var u = U();
    var ranked = cars
      .map(scoreCarForFinder)
      .sort(function (a, b) {
        if (b.matchPct !== a.matchPct) return b.matchPct - a.matchPct;
        return b.car.horsepower - a.car.horsepower;
      })
      .slice(0, 3);

    root.innerHTML = '';
    ranked.forEach(function (entry, idx) {
      var car = entry.car;
      var isInDuel = state.compareIds.indexOf(car.id) !== -1;
      var card = document.createElement('article');
      card.className = 'finder-card' + (idx === 0 ? ' is-top-match' : '');

      var head = document.createElement('div');
      head.className = 'finder-card-head';
      head.innerHTML =
        '<span class="finder-rank tabular-nums">#' +
        (idx + 1) +
        ' · ' +
        escapeHtml(car.country) +
        '</span>' +
        '<strong class="finder-score tabular-nums">契合 ' +
        entry.matchPct +
        '%</strong>';

      var title = document.createElement('h4');
      title.className = 'finder-card-title';
      title.textContent = car.brand + ' ' + car.model;

      var meta = document.createElement('p');
      meta.className = 'finder-card-meta tabular-nums';
      meta.textContent =
        u.formatPower(car.horsepower) +
        ' · ' +
        formatPriceUsd(car.priceUsdK) +
        ' · ' +
        entry.reason;

      var actions = document.createElement('div');
      actions.className = 'finder-card-actions';

      var detailBtn = document.createElement('button');
      detailBtn.type = 'button';
      detailBtn.className = 'btn btn-secondary';
      detailBtn.textContent = '技術檔案';
      detailBtn.addEventListener('click', function () {
        openCarModal(car.id, detailBtn);
      });

      var duelBtn = document.createElement('button');
      duelBtn.type = 'button';
      duelBtn.className = 'btn ' + (isInDuel ? 'btn-subtle is-selected' : 'btn-primary');
      duelBtn.textContent = isInDuel ? '已在對決' : '加入對決';
      duelBtn.addEventListener('click', function () {
        toggleCompareCar(car.id);
        renderCarFinder();
      });

      actions.appendChild(detailBtn);
      actions.appendChild(duelBtn);

      card.appendChild(head);
      card.appendChild(title);
      card.appendChild(meta);
      card.appendChild(actions);
      root.appendChild(card);
    });
  }

  function resetCarFinder() {
    state.finderBudget = 'all';
    state.finderStyle = 'balanced';
    state.finderPowertrain = 'all';
    syncSegmentedButtons('#finder-budget', 'data-finder-budget', 'all');
    syncSegmentedButtons('#finder-style', 'data-finder-style', 'balanced');
    syncSegmentedButtons('#finder-powertrain', 'data-finder-pt', 'all');
    renderCarFinder();
  }

  /* ========================================================================
     對決儀表板與橫向矩陣
     ======================================================================== */

  function toggleCompareCar(carId) {
    var idx = state.compareIds.indexOf(carId);
    if (idx !== -1) {
      if (state.compareIds.length > 2) {
        state.compareIds.splice(idx, 1);
      } else {
        scrollToSection('compare');
        return;
      }
    } else if (state.compareIds.length < MAX_COMPARE) {
      state.compareIds.push(carId);
    } else {
      state.compareIds[MAX_COMPARE - 1] = carId;
    }

    saveCompareIds();
    updateDuelCountUI();
    renderGarage();
    renderCompareDashboard();
  }

  function updateDuelCountUI() {
    var countEl = document.getElementById('duel-count-inline');
    if (countEl) {
      countEl.textContent = '(' + state.compareIds.length + '/' + MAX_COMPARE + ')';
    }
    var mobileCountEl = document.getElementById('mobile-duel-count');
    if (mobileCountEl) {
      mobileCountEl.textContent = '(' + state.compareIds.length + '/' + MAX_COMPARE + ')';
    }
  }

  function populateCompareSelectors() {
    var u = U();
    var customCar = buildCustomCarObject(state.customSim, CUSTOM_CAR_ID);
    var slots = [0, 1, 2, 3];
    slots.forEach(function (slotIdx) {
      var select = document.getElementById('slot-' + slotIdx);
      if (!select) return;
      select.innerHTML = '';

      if (slotIdx === 2) {
        var noneOptC = document.createElement('option');
        noneOptC.value = '';
        noneOptC.textContent = '（不啟用第三席位）';
        select.appendChild(noneOptC);
      } else if (slotIdx === 3) {
        var noneOptD = document.createElement('option');
        noneOptD.value = '';
        noneOptD.textContent = '（不啟用第四席位）';
        select.appendChild(noneOptD);
      }

      cars.forEach(function (car) {
        var opt = document.createElement('option');
        opt.value = car.id;
        opt.textContent = car.country + ' — ' + car.brand + ' ' + car.model;
        select.appendChild(opt);
      });

      var customOpt = document.createElement('option');
      customOpt.value = CUSTOM_CAR_ID;
      customOpt.textContent = '自訂試算 — ' + customCar.brand + ' (' + u.formatPower(customCar.horsepower) + ')';
      select.appendChild(customOpt);

      if (state.savedBuilds.length > 0) {
        var savedGroup = document.createElement('optgroup');
        savedGroup.label = '已儲存的自訂清單';
        state.savedBuilds.forEach(function (b) {
          var sOpt = document.createElement('option');
          sOpt.value = SAVED_PREFIX + b.id;
          sOpt.textContent = b.name + ' (' + u.formatPower(b.horsepower) + ' / ' + u.formatWeight(b.curbWeight) + ')';
          savedGroup.appendChild(sOpt);
        });
        select.appendChild(savedGroup);
      }

      select.value = state.compareIds[slotIdx] || '';
    });
  }

  function stopActiveDragRace() {
    if (state.activeDragRaceCtrl && typeof state.activeDragRaceCtrl.stop === 'function') {
      state.activeDragRaceCtrl.stop();
    }
    state.activeDragRaceCtrl = null;
  }

  function renderCompareDashboard() {
    populateCompareSelectors();
    renderCountryDuelBar();

    var selectedCars = state.compareIds
      .map(function (id) {
        return getCarById(id);
      })
      .filter(Boolean);

    stopActiveDragRace();

    if (window.CarCharts) {
      window.CarCharts.renderRadarChart(
        document.getElementById('radar-chart-container'),
        document.getElementById('radar-legend'),
        selectedCars
      );
      window.CarCharts.renderSprintBars(
        document.getElementById('sprint-bars-container'),
        selectedCars,
        cars.concat([buildCustomCarObject(state.customSim)])
      );
      if (typeof window.CarCharts.renderDragRaceSimulator === 'function') {
        state.activeDragRaceCtrl = window.CarCharts.renderDragRaceSimulator(
          document.getElementById('drag-race-controls'),
          document.getElementById('drag-race-stage'),
          selectedCars
        );
      }
    }

    renderCompareMatrix(selectedCars);
  }

  function renderCompareMatrix(selectedCars) {
    var headRow = document.getElementById('compare-matrix-head');
    var bodyEl = document.getElementById('compare-matrix-body');
    if (!headRow || !bodyEl) return;

    headRow.innerHTML = '<th>工程規格項目</th>';
    selectedCars.forEach(function (car, idx) {
      var th = document.createElement('th');
      th.innerHTML =
        '<span class="slot-color-' +
        idx +
        '">' +
        escapeHtml(car.country) +
        '</span> · ' +
        escapeHtml(car.brand + ' ' + car.model);
      headRow.appendChild(th);
    });

    var u = U();
    var rows = [
      { label: '動力架構', getValue: function (c) { return c.powertrainLabel; } },
      { label: '引擎 / 電驅配置', getValue: function (c) { return c.engine; } },
      { label: '變速箱系統', getValue: function (c) { return c.transmission; } },
      { label: '驅動方式', getValue: function (c) { return c.drivetrain; } },
      {
        label: '最大馬力',
        numeric: function (c) { return c.horsepower; },
        better: 'max',
        getValue: function (c) { return u.formatPower(c.horsepower); }
      },
      {
        label: '峰值扭力',
        numeric: function (c) { return c.torque; },
        better: 'max',
        getValue: function (c) { return u.formatTorque(c.torque); }
      },
      {
        label: u.getZeroToHundredLabel() + ' 加速',
        numeric: function (c) { return c.accelZeroToHundred; },
        better: 'min',
        getValue: function (c) { return u.formatAccel(c.accelZeroToHundred); }
      },
      {
        label: u.getZeroToTwoHundredLabel() + ' 加速',
        numeric: function (c) { return c.accelZeroToTwoHundred; },
        better: 'min',
        getValue: function (c) { return u.formatAccel(c.accelZeroToTwoHundred); }
      },
      {
        label: '0–400m 零四加速',
        numeric: function (c) { return typeof c.quarterMileSec === 'number' ? c.quarterMileSec : null; },
        better: 'min',
        getValue: function (c) {
          if (typeof c.quarterMileSec !== 'number') return '—';
          var trap = typeof c.quarterMileSpeedKmh === 'number' ? ' · 尾速 ' + u.formatSpeed(c.quarterMileSpeedKmh) : '';
          return Number(c.quarterMileSec).toFixed(2).replace(/0$/, '') + ' 秒' + trap;
        }
      },
      {
        label: '最高極速',
        numeric: function (c) { return c.topSpeed; },
        better: 'max',
        getValue: function (c) { return u.formatSpeed(c.topSpeed); }
      },
      {
        label: '100–0 煞停距離',
        numeric: function (c) { return typeof c.brakingHundredToZeroM === 'number' ? c.brakingHundredToZeroM : null; },
        better: 'min',
        getValue: function (c) {
          return typeof c.brakingHundredToZeroM === 'number'
            ? c.brakingHundredToZeroM.toFixed(1) + ' m'
            : '—';
        }
      },
      {
        label: '整備車重',
        numeric: function (c) { return c.curbWeight; },
        better: 'min',
        getValue: function (c) { return u.formatWeight(c.curbWeight); }
      },
      {
        label: '馬力重量比',
        numeric: function (c) { return c.powerToWeight; },
        better: 'max',
        getValue: function (c) { return u.formatPowerToWeight(c.powerToWeight); }
      },
      {
        label: '參考售價 (USD)',
        numeric: function (c) { return typeof c.priceUsdK === 'number' ? c.priceUsdK : null; },
        better: 'min',
        getValue: function (c) { return formatPriceUsd(c.priceUsdK); }
      },
      {
        label: '紅線 / 輸出區間',
        getValue: function (c) {
          return c.redlineLabel ? c.redlineLabel + ' · ' + (c.powerBandNote || '') : '—';
        }
      },
      {
        label: '紐柏林北環單圈',
        numeric: function (c) {
          return c.nurburgring && typeof c.nurburgring.lapSeconds === 'number' ? c.nurburgring.lapSeconds : null;
        },
        better: 'min',
        getValue: function (c) {
          if (!c.nurburgring) return '—';
          return c.nurburgring.lapSeconds !== null
            ? c.nurburgring.lapDisplay + ' (' + c.nurburgring.statusLabel + ')'
            : c.nurburgring.lapDisplay;
        }
      },
      { label: '經典傳承', getValue: function (c) { return c.eraHighlight || '—'; } },
      { label: '實測里程碑', getValue: function (c) { return c.trackNote; } }
    ];

    bodyEl.innerHTML = '';
    rows.forEach(function (row) {
      var tr = document.createElement('tr');
      var th = document.createElement('th');
      th.scope = 'row';
      th.textContent = row.label;
      tr.appendChild(th);

      var bestVal = null;
      var numericCount = 0;
      if (row.numeric) {
        var vals = selectedCars.map(row.numeric).filter(function (v) {
          return typeof v === 'number' && !isNaN(v);
        });
        numericCount = vals.length;
        if (vals.length > 0) {
          bestVal = row.better === 'min' ? Math.min.apply(null, vals) : Math.max.apply(null, vals);
        }
      }

      selectedCars.forEach(function (car) {
        var td = document.createElement('td');
        if (row.numeric) {
          td.className = 'tabular-nums';
        }
        var text = escapeHtml(row.getValue(car));
        var val = row.numeric ? row.numeric(car) : null;
        if (row.numeric && val !== null && val === bestVal && numericCount > 1) {
          td.innerHTML = '<strong>' + text + '</strong><span class="leader-mark">領先</span>';
        } else {
          td.textContent = row.getValue(car);
        }
        tr.appendChild(td);
      });

      bodyEl.appendChild(tr);
    });
  }

  /* ========================================================================
     全球排行榜與 CSV 匯出
     ======================================================================== */

  function getNurburgringSeconds(car) {
    return car && car.nurburgring && typeof car.nurburgring.lapSeconds === 'number'
      ? car.nurburgring.lapSeconds
      : null;
  }

  function getFastestNurburgringCar() {
    var timed = cars
      .filter(function (c) {
        return getNurburgringSeconds(c) !== null;
      })
      .sort(function (a, b) {
        return getNurburgringSeconds(a) - getNurburgringSeconds(b);
      });
    return timed[0] || null;
  }

  function syncScatterPresetUI() {
    var current = state.scatterXAxis + ',' + state.scatterYAxis;
    document.querySelectorAll('#scatter-presets [data-scatter-preset]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-scatter-preset') === current);
    });
  }

  function renderScatterSection() {
    var container = document.getElementById('scatter-chart-container');
    var legend = document.getElementById('scatter-legend');
    var readout = document.getElementById('scatter-readout');
    if (!container || !legend || !window.CarCharts || typeof window.CarCharts.renderScatterPlot !== 'function') {
      return;
    }

    syncScatterPresetUI();
    var customCar = state.scatterIncludeCustom ? buildCustomCarObject(state.customSim, CUSTOM_CAR_ID) : null;
    window.CarCharts.renderScatterPlot(container, legend, readout, cars, {
      customCar: customCar,
      xAxis: state.scatterXAxis,
      yAxis: state.scatterYAxis,
      powertrainFilter: state.scatterPtFilter,
      brandCategoryFilter: state.scatterBrandFilter,
      noteEl: document.getElementById('scatter-note'),
      onToggleBrandCategory: function (nextCat) {
        state.scatterBrandFilter = nextCat || 'all';
        renderScatterSection();
      },
      onSelectCar: function (car, isCustom, visibleIds) {
        if (isCustom) {
          var simTarget = document.getElementById('custom-simulator');
          if (simTarget) simTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (car && car.id) {
          openCarModal(car.id, document.getElementById('scatter-chart-container'), null, visibleIds, '散佈圖探索');
        }
      }
    });
  }

  function isLeaderboardFiltered() {
    return (
      state.lbRegion !== 'all' ||
      state.lbPowertrain !== 'all' ||
      state.lbEra !== 'all' ||
      state.lbBrandCategory !== 'all' ||
      state.lbBrandName !== 'all'
    );
  }

  function getFilteredSortedLeaderboardCars() {
    var filtered = cars.filter(function (car) {
      if (state.lbRegion !== 'all' && car.region !== state.lbRegion) return false;
      if (state.lbPowertrain !== 'all' && car.powertrainType !== state.lbPowertrain) return false;
      if (state.lbEra === 'modern' && (car.year || 2024) < 2018) return false;
      if (state.lbEra === 'classic' && (car.year || 2024) > 2017) return false;
      if (state.lbBrandCategory !== 'all' && car.brandCategory !== state.lbBrandCategory) return false;
      if (state.lbBrandName !== 'all' && car.brand !== state.lbBrandName) return false;
      return true;
    });

    return filtered.sort(function (a, b) {
      var key = state.tableSortKey;
      if (key === 'nurburgringSeconds') {
        var aRing = getNurburgringSeconds(a);
        var bRing = getNurburgringSeconds(b);
        if (aRing === null && bRing === null) {
          return b.horsepower - a.horsepower;
        }
        if (aRing === null) return 1;
        if (bRing === null) return -1;
        var ringDiff = aRing - bRing;
        return state.tableSortDir === 'asc' ? ringDiff : -ringDiff;
      }
      var av = typeof a[key] === 'number' ? a[key] : null;
      var bv = typeof b[key] === 'number' ? b[key] : null;
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      var diff = av - bv;
      return state.tableSortDir === 'asc' ? diff : -diff;
    });
  }

  function resetLeaderboardFilters() {
    state.lbRegion = 'all';
    state.lbPowertrain = 'all';
    state.lbEra = 'all';
    state.lbBrandCategory = 'all';
    state.lbBrandName = 'all';
    var lbBrandSelect = document.getElementById('lb-brand-select');
    if (lbBrandSelect) lbBrandSelect.value = 'all';
    syncSegmentedButtons('#lb-region-filters', 'data-lb-region', 'all');
    syncSegmentedButtons('#lb-powertrain-filters', 'data-lb-powertrain', 'all');
    syncSegmentedButtons('#lb-era-filters', 'data-lb-era', 'all');
    syncSegmentedButtons('#lb-brand-category-filters', 'data-lb-brand-cat', 'all');
    renderLeaderboard();
  }

  function renderLeaderboard() {
    var tbody = document.getElementById('leaderboard-body');
    if (!tbody) return;

    var u = U();
    var headerLabelMap = {
      horsepower: '最大馬力 (' + u.getPowerUnitLabel() + ')',
      torque: '峰值扭力 (' + u.getTorqueUnitLabel() + ')',
      accelZeroToHundred: (u.getUnits().speed === 'mph' ? '0–62' : '0–100') + ' (秒)',
      quarterMileSec: '0–400m (秒)',
      topSpeed: '極速 (' + u.getSpeedUnitLabel() + ')',
      powerToWeight: '推重比 (' + u.getPowerToWeightUnitLabel() + ')',
      priceUsdK: '參考售價 (萬USD)',
      nurburgringSeconds: '紐柏林單圈 (分:秒)'
    };

    var sorted = getFilteredSortedLeaderboardCars();
    var statusEl = document.getElementById('lb-status');
    var resetBtn = document.getElementById('lb-reset-filters');
    var filteredFlag = isLeaderboardFiltered();
    if (statusEl) {
      statusEl.textContent = filteredFlag
        ? '已篩選顯示 ' + sorted.length + ' / ' + cars.length + ' 輛代表車款'
        : '目前顯示 ' + sorted.length + ' / ' + cars.length + ' 輛代表車款';
    }
    if (resetBtn) {
      resetBtn.hidden = !filteredFlag;
    }

    var fastestRingCar = getFastestNurburgringCar();
    var fastestRingSec = fastestRingCar ? getNurburgringSeconds(fastestRingCar) : null;

    document.querySelectorAll('.sort-th').forEach(function (btn) {
      var key = btn.getAttribute('data-sort-key');
      btn.classList.toggle('is-sorted', key === state.tableSortKey);
      var baseText = headerLabelMap[key] || btn.textContent.replace(/ [↑↓]$/, '');
      if (key === state.tableSortKey) {
        btn.textContent = baseText + (state.tableSortDir === 'asc' ? ' ↑' : ' ↓');
      } else {
        btn.textContent = baseText;
      }
    });

    tbody.innerHTML = '';
    if (sorted.length === 0) {
      var emptyTr = document.createElement('tr');
      emptyTr.innerHTML =
        '<td colspan="12" class="lb-empty-cell">' +
        '<span>目前篩選條件沒有符合的車款。</span>' +
        '<button type="button" id="lb-empty-reset" class="lb-reset-btn">重設排行榜篩選</button>' +
        '</td>';
      tbody.appendChild(emptyTr);
      var emptyResetBtn = document.getElementById('lb-empty-reset');
      if (emptyResetBtn) {
        emptyResetBtn.addEventListener('click', resetLeaderboardFilters);
      }
      return;
    }

    sorted.forEach(function (car, index) {
      var ring = car.nurburgring || {};
      var ringSec = getNurburgringSeconds(car);
      var ringCellHtml = '';
      if (ringSec !== null) {
        var gap = fastestRingSec !== null ? ringSec - fastestRingSec : 0;
        var gapLabel = gap <= 0.001 ? '榜首標竿' : '+' + gap.toFixed(2) + ' 秒';
        ringCellHtml =
          '<div class="ring-cell">' +
          '<strong class="ring-time">' +
          escapeHtml(ring.lapDisplay) +
          '</strong>' +
          '<span class="ring-sub">' +
          escapeHtml(ring.statusLabel) +
          ' · ' +
          gapLabel +
          '</span>' +
          '</div>';
      } else {
        ringCellHtml =
          '<div class="ring-cell is-unrecorded">' +
          '<span class="ring-time-muted">' +
          escapeHtml(ring.lapDisplay || '尚無官方紀錄') +
          '</span>' +
          '<span class="ring-sub">' +
          escapeHtml(ring.referenceDisplay || '未參與官方測時') +
          '</span>' +
          '</div>';
      }

      var qmText = typeof car.quarterMileSec === 'number'
        ? car.quarterMileSec.toFixed(2).replace(/0$/, '')
        : '—';
      var priceText = typeof car.priceUsdK === 'number'
        ? '$' + (car.priceUsdK / 10).toFixed(car.priceUsdK >= 1000 ? 0 : 1)
        : '—';

      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td class="tabular-nums sticky-col sticky-rank">' +
        String(index + 1).padStart(2, '0') +
        '</td>' +
        '<td class="sticky-col sticky-car"><button type="button" class="row-car-btn" data-car-id="' +
        car.id +
        '">' +
        escapeHtml(car.brand + ' ' + car.model) +
        '</button>' +
        (car.brandCategory && car.brandCategoryLabel
          ? '<span class="lb-brand-tag brand-cat-' +
            escapeHtml(car.brandCategory) +
            '">' +
            escapeHtml(car.brandCategoryLabel) +
            '</span>'
          : '') +
        '<button type="button" class="lb-brand-hub-btn" data-brand="' +
        escapeHtml(car.brand) +
        '" aria-label="開啟 ' +
        escapeHtml(car.brand) +
        ' 品牌專頁">品牌</button>' +
        '</td>' +
        '<td>' +
        escapeHtml(car.country) +
        ' · ' +
        escapeHtml(car.city) +
        '</td>' +
        '<td>' +
        escapeHtml(car.powertrainLabel) +
        '</td>' +
        '<td class="num-col tabular-nums">' +
        u.convertPower(car.horsepower).toLocaleString('zh-TW') +
        '</td>' +
        '<td class="num-col tabular-nums">' +
        u.convertTorque(car.torque).toLocaleString('zh-TW') +
        '</td>' +
        '<td class="num-col tabular-nums">' +
        car.accelZeroToHundred.toFixed(2).replace(/0$/, '') +
        '</td>' +
        '<td class="num-col tabular-nums">' +
        qmText +
        '</td>' +
        '<td class="num-col tabular-nums">' +
        u.convertSpeed(car.topSpeed).toLocaleString('zh-TW') +
        '</td>' +
        '<td class="num-col tabular-nums">' +
        u.convertPowerToWeight(car.powerToWeight).toLocaleString('zh-TW') +
        '</td>' +
        '<td class="num-col tabular-nums">' +
        priceText +
        '</td>' +
        '<td class="num-col tabular-nums">' +
        ringCellHtml +
        '</td>';

      var btn = tr.querySelector('.row-car-btn');
      if (btn) {
        var lbIds = sorted.map(function (c) { return c.id; });
        btn.addEventListener('click', function () {
          openCarModal(car.id, btn, null, lbIds, '排行榜');
        });
      }

      var lbBrandBtn = tr.querySelector('.lb-brand-hub-btn');
      if (lbBrandBtn) {
        lbBrandBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          openBrandModal(car.brand, lbBrandBtn);
        });
      }

      tbody.appendChild(tr);
    });
  }

  function exportLeaderboardCsv() {
    var u = U();
    var headers = [
      '國家',
      '城市',
      '品牌',
      '品牌分類',
      '車款',
      '動力架構',
      '引擎配置',
      '最大馬力(' + u.getPowerUnitLabel() + ')',
      '峰值扭力(' + u.getTorqueUnitLabel() + ')',
      u.getZeroToHundredLabel() + '(秒)',
      u.getZeroToTwoHundredLabel() + '(秒)',
      '0–400m(秒)',
      '0–400m尾速(' + u.getSpeedUnitLabel() + ')',
      '最高極速(' + u.getSpeedUnitLabel() + ')',
      '100–0煞停(m)',
      '整備重量(' + u.getWeightUnitLabel() + ')',
      '推重比(' + u.getPowerToWeightUnitLabel() + ')',
      '參考售價(萬USD)',
      '紅線轉速',
      '紐柏林北環單圈',
      '紐柏林秒數(s)',
      '紐柏林計時狀態',
      '經典傳承摘要',
      '賽道紀錄備註'
    ];

    var exportRows = getFilteredSortedLeaderboardCars();
    if (exportRows.length === 0) {
      showToast('目前篩選條件無符合資料可供匯出');
      return;
    }

    var lines = [headers.join(',')];
    exportRows.forEach(function (c) {
      var ring = c.nurburgring || {};
      var cols = [
        c.country,
        c.city,
        c.brand,
        c.brandCategoryLabel || '',
        c.model,
        c.powertrainLabel,
        c.engine,
        u.convertPower(c.horsepower),
        u.convertTorque(c.torque),
        c.accelZeroToHundred,
        c.accelZeroToTwoHundred,
        typeof c.quarterMileSec === 'number' ? c.quarterMileSec : '',
        typeof c.quarterMileSpeedKmh === 'number' ? u.convertSpeed(c.quarterMileSpeedKmh) : '',
        u.convertSpeed(c.topSpeed),
        typeof c.brakingHundredToZeroM === 'number' ? c.brakingHundredToZeroM : '',
        u.convertWeight(c.curbWeight),
        u.convertPowerToWeight(c.powerToWeight),
        typeof c.priceUsdK === 'number' ? (c.priceUsdK / 10).toFixed(1) : '',
        c.redlineLabel || '',
        ring.lapDisplay || '尚無官方紀錄',
        typeof ring.lapSeconds === 'number' ? ring.lapSeconds : '',
        ring.statusLabel || '',
        c.eraHighlight || '',
        c.trackNote
      ].map(function (cell) {
        return '"' + String(cell).replace(/"/g, '""') + '"';
      });
      lines.push(cols.join(','));
    });

    var filteredFlag = isLeaderboardFiltered();
    var blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filteredFlag ? '全球汽車性能篩選表.csv' : '全球汽車性能比較表.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('已匯出 ' + exportRows.length + ' 輛車款 CSV 數據表');
  }

  /* ========================================================================
     技術規格彈窗
     ======================================================================== */

  function buildNurburgringModalHtml(car) {
    var ring = car.nurburgring;
    if (!ring) return '';

    var timedCars = cars
      .filter(function (c) {
        return getNurburgringSeconds(c) !== null;
      })
      .sort(function (a, b) {
        return getNurburgringSeconds(a) - getNurburgringSeconds(b);
      });

    var fastestCar = timedCars[0] || null;
    var fastestSec = fastestCar ? getNurburgringSeconds(fastestCar) : null;
    var currentSec = getNurburgringSeconds(car);
    var currentRank = -1;
    timedCars.forEach(function (c, idx) {
      if (c.id === car.id) currentRank = idx + 1;
    });

    var gapSummary = '';
    if (currentSec !== null && fastestSec !== null) {
      var gap = currentSec - fastestSec;
      gapSummary =
        gap <= 0.001
          ? '目前資料庫紐柏林北環最速標竿（第 1 名 / 共 ' + timedCars.length + ' 輛已測時車款）'
          : '位居已測時車款第 ' +
            currentRank +
            ' 名 · 距榜首 ' +
            escapeHtml(fastestCar.brand + ' ' + fastestCar.model) +
            ' 相差 +' +
            gap.toFixed(3) +
            ' 秒';
    } else {
      gapSummary =
        '尚未登錄官方北環單圈 · 參考指標：' + escapeHtml(ring.referenceDisplay || '未測時');
    }

    var maxTimedSec =
      timedCars.length > 0 ? getNurburgringSeconds(timedCars[timedCars.length - 1]) : 500;

    var rowsHtml = timedCars
      .map(function (peer, idx) {
        var peerSec = getNurburgringSeconds(peer);
        var isCurrent = peer.id === car.id;
        var gapSec = fastestSec !== null ? peerSec - fastestSec : 0;
        var gapText = gapSec <= 0.001 ? '最速基準' : '+' + gapSec.toFixed(2) + 's';
        // 使用與最速紀錄的相對速率比例，最速車顯示 100%，其餘依秒差等比收斂
        var span = Math.max(1, maxTimedSec - fastestSec + 18);
        var pacePct = Math.max(24, Math.round(100 - ((peerSec - fastestSec) / span) * 62));

        return (
          '<div class="ring-bench-row' +
          (isCurrent ? ' is-current' : '') +
          '">' +
          '<span class="ring-bench-rank tabular-nums">' +
          String(idx + 1).padStart(2, '0') +
          '</span>' +
          '<div class="ring-bench-info">' +
          '<span class="ring-bench-name">' +
          escapeHtml(peer.country + ' · ' + peer.brand + ' ' + peer.model) +
          (isCurrent ? ' <strong class="ring-current-tag">本車</strong>' : '') +
          '</span>' +
          '<div class="ring-bench-track"><div class="ring-bench-fill" style="width:' +
          pacePct +
          '%"></div></div>' +
          '</div>' +
          '<div class="ring-bench-time-col tabular-nums">' +
          '<strong class="ring-bench-lap">' +
          escapeHtml(peer.nurburgring.lapDisplay) +
          '</strong>' +
          '<span class="ring-bench-gap">' +
          gapText +
          '</span>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    if (currentSec === null) {
      rowsHtml +=
        '<div class="ring-bench-row is-current is-unrecorded">' +
        '<span class="ring-bench-rank tabular-nums">—</span>' +
        '<div class="ring-bench-info">' +
        '<span class="ring-bench-name">' +
        escapeHtml(car.country + ' · ' + car.brand + ' ' + car.model) +
        ' <strong class="ring-current-tag">本車</strong></span>' +
        '<span class="ring-bench-ref">' +
        escapeHtml(ring.referenceDisplay || '尚無北環計時紀錄') +
        '</span>' +
        '</div>' +
        '<div class="ring-bench-time-col tabular-nums">' +
        '<strong class="ring-bench-lap">' +
        escapeHtml(ring.lapDisplay) +
        '</strong>' +
        '<span class="ring-bench-gap">' +
        escapeHtml(ring.statusLabel) +
        '</span>' +
        '</div>' +
        '</div>';
    }

    return (
      '<section class="modal-ring-section" aria-label="紐柏林北環官方單圈成績對比">' +
      '<div class="ring-section-head">' +
      '<div>' +
      '<h3 class="ring-section-title">紐柏林北環（Nürburgring Nordschleife）成績對比</h3>' +
      '<p class="ring-section-sub tabular-nums">' +
      gapSummary +
      '</p>' +
      '</div>' +
      '<div class="ring-hero-stat">' +
      '<span class="spec-label">' +
      escapeHtml(ring.statusLabel) +
      ' · ' +
      escapeHtml(ring.trackConfig) +
      '</span>' +
      '<strong class="ring-hero-lap tabular-nums' +
      (currentSec === null ? ' is-muted' : '') +
      '">' +
      escapeHtml(ring.lapDisplay) +
      '</strong>' +
      '</div>' +
      '</div>' +
      '<p class="ring-driver-note">' +
      (ring.driver && ring.driver !== '—' ? '測試車手：' + escapeHtml(ring.driver) + ' · ' : '') +
      escapeHtml(ring.note) +
      '</p>' +
      '<div class="ring-bench-list">' +
      rowsHtml +
      '</div>' +
      '</section>'
    );
  }

  function stopActiveWindTunnel() {
    if (state.activeWindTunnelCtrl && typeof state.activeWindTunnelCtrl.stop === 'function') {
      state.activeWindTunnelCtrl.stop();
    }
    state.activeWindTunnelCtrl = null;
  }

  function getActiveModalNavList() {
    if (Array.isArray(state.modalNavIds) && state.modalNavIds.length > 0) {
      return state.modalNavIds.filter(function (id) {
        return cars.some(function (c) { return c.id === id; });
      });
    }
    return cars.map(function (c) { return c.id; });
  }

  function stepModalCar(delta) {
    if (!state.activeModalCarId) return;
    var navList = getActiveModalNavList();
    if (!navList.length) return;
    var currentIdx = navList.indexOf(state.activeModalCarId);
    var nextIdx = currentIdx === -1 ? 0 : (currentIdx + delta + navList.length) % navList.length;
    openCarModal(navList[nextIdx], state.lastFocusedEl, state.activeModalTab, navList, state.modalNavLabel);
  }

  function openCarModal(carId, triggerEl, preserveTab, navIds, navLabel) {
    var car = getCarById(carId);
    var modal = document.getElementById('car-modal');
    var body = document.getElementById('modal-body-content');
    var closeBtn = document.getElementById('modal-close-btn');
    if (!car || !modal || !body) return;

    stopActiveWindTunnel();
    if (!preserveTab) {
      state.lastFocusedEl = triggerEl || document.activeElement;
      if (Array.isArray(navIds) && navIds.length > 0) {
        state.modalNavIds = navIds.slice();
        state.modalNavLabel = navLabel || '篩選清單';
      } else {
        state.modalNavIds = cars.map(function (c) { return c.id; });
        state.modalNavLabel = '全部圖鑑';
      }
    } else if (Array.isArray(navIds) && navIds.length > 0) {
      state.modalNavIds = navIds.slice();
      state.modalNavLabel = navLabel || state.modalNavLabel || '篩選清單';
    }
    state.activeModalCarId = car.id;
    recordRecentCar(car.id);

    var navList = getActiveModalNavList();
    var carIndex = navList.indexOf(car.id);
    var contextLabel = state.modalNavLabel || '全部圖鑑';
    var posText =
      carIndex !== -1
        ? String(carIndex + 1).padStart(2, '0') +
          ' / ' +
          String(navList.length).padStart(2, '0') +
          ' · ' +
          escapeHtml(contextLabel) +
          ' · ' +
          escapeHtml(car.country)
        : escapeHtml(car.country);

    var u = U();
    var isInDuel = state.compareIds.indexOf(car.id) !== -1;
    var favorited = isFavorite(car.id);
    var hasRing = Boolean(car.nurburgring);
    var hasAero = Boolean(car.aero);
    var hasLineage = Array.isArray(car.lineage) && car.lineage.length > 0;

    var tabs = [{ id: 'specs', label: '規格總覽' }];
    if (hasRing) tabs.push({ id: 'ring', label: '紐柏林單圈' });
    if (hasAero) tabs.push({ id: 'aero', label: '風洞模擬' });
    if (hasLineage) tabs.push({ id: 'lineage', label: '歷代演進' });

    var targetTabId =
      preserveTab &&
      tabs.some(function (t) {
        return t.id === preserveTab;
      })
        ? preserveTab
        : 'specs';
    state.activeModalTab = targetTabId;

    var tabsHtml = tabs
      .map(function (t) {
        var isActiveTab = t.id === targetTabId;
        return (
          '<button type="button" class="modal-tab-btn' +
          (isActiveTab ? ' is-active' : '') +
          '" role="tab" id="modal-tab-' +
          t.id +
          '" aria-selected="' +
          (isActiveTab ? 'true' : 'false') +
          '" aria-controls="modal-panel-' +
          t.id +
          '" tabindex="' +
          (isActiveTab ? '0' : '-1') +
          '" data-modal-tab="' +
          t.id +
          '">' +
          t.label +
          '</button>'
        );
      })
      .join('');

    var navBarHtml =
      carIndex !== -1 && cars.length > 1
        ? '<div class="modal-nav-bar" aria-label="連續切換車款">' +
          '<button type="button" id="modal-prev-car" class="modal-nav-btn">← 上一輛</button>' +
          '<span id="modal-nav-pos" class="modal-nav-pos tabular-nums">' +
          posText +
          '</span>' +
          '<button type="button" id="modal-next-car" class="modal-nav-btn">下一輛 →</button>' +
          '</div>'
        : '';

    body.innerHTML =
      navBarHtml +
      '<img id="modal-car-img" class="modal-hero-img" src="' +
      escapeHtml(car.image) +
      '" alt="' +
      escapeHtml(car.country + ' ' + car.brand + ' ' + car.model) +
      '" referrerpolicy="no-referrer" />' +
      '<div class="modal-meta">' +
      escapeHtml(
        car.country +
          ' · ' +
          car.city +
          ' · ' +
          car.year +
          ' 年式 · ' +
          (car.brandCategoryLabel ? car.brandCategoryLabel + ' · ' : '') +
          car.powertrainLabel
      ) +
      '</div>' +
      '<div class="modal-title-row">' +
      '<h2 id="modal-title" class="modal-title">' +
      escapeHtml(car.brand + ' ' + car.model) +
      '</h2>' +
      '<button type="button" id="modal-brand-hub-btn" class="modal-brand-hub-btn" aria-label="開啟 ' +
      escapeHtml(car.brand) +
      ' 品牌專頁">瀏覽 ' +
      escapeHtml(car.brand) +
      ' 品牌專頁 ›</button>' +
      '</div>' +
      '<div class="modal-tabs" role="tablist" aria-label="技術規格分頁">' +
      tabsHtml +
      '</div>' +
      '<div id="modal-panel-specs" class="modal-tab-panel" role="tabpanel" aria-labelledby="modal-tab-specs">' +
      '<p class="modal-story">' +
      escapeHtml(car.summary) +
      '</p>' +
      '<div class="modal-spec-grid">' +
      '<div class="modal-spec-item"><span class="spec-label">動力系統</span><strong class="spec-value">' +
      escapeHtml(car.engine) +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">變速與傳動</span><strong class="spec-value">' +
      escapeHtml(car.transmission) +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">驅動架構</span><strong class="spec-value">' +
      escapeHtml(car.drivetrain) +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">最大馬力 / 扭力</span><strong class="spec-value tabular-nums">' +
      u.formatPower(car.horsepower) +
      ' / ' +
      u.formatTorque(car.torque) +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">' +
      u.getZeroToHundredLabel() +
      ' / ' +
      u.getZeroToTwoHundredLabel() +
      '</span><strong class="spec-value tabular-nums">' +
      u.formatAccel(car.accelZeroToHundred) +
      ' / ' +
      u.formatAccel(car.accelZeroToTwoHundred) +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">極速 / 空力下壓力</span><strong class="spec-value tabular-nums">' +
      u.formatSpeed(car.topSpeed) +
      ' / ' +
      u.formatWeight(car.downforceKg) +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">整備車重</span><strong class="spec-value tabular-nums">' +
      u.formatWeight(car.curbWeight) +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">馬力重量比</span><strong class="spec-value tabular-nums">' +
      u.formatPowerToWeight(car.powerToWeight) +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">0–400m 零四 / 尾速</span><strong class="spec-value tabular-nums">' +
      (typeof car.quarterMileSec === 'number'
        ? car.quarterMileSec.toFixed(2).replace(/0$/, '') + ' 秒'
        : '—') +
      (typeof car.quarterMileSpeedKmh === 'number'
        ? ' / ' + u.formatSpeed(car.quarterMileSpeedKmh)
        : '') +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">100–0 煞停距離</span><strong class="spec-value tabular-nums">' +
      (typeof car.brakingHundredToZeroM === 'number'
        ? car.brakingHundredToZeroM.toFixed(1) + ' m'
        : '—') +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">參考售價 (USD)</span><strong class="spec-value tabular-nums">' +
      formatPriceUsd(car.priceUsdK) +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">紅線 / 輸出區間</span><strong class="spec-value">' +
      escapeHtml(car.redlineLabel || '—') +
      (car.powerBandNote ? ' · ' + escapeHtml(car.powerBandNote) : '') +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">經典傳承</span><strong class="spec-value">' +
      escapeHtml(car.eraHighlight || '—') +
      '</strong></div>' +
      '<div class="modal-spec-item"><span class="spec-label">實測里程碑</span><strong class="spec-value">' +
      escapeHtml(car.trackNote) +
      '</strong></div>' +
      '</div>' +
      '</div>' +
      (hasRing
        ? '<div id="modal-panel-ring" class="modal-tab-panel" role="tabpanel" aria-labelledby="modal-tab-ring" hidden>' +
          buildNurburgringModalHtml(car) +
          '</div>'
        : '') +
      (hasAero
        ? '<div id="modal-panel-aero" class="modal-tab-panel" role="tabpanel" aria-labelledby="modal-tab-aero" hidden>' +
          '<section class="modal-wt-section" aria-label="空氣力學風洞模擬">' +
          '<div class="wt-section-head">' +
          '<h3 class="wt-section-title">互動式空氣力學風洞與風阻係數（Cd）模擬</h3>' +
          '<span class="wt-section-hint">調整風速與空力模式觀察氣流尾跡與下壓力變化</span>' +
          '</div>' +
          '<div id="modal-wt-container"></div>' +
          '</section>' +
          '</div>'
        : '') +
      (hasLineage
        ? '<div id="modal-panel-lineage" class="modal-tab-panel" role="tabpanel" aria-labelledby="modal-tab-lineage" hidden>' +
          '<section class="modal-lineage-section" aria-label="車系演進與馬力進化曲線">' +
          '<div class="lineage-section-head">' +
          '<h3 class="lineage-section-title">車系演進時間軸與歷代馬力曲線</h3>' +
          '<span class="lineage-section-hint">點擊或懸停節點檢視各世代輸出躍遷</span>' +
          '</div>' +
          '<div id="modal-lineage-container"></div>' +
          '</section>' +
          '</div>'
        : '') +
      '<div class="modal-actions">' +
      '<button type="button" id="modal-duel-toggle" class="btn btn-primary">' +
      (isInDuel ? '已在對決中（前往檢視）' : '加入對決儀表板') +
      '</button>' +
      '<button type="button" id="modal-fav-toggle" class="btn btn-fav' +
      (favorited ? ' is-favorited' : '') +
      '" aria-pressed="' +
      (favorited ? 'true' : 'false') +
      '">' +
      bookmarkSvg(favorited) +
      '<span>' +
      (favorited ? '已收藏（點擊移除）' : '加入收藏夾') +
      '</span></button>' +
      '<button type="button" id="modal-spotlight-btn" class="btn btn-secondary">設為首頁焦點車款</button>' +
      '<button type="button" id="modal-export-png-btn" class="btn btn-secondary">匯出規格圖卡 PNG</button>' +
      '</div>' +
      '<div class="modal-kbd-hints" aria-label="規格彈窗快捷鍵提示">' +
      '<span><kbd>←</kbd><kbd>→</kbd> 切換車款</span>' +
      '<span><kbd>F</kbd> 收藏 / 取消收藏</span>' +
      '<span><kbd>C</kbd> 加入 / 移除對決席位 (最多 ' + MAX_COMPARE + ' 輛)</span>' +
      '<span><kbd>Esc</kbd> 關閉</span>' +
      '</div>';

    bindImageFallback(document.getElementById('modal-car-img'), car);

    var lineageRendered = false;

    function activateModalTab(tabId) {
      state.activeModalTab = tabId;

      var tabButtons = body.querySelectorAll('.modal-tab-btn');
      tabButtons.forEach(function (btn) {
        var active = btn.getAttribute('data-modal-tab') === tabId;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.setAttribute('tabindex', active ? '0' : '-1');
      });

      tabs.forEach(function (t) {
        var panel = document.getElementById('modal-panel-' + t.id);
        if (panel) panel.hidden = t.id !== tabId;
      });

      if (tabId === 'aero' && hasAero) {
        var wtContainer = document.getElementById('modal-wt-container');
        if (wtContainer && window.CarCharts && typeof window.CarCharts.renderWindTunnel === 'function') {
          stopActiveWindTunnel();
          state.activeWindTunnelCtrl = window.CarCharts.renderWindTunnel(wtContainer, car);
        }
      } else {
        stopActiveWindTunnel();
      }

      if (tabId === 'lineage' && hasLineage && !lineageRendered) {
        var lineageContainer = document.getElementById('modal-lineage-container');
        if (lineageContainer && window.CarCharts && typeof window.CarCharts.renderLineage === 'function') {
          window.CarCharts.renderLineage(lineageContainer, car);
          lineageRendered = true;
        }
      }
    }

    var tabButtons = Array.prototype.slice.call(body.querySelectorAll('.modal-tab-btn'));
    tabButtons.forEach(function (btn, idx) {
      btn.addEventListener('click', function () {
        activateModalTab(btn.getAttribute('data-modal-tab'));
      });
      btn.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          var dir = e.key === 'ArrowRight' ? 1 : -1;
          var nextIdx = (idx + dir + tabButtons.length) % tabButtons.length;
          var nextBtn = tabButtons[nextIdx];
          nextBtn.focus();
          activateModalTab(nextBtn.getAttribute('data-modal-tab'));
        }
      });
    });

    var duelBtn = document.getElementById('modal-duel-toggle');
    if (duelBtn) {
      duelBtn.addEventListener('click', function () {
        if (state.compareIds.indexOf(car.id) === -1) {
          toggleCompareCar(car.id);
        }
        closeCarModal();
        scrollToSection('compare');
      });
    }

    var modalFavBtn = document.getElementById('modal-fav-toggle');
    if (modalFavBtn) {
      modalFavBtn.addEventListener('click', function () {
        syncModalFavoriteAction(car.id);
      });
    }

    var spotlightBtn = document.getElementById('modal-spotlight-btn');
    if (spotlightBtn) {
      spotlightBtn.addEventListener('click', function () {
        state.featuredId = car.id;
        renderHeroCountryTabs();
        renderHeroShowcase();
        closeCarModal();
        scrollToSection('overview');
      });
    }

    var modalBrandHubBtn = document.getElementById('modal-brand-hub-btn');
    if (modalBrandHubBtn) {
      modalBrandHubBtn.addEventListener('click', function () {
        var targetBrand = car.brand;
        closeCarModal();
        openBrandModal(targetBrand, modalBrandHubBtn);
      });
    }

    var modalExportPngBtn = document.getElementById('modal-export-png-btn');
    if (modalExportPngBtn) {
      modalExportPngBtn.addEventListener('click', function () {
        if (!window.CarExport || typeof window.CarExport.exportCarSpecCard !== 'function') {
          showToast('圖卡匯出模組尚未就緒，請稍後再試');
          return;
        }
        var originalLabel = modalExportPngBtn.textContent;
        modalExportPngBtn.disabled = true;
        modalExportPngBtn.textContent = '產生圖卡中…';
        window.CarExport.exportCarSpecCard(car).then(
          function () {
            showToast('已匯出「' + car.brand + ' ' + car.model + '」規格圖卡 PNG');
          },
          function () {
            showToast('規格圖卡匯出失敗，請重試');
          }
        ).then(function () {
          modalExportPngBtn.disabled = false;
          modalExportPngBtn.textContent = originalLabel;
        });
      });
    }

    var prevCarBtn = document.getElementById('modal-prev-car');
    if (prevCarBtn) {
      prevCarBtn.addEventListener('click', function () {
        stepModalCar(-1);
      });
    }
    var nextCarBtn = document.getElementById('modal-next-car');
    if (nextCarBtn) {
      nextCarBtn.addEventListener('click', function () {
        stepModalCar(1);
      });
    }

    if (targetTabId !== 'specs') {
      activateModalTab(targetTabId);
    }

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (!preserveTab && closeBtn) closeBtn.focus();
  }

  function syncModalFavoriteAction(carId) {
    var car = getCarById(carId);
    toggleFavoriteCar(carId);
    var nowFav = isFavorite(carId);
    var modalFavBtn = document.getElementById('modal-fav-toggle');
    if (modalFavBtn) {
      modalFavBtn.classList.toggle('is-favorited', nowFav);
      modalFavBtn.setAttribute('aria-pressed', nowFav ? 'true' : 'false');
      modalFavBtn.innerHTML =
        bookmarkSvg(nowFav) + '<span>' + (nowFav ? '已收藏（點擊移除）' : '加入收藏夾') + '</span>';
    }
    if (car) {
      showToast((nowFav ? '已收藏「' : '已取消收藏「') + car.brand + ' ' + car.model + '」');
    }
  }

  function syncModalDuelAction(carId) {
    var car = getCarById(carId);
    var alreadyIn = state.compareIds.indexOf(carId) !== -1;
    if (alreadyIn && state.compareIds.length <= 2) {
      showToast('對決席位至少需保留 2 輛車款，無法再移除');
      return;
    }
    toggleCompareCar(carId);
    var nowIn = state.compareIds.indexOf(carId) !== -1;
    var modalDuelBtn = document.getElementById('modal-duel-toggle');
    if (modalDuelBtn) {
      modalDuelBtn.textContent = nowIn ? '已在對決中（前往檢視）' : '加入對決儀表板';
    }
    if (car) {
      showToast(
        nowIn
          ? '已將「' + car.brand + ' ' + car.model + '」加入對決席位 (' + state.compareIds.length + '/' + MAX_COMPARE + ')'
          : '已將「' + car.brand + ' ' + car.model + '」移出對決席位'
      );
    }
  }

  function closeCarModal() {
    var modal = document.getElementById('car-modal');
    var body = document.getElementById('modal-body-content');
    if (!modal || modal.hidden) return;
    stopActiveWindTunnel();
    state.activeModalCarId = null;
    modal.hidden = true;
    if (body) body.innerHTML = '';
    document.body.style.overflow = '';
    if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
      state.lastFocusedEl.focus();
    }
  }

  function openShortcutsModal() {
    var modal = document.getElementById('shortcuts-modal');
    var closeBtn = document.getElementById('shortcuts-close-btn');
    if (!modal) return;
    closeUnitPopover();
    closeMobileDrawer();
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (closeBtn) closeBtn.focus();
  }

  function closeShortcutsModal() {
    var modal = document.getElementById('shortcuts-modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    var carModal = document.getElementById('car-modal');
    var brandModal = document.getElementById('brand-modal');
    if ((!carModal || carModal.hidden) && (!brandModal || brandModal.hidden)) {
      document.body.style.overflow = '';
    }
  }

  function openBrandModal(brandName, triggerEl) {
    var modal = document.getElementById('brand-modal');
    var body = document.getElementById('brand-modal-body');
    var closeBtn = document.getElementById('brand-modal-close-btn');
    if (!modal || !body || !brandName) return;

    var brandCars = cars
      .filter(function (c) { return c.brand === brandName; })
      .sort(function (a, b) { return (b.year || 0) - (a.year || 0); });
    if (!brandCars.length) return;

    closeUnitPopover();
    closeMobileDrawer();
    closeShortcutsModal();

    state.activeBrandModalName = brandName;
    state.brandLastFocusedEl = triggerEl || document.activeElement;

    var u = U();
    var first = brandCars[0];
    var countryMap = {};
    var cityMap = {};
    var ptCounts = { ice: 0, hybrid: 0, ev: 0 };
    brandCars.forEach(function (c) {
      countryMap[c.country] = true;
      cityMap[c.city] = true;
      if (ptCounts[c.powertrainType] !== undefined) ptCounts[c.powertrainType] += 1;
    });
    var countriesText = Object.keys(countryMap).join(' / ');
    var citiesText = Object.keys(cityMap).join(' · ');
    var years = brandCars.map(function (c) { return c.year || 2024; });
    var minYear = Math.min.apply(null, years);
    var maxYear = Math.max.apply(null, years);
    var yearSpan = minYear === maxYear ? minYear + ' 年式' : minYear + '–' + maxYear + ' 年';

    var avgHp = brandCars.reduce(function (s, c) { return s + c.horsepower; }, 0) / brandCars.length;
    var avgAccel = brandCars.reduce(function (s, c) { return s + c.accelZeroToHundred; }, 0) / brandCars.length;
    var maxSpeed = Math.max.apply(null, brandCars.map(function (c) { return c.topSpeed; }));
    var avgPwr = brandCars.reduce(function (s, c) { return s + c.powerToWeight; }, 0) / brandCars.length;
    var maxHp = Math.max.apply(null, brandCars.map(function (c) { return c.horsepower; })) || 1;
    var priced = brandCars.filter(function (c) { return typeof c.priceUsdK === 'number'; });
    var priceRangeText = priced.length
      ? (priced.length === 1
          ? formatPriceUsd(priced[0].priceUsdK)
          : formatPriceUsd(Math.min.apply(null, priced.map(function (c) { return c.priceUsdK; }))).replace(' USD', '') +
            ' – ' +
            formatPriceUsd(Math.max.apply(null, priced.map(function (c) { return c.priceUsdK; }))))
      : '—';

    var ptSummaryParts = [];
    if (ptCounts.ice) ptSummaryParts.push('純燃油 ' + ptCounts.ice);
    if (ptCounts.hybrid) ptSummaryParts.push('油電 ' + ptCounts.hybrid);
    if (ptCounts.ev) ptSummaryParts.push('純電 ' + ptCounts.ev);

    var brandCarIds = brandCars.map(function (c) { return c.id; });
    var ringInfo = getNurburgringRankMap();

    // Collect deduplicated chronological heritage milestones from lineage entries
    var milestoneSeen = {};
    var milestones = [];
    brandCars.forEach(function (c) {
      if (Array.isArray(c.lineage)) {
        c.lineage.forEach(function (step) {
          var key = step.year + '-' + step.generation;
          if (!milestoneSeen[key]) {
            milestoneSeen[key] = true;
            milestones.push(step);
          }
        });
      }
    });
    milestones.sort(function (a, b) { return (a.year || 0) - (b.year || 0); });
    var shownMilestones = milestones.slice(-5);

    var powerBarsHtml = brandCars
      .slice()
      .sort(function (a, b) { return b.horsepower - a.horsepower; })
      .map(function (c) {
        var pct = Math.max(10, Math.round((c.horsepower / maxHp) * 100));
        return (
          '<div class="brand-power-row">' +
          '<span class="brand-power-name">' + escapeHtml(c.model) + '</span>' +
          '<div class="brand-power-track"><span class="brand-power-fill brand-cat-' + escapeHtml(first.brandCategory || 'euro-icons') + '" style="width:' + pct + '%"></span></div>' +
          '<span class="brand-power-val tabular-nums">' + u.formatPower(c.horsepower) + '</span>' +
          '</div>'
        );
      })
      .join('');

    var modelsHtml = brandCars
      .map(function (c) {
        var ringRank = ringInfo.map[c.id];
        var ringLabel = ringRank ? '北環 #' + String(ringRank).padStart(2, '0') + ' · ' + c.nurburgring.lapDisplay : '無官方北環計時';
        return (
          '<article class="brand-model-card">' +
          '<div class="brand-model-media">' +
          '<img src="' + escapeHtml(c.image) + '" alt="' + escapeHtml(c.brand + ' ' + c.model) + '" loading="lazy" referrerpolicy="no-referrer" data-brand-car-img="' + escapeHtml(c.id) + '" />' +
          '<span class="brand-model-year tabular-nums">' + escapeHtml(String(c.year || '')) + '</span>' +
          '</div>' +
          '<div class="brand-model-body">' +
          '<div class="brand-model-meta">' + escapeHtml(c.country + ' · ' + c.powertrainLabel) + '</div>' +
          '<h4 class="brand-model-title">' + escapeHtml(c.model) + '</h4>' +
          '<p class="brand-model-engine">' + escapeHtml(c.engine) + '</p>' +
          '<div class="brand-model-specs tabular-nums">' +
          '<div><span class="spec-label">馬力</span><strong>' + u.formatPower(c.horsepower) + '</strong></div>' +
          '<div><span class="spec-label">' + u.getZeroToHundredLabel().replace(' km/h', '').replace(' mph', '') + '</span><strong>' + u.formatAccel(c.accelZeroToHundred) + '</strong></div>' +
          '<div><span class="spec-label">極速</span><strong>' + u.formatSpeed(c.topSpeed) + '</strong></div>' +
          '</div>' +
          '<div class="brand-model-foot">' +
          '<span class="brand-model-ring tabular-nums">' + escapeHtml(ringLabel) + '</span>' +
          '<button type="button" class="btn btn-secondary brand-model-open-btn" data-open-car-id="' + escapeHtml(c.id) + '">規格檔案</button>' +
          '</div>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    var heritageHtml = shownMilestones.length
      ? '<section class="brand-heritage-section" aria-label="品牌傳承里程碑">' +
        '<h3 class="brand-section-title">品牌代表傳承脈絡</h3>' +
        '<ol class="brand-heritage-list">' +
        shownMilestones
          .map(function (m) {
            return (
              '<li class="brand-heritage-item">' +
              '<span class="brand-heritage-year tabular-nums">' + escapeHtml(String(m.year || '')) + '</span>' +
              '<div class="brand-heritage-copy">' +
              '<strong>' + escapeHtml(m.generation || '') + '</strong>' +
              (typeof m.horsepower === 'number' ? ' <span class="brand-heritage-hp tabular-nums">' + u.formatPower(m.horsepower) + '</span>' : '') +
              '<p>' + escapeHtml(m.highlight || '') + '</p>' +
              '</div>' +
              '</li>'
            );
          })
          .join('') +
        '</ol>' +
        '</section>'
      : '';

    body.innerHTML =
      '<div class="brand-modal-head">' +
      '<div class="brand-modal-tags">' +
      (first.brandCategory && first.brandCategoryLabel
        ? '<span class="card-brand-tag brand-cat-' + escapeHtml(first.brandCategory) + '">' + escapeHtml(first.brandCategoryLabel) + '</span>'
        : '') +
      '<span class="brand-modal-origin">' + escapeHtml(countriesText + ' · ' + citiesText) + '</span>' +
      '</div>' +
      '<h2 id="brand-modal-title" class="brand-modal-title">' + escapeHtml(brandName) + '</h2>' +
      '<p class="brand-modal-sub tabular-nums">' +
      '圖鑑收錄 <strong>' + brandCars.length + '</strong> 輛代表車款 · 橫跨 ' + escapeHtml(yearSpan) +
      ' · 動力構成：' + escapeHtml(ptSummaryParts.join(' / ')) +
      ' · 參考售價：' + escapeHtml(priceRangeText) +
      '</p>' +
      '<div class="brand-modal-actions">' +
      (brandCars.length >= 2
        ? '<button type="button" id="brand-duel-btn" class="btn btn-primary">一鍵啟動同品牌對決 (' + Math.min(brandCars.length, MAX_COMPARE) + ' 輛)</button>'
        : '') +
      '<button type="button" id="brand-filter-garage-btn" class="btn btn-secondary">於車庫篩選「' + escapeHtml(brandName) + '」</button>' +
      '</div>' +
      '</div>' +
      '<div class="brand-kpi-grid tabular-nums">' +
      '<div class="brand-kpi-card"><span class="spec-label">品牌平均馬力</span><strong>' + u.formatPower(avgHp) + '</strong></div>' +
      '<div class="brand-kpi-card"><span class="spec-label">平均 ' + u.getZeroToHundredLabel() + '</span><strong>' + avgAccel.toFixed(2) + ' 秒</strong></div>' +
      '<div class="brand-kpi-card"><span class="spec-label">最高收錄極速</span><strong>' + u.formatSpeed(maxSpeed) + '</strong></div>' +
      '<div class="brand-kpi-card"><span class="spec-label">平均推重比</span><strong>' + u.formatPowerToWeight(avgPwr) + '</strong></div>' +
      '</div>' +
      (brandCars.length >= 2
        ? '<section class="brand-power-section" aria-label="同品牌馬力分布"><h3 class="brand-section-title">同品牌收錄車款馬力分布</h3><div class="brand-power-bars">' +
          powerBarsHtml +
          '</div></section>'
        : '') +
      '<section class="brand-models-section" aria-label="收錄車款一覽">' +
      '<h3 class="brand-section-title">品牌代表車款（' + brandCars.length + ' 輛）</h3>' +
      '<div class="brand-model-grid">' +
      modelsHtml +
      '</div>' +
      '</section>' +
      heritageHtml;

    body.querySelectorAll('[data-brand-car-img]').forEach(function (imgEl) {
      var cid = imgEl.getAttribute('data-brand-car-img');
      var cObj = getCarById(cid);
      if (cObj) bindImageFallback(imgEl, cObj);
    });

    body.querySelectorAll('[data-open-car-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cid = btn.getAttribute('data-open-car-id');
        closeBrandModal(true);
        openCarModal(cid, state.brandLastFocusedEl || btn, null, brandCarIds, brandName + ' 品牌專頁');
      });
    });

    var brandDuelBtn = document.getElementById('brand-duel-btn');
    if (brandDuelBtn) {
      brandDuelBtn.addEventListener('click', function () {
        state.compareIds = brandCarIds.slice(0, MAX_COMPARE);
        saveCompareIds();
        updateDuelCountUI();
        renderGarage();
        renderCompareDashboard();
        closeBrandModal(true);
        scrollToSection('compare');
        showToast('已載入「' + brandName + '」' + state.compareIds.length + ' 輛同品牌對決');
      });
    }

    var brandFilterBtn = document.getElementById('brand-filter-garage-btn');
    if (brandFilterBtn) {
      brandFilterBtn.addEventListener('click', function () {
        state.garageView = 'all';
        state.region = 'all';
        state.powertrain = 'all';
        state.era = 'all';
        state.brandCategory = 'all';
        state.brandName = brandName;
        state.search = '';
        var searchEl = document.getElementById('car-search');
        if (searchEl) searchEl.value = '';
        var brandSel = document.getElementById('brand-select');
        if (brandSel) brandSel.value = brandName;
        syncSegmentedButtons('#region-filters', 'data-region', 'all');
        syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
        syncSegmentedButtons('#era-filters', 'data-era', 'all');
        syncSegmentedButtons('#brand-category-filters', 'data-brand-cat', 'all');
        updateGarageViewTabsUI();
        renderGarage();
        closeBrandModal(true);
        scrollToSection('garage');
        showToast('已於車庫篩選品牌「' + brandName + '」');
      });
    }

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (closeBtn) closeBtn.focus();
  }

  function closeBrandModal(skipRestoreFocus) {
    var modal = document.getElementById('brand-modal');
    var body = document.getElementById('brand-modal-body');
    if (!modal || modal.hidden) return;
    state.activeBrandModalName = null;
    modal.hidden = true;
    if (body) body.innerHTML = '';
    var carModal = document.getElementById('car-modal');
    var shortcutsModal = document.getElementById('shortcuts-modal');
    if ((!carModal || carModal.hidden) && (!shortcutsModal || shortcutsModal.hidden)) {
      document.body.style.overflow = '';
    }
    if (!skipRestoreFocus && state.brandLastFocusedEl && typeof state.brandLastFocusedEl.focus === 'function') {
      state.brandLastFocusedEl.focus();
    }
  }

  function setupScrollUtilities() {
    var progressBar = document.getElementById('scroll-progress-bar');
    var backToTopBtn = document.getElementById('back-to-top-btn');
    var ringCircle = document.getElementById('btt-ring-progress');
    var pctLabel = document.getElementById('btt-percent');
    if (!progressBar && !backToTopBtn) return;

    var radius = 21;
    var circumference = 2 * Math.PI * radius;
    if (ringCircle) {
      ringCircle.setAttribute('stroke-dasharray', circumference.toFixed(2));
      ringCircle.setAttribute('stroke-dashoffset', circumference.toFixed(2));
    }

    var ticking = false;
    function updateScrollUI() {
      ticking = false;
      var scrollTop = window.pageYOffset || document.documentElement.scrollTop || 0;
      var docHeight = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
      );
      var pct = Math.max(0, Math.min(100, (scrollTop / docHeight) * 100));

      if (progressBar) {
        progressBar.style.width = pct.toFixed(2) + '%';
      }
      if (ringCircle) {
        var offset = circumference * (1 - pct / 100);
        ringCircle.setAttribute('stroke-dashoffset', offset.toFixed(2));
      }
      if (pctLabel) {
        pctLabel.textContent = Math.round(pct) + '%';
      }
      if (backToTopBtn) {
        var shouldShow = scrollTop > 420;
        if (shouldShow && backToTopBtn.hidden) {
          backToTopBtn.hidden = false;
          window.requestAnimationFrame(function () {
            backToTopBtn.classList.add('is-visible');
          });
        } else if (!shouldShow && !backToTopBtn.hidden) {
          backToTopBtn.classList.remove('is-visible');
          window.setTimeout(function () {
            if ((window.pageYOffset || document.documentElement.scrollTop || 0) <= 420) {
              backToTopBtn.hidden = true;
            }
          }, 200);
        }
      }
    }

    function requestUpdate() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateScrollUI);
      }
    }

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate, { passive: true });

    if (backToTopBtn) {
      backToTopBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    updateScrollUI();
  }

  /* ========================================================================
     車庫篩選條件網址同步、觸控滑動切車、品牌索引牆、性能問答與全站搜尋
     ======================================================================== */

  var FILTER_PARAM_KEYS = ['region', 'pt', 'era', 'bcat', 'brand', 'q', 'sort', 'view'];

  function buildGarageFilterShareUrl() {
    var base = window.location.href.split('#')[0].split('?')[0];
    var params = new URLSearchParams();
    if (state.garageView === 'favorites') params.set('view', 'favorites');
    if (state.region !== 'all') params.set('region', state.region);
    if (state.powertrain !== 'all') params.set('pt', state.powertrain);
    if (state.era !== 'all') params.set('era', state.era);
    if (state.brandCategory !== 'all') params.set('bcat', state.brandCategory);
    if (state.brandName !== 'all') params.set('brand', state.brandName);
    if (state.search && state.search.trim()) params.set('q', state.search.trim());
    if (state.garageSort !== 'hp-desc') params.set('sort', state.garageSort);
    var qs = params.toString();
    return base + (qs ? '?' + qs : '') + '#garage';
  }

  function syncGarageFiltersToUrl() {
    if (!window.history || typeof window.history.replaceState !== 'function') return;
    try {
      var params = new URLSearchParams(window.location.search || '');
      FILTER_PARAM_KEYS.forEach(function (k) { params.delete(k); });
      if (state.garageView === 'favorites') params.set('view', 'favorites');
      if (state.region !== 'all') params.set('region', state.region);
      if (state.powertrain !== 'all') params.set('pt', state.powertrain);
      if (state.era !== 'all') params.set('era', state.era);
      if (state.brandCategory !== 'all') params.set('bcat', state.brandCategory);
      if (state.brandName !== 'all') params.set('brand', state.brandName);
      if (state.search && state.search.trim()) params.set('q', state.search.trim());
      if (state.garageSort !== 'hp-desc') params.set('sort', state.garageSort);
      var qs = params.toString();
      var nextUrl = window.location.pathname + (qs ? '?' + qs : '') + (window.location.hash || '');
      window.history.replaceState(null, '', nextUrl);
    } catch (_err) {
      // 忽略本地 file:// 限制
    }
  }

  function hydrateGarageFiltersFromUrl() {
    if (!window.location.search) {
      state.filtersHydrated = true;
      return;
    }
    try {
      var params = new URLSearchParams(window.location.search);
      var validRegions = ['all', 'europe', 'asia', 'americas', 'oceania'];
      var validPts = ['all', 'ice', 'hybrid', 'ev'];
      var validEras = ['all', 'modern', 'classic'];
      var validCats = ['all'].concat(brandCategories.map(function (c) { return c.key; }));
      var validSorts = ['hp-desc', 'accel-asc', 'quarter-asc', 'speed-desc', 'pwr-desc', 'ring-asc', 'price-asc'];

      var matchedAny = false;
      var region = params.get('region');
      if (region && validRegions.indexOf(region) !== -1) { state.region = region; matchedAny = true; }
      var pt = params.get('pt');
      if (pt && validPts.indexOf(pt) !== -1) { state.powertrain = pt; matchedAny = true; }
      var era = params.get('era');
      if (era && validEras.indexOf(era) !== -1) { state.era = era; matchedAny = true; }
      var bcat = params.get('bcat');
      if (bcat && validCats.indexOf(bcat) !== -1) { state.brandCategory = bcat; matchedAny = true; }
      var brand = params.get('brand');
      if (brand && cars.some(function (c) { return c.brand === brand; })) { state.brandName = brand; matchedAny = true; }
      var q = params.get('q');
      if (q && q.trim()) { state.search = q.trim(); matchedAny = true; }
      var sort = params.get('sort');
      if (sort && validSorts.indexOf(sort) !== -1) { state.garageSort = sort; matchedAny = true; }
      var view = params.get('view');
      if (view === 'favorites') { state.garageView = 'favorites'; matchedAny = true; }

      if (matchedAny) {
        syncSegmentedButtons('#region-filters', 'data-region', state.region);
        syncSegmentedButtons('#powertrain-filters', 'data-powertrain', state.powertrain);
        syncSegmentedButtons('#era-filters', 'data-era', state.era);
        syncSegmentedButtons('#brand-category-filters', 'data-brand-cat', state.brandCategory);
        var searchEl = document.getElementById('car-search');
        if (searchEl) searchEl.value = state.search;
        var sortEl = document.getElementById('car-sort');
        if (sortEl) sortEl.value = state.garageSort;
        var brandEl = document.getElementById('brand-select');
        if (brandEl && state.brandName !== 'all') brandEl.value = state.brandName;
        if (!params.get('duel') && !params.get('favs')) {
          window.setTimeout(function () {
            showToast('已從網址還原車庫篩選條件');
          }, 200);
        }
      }
    } catch (_err) {
      // 忽略無效網址參數
    }
    state.filtersHydrated = true;
  }

  function setupCarModalSwipe() {
    var modal = document.getElementById('car-modal');
    if (!modal) return;
    var dialog = modal.querySelector('.modal-dialog');
    if (!dialog) return;

    var startX = 0;
    var startY = 0;
    var tracking = false;

    dialog.addEventListener('touchstart', function (e) {
      if (modal.hidden || !state.activeModalCarId || !e.touches || e.touches.length !== 1) return;
      var t = e.target;
      if (t && t.closest && t.closest('input, select, textarea, .modal-tabs, .wt-stage, .wt-controls, .wt-canvas-wrap, canvas, .table-scroll')) {
        tracking = false;
        return;
      }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });

    dialog.addEventListener('touchend', function (e) {
      if (!tracking || !e.changedTouches || e.changedTouches.length !== 1) return;
      tracking = false;
      var dx = e.changedTouches[0].clientX - startX;
      var dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) >= 62 && Math.abs(dx) > Math.abs(dy) * 1.45) {
        stepModalCar(dx < 0 ? 1 : -1);
        dialog.classList.remove('is-swipe-next', 'is-swipe-prev');
        void dialog.offsetWidth;
        dialog.classList.add(dx < 0 ? 'is-swipe-next' : 'is-swipe-prev');
        window.setTimeout(function () {
          dialog.classList.remove('is-swipe-next', 'is-swipe-prev');
        }, 240);
      }
    }, { passive: true });
  }

  function getBrandDirectoryEntries() {
    var map = {};
    cars.forEach(function (car) {
      if (!map[car.brand]) {
        map[car.brand] = {
          brand: car.brand,
          brandCategory: car.brandCategory,
          brandCategoryLabel: car.brandCategoryLabel,
          cars: [],
          countries: {},
          years: []
        };
      }
      map[car.brand].cars.push(car);
      map[car.brand].countries[car.country] = true;
      map[car.brand].years.push(car.year || 2024);
    });

    return Object.keys(map).map(function (brandName) {
      var entry = map[brandName];
      var count = entry.cars.length;
      var avgHp = entry.cars.reduce(function (s, c) { return s + c.horsepower; }, 0) / count;
      var heroCar = entry.cars.slice().sort(function (a, b) { return b.horsepower - a.horsepower; })[0];
      var minYear = Math.min.apply(null, entry.years);
      var maxYear = Math.max.apply(null, entry.years);
      return {
        brand: entry.brand,
        brandCategory: entry.brandCategory,
        brandCategoryLabel: entry.brandCategoryLabel,
        count: count,
        avgHp: avgHp,
        countries: Object.keys(entry.countries),
        minYear: minYear,
        maxYear: maxYear,
        heroCar: heroCar
      };
    });
  }

  function renderBrandDirectory() {
    var grid = document.getElementById('brand-dir-grid');
    var statusEl = document.getElementById('brand-dir-status');
    var headingEl = document.getElementById('brand-dir-heading');
    if (!grid) return;

    var allBrands = getBrandDirectoryEntries();
    if (headingEl) {
      headingEl.textContent = '一次瀏覽全部 ' + allBrands.length + ' 個代表汽車品牌';
    }

    var q = (state.brandDirSearch || '').trim().toLowerCase();
    var filtered = allBrands.filter(function (item) {
      if (state.brandDirCat !== 'all' && item.brandCategory !== state.brandDirCat) return false;
      if (q) {
        var hay = (item.brand + ' ' + item.countries.join(' ') + ' ' + (item.brandCategoryLabel || '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      if (state.brandDirSort === 'count-desc') {
        if (b.count !== a.count) return b.count - a.count;
        return b.avgHp - a.avgHp;
      }
      if (state.brandDirSort === 'year-asc') {
        if (a.minYear !== b.minYear) return a.minYear - b.minYear;
        return a.brand.localeCompare(b.brand, 'en');
      }
      if (state.brandDirSort === 'name-asc') {
        return a.brand.localeCompare(b.brand, 'zh-Hant');
      }
      return b.avgHp - a.avgHp;
    });

    if (statusEl) {
      statusEl.textContent = '目前顯示 ' + filtered.length + ' / ' + allBrands.length + ' 個品牌 · 點擊卡片開啟完整品牌專頁';
    }

    if (!filtered.length) {
      grid.innerHTML =
        '<div class="empty-state"><h3>找不到符合條件的品牌</h3><p>請清除關鍵字或切換品牌分類篩選。</p></div>';
      return;
    }

    var u = U();
    grid.innerHTML = filtered
      .map(function (b) {
        var yearText = b.minYear === b.maxYear ? String(b.minYear) : b.minYear + '–' + b.maxYear;
        return (
          '<button type="button" class="brand-dir-card" data-brand-dir-open="' +
          escapeHtml(b.brand) +
          '" aria-label="開啟 ' +
          escapeHtml(b.brand) +
          ' 品牌專頁">' +
          '<div class="brand-dir-media">' +
          '<img src="' +
          escapeHtml(b.heroCar.image) +
          '" alt="' +
          escapeHtml(b.brand + ' ' + b.heroCar.model) +
          '" loading="lazy" referrerpolicy="no-referrer" data-bdir-img="' +
          escapeHtml(b.heroCar.id) +
          '" />' +
          '<span class="brand-dir-count tabular-nums">' +
          b.count +
          ' 輛</span>' +
          '</div>' +
          '<div class="brand-dir-body">' +
          '<div class="brand-dir-meta">' +
          '<span class="card-brand-tag brand-cat-' +
          escapeHtml(b.brandCategory || 'euro-icons') +
          '">' +
          escapeHtml(b.brandCategoryLabel || '') +
          '</span>' +
          '<span class="brand-dir-country">' +
          escapeHtml(b.countries.join(' / ')) +
          '</span>' +
          '</div>' +
          '<h3 class="brand-dir-name">' +
          escapeHtml(b.brand) +
          '</h3>' +
          '<div class="brand-dir-stats tabular-nums">' +
          '<span>均馬力 <strong>' +
          u.formatPower(b.avgHp) +
          '</strong></span>' +
          '<span>' +
          escapeHtml(yearText) +
          '</span>' +
          '</div>' +
          '</div>' +
          '</button>'
        );
      })
      .join('');

    grid.querySelectorAll('[data-bdir-img]').forEach(function (imgEl) {
      var cObj = getCarById(imgEl.getAttribute('data-bdir-img'));
      if (cObj) bindImageFallback(imgEl, cObj);
    });

    grid.querySelectorAll('[data-brand-dir-open]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openBrandModal(btn.getAttribute('data-brand-dir-open'), btn);
      });
    });
  }

  var QUIZ_METRIC_DEFS = {
    horsepower: {
      label: '最大馬力對決',
      prompt: '哪一輛擁有更高的最大馬力？',
      higherBetter: true,
      getValue: function (c) { return c.horsepower; },
      format: function (c) { return U().formatPower(c.horsepower); }
    },
    accelZeroToHundred: {
      label: '零百加速盲測',
      prompt: '哪一輛的 0–100 km/h 加速更快？',
      higherBetter: false,
      getValue: function (c) { return c.accelZeroToHundred; },
      format: function (c) { return U().formatAccel(c.accelZeroToHundred); }
    },
    topSpeed: {
      label: '極速王者對決',
      prompt: '哪一輛的最高極速更高？',
      higherBetter: true,
      getValue: function (c) { return c.topSpeed; },
      format: function (c) { return U().formatSpeed(c.topSpeed); }
    },
    powerToWeight: {
      label: '推重比效率對決',
      prompt: '哪一輛的馬力重量比更出色？',
      higherBetter: true,
      getValue: function (c) { return c.powerToWeight; },
      format: function (c) { return U().formatPowerToWeight(c.powerToWeight); }
    },
    nurburgring: {
      label: '紐柏林北環單圈',
      prompt: '哪一輛的紐柏林北環單圈成績更快？',
      higherBetter: false,
      filterCar: function (c) { return c.nurburgring && typeof c.nurburgring.lapSeconds === 'number'; },
      getValue: function (c) { return c.nurburgring.lapSeconds; },
      format: function (c) { return c.nurburgring.lapDisplay; }
    },
    year: {
      label: '經典年代盲測',
      prompt: '哪一輛車款的出廠年份更早（更經典）？',
      higherBetter: false,
      getValue: function (c) { return c.year || 2024; },
      format: function (c) { return String(c.year || 2024) + ' 年式'; }
    }
  };

  function generateQuizRound() {
    var modeKeys = Object.keys(QUIZ_METRIC_DEFS);
    var metricKey = state.quizMode === 'mixed'
      ? modeKeys[Math.floor(Math.random() * modeKeys.length)]
      : state.quizMode;
    var def = QUIZ_METRIC_DEFS[metricKey] || QUIZ_METRIC_DEFS.horsepower;
    var pool = def.filterCar ? cars.filter(def.filterCar) : cars.slice();
    if (pool.length < 2) {
      metricKey = 'horsepower';
      def = QUIZ_METRIC_DEFS.horsepower;
      pool = cars.slice();
    }

    var a = null;
    var b = null;
    for (var attempt = 0; attempt < 40; attempt++) {
      var idxA = Math.floor(Math.random() * pool.length);
      var idxB = Math.floor(Math.random() * pool.length);
      if (idxA === idxB) continue;
      var va = def.getValue(pool[idxA]);
      var vb = def.getValue(pool[idxB]);
      if (va !== vb) {
        a = pool[idxA];
        b = pool[idxB];
        break;
      }
    }
    if (!a || !b) {
      a = pool[0];
      b = pool[1];
    }

    var valA = def.getValue(a);
    var valB = def.getValue(b);
    var winnerId = def.higherBetter ? (valA > valB ? a.id : b.id) : (valA < valB ? a.id : b.id);

    state.quizRound = {
      metricKey: metricKey,
      carA: a,
      carB: b,
      winnerId: winnerId
    };
    state.quizAnswered = false;
    state.quizPickedId = null;
  }

  function updateQuizStatsUI() {
    var streakEl = document.getElementById('quiz-streak');
    var bestEl = document.getElementById('quiz-best-streak');
    var accEl = document.getElementById('quiz-accuracy');
    var totalEl = document.getElementById('quiz-total');
    if (streakEl) streakEl.textContent = String(state.quizStreak);
    if (bestEl) bestEl.textContent = String(state.quizBestStreak);
    if (totalEl) totalEl.textContent = String(state.quizTotal);
    if (accEl) {
      accEl.textContent = state.quizTotal
        ? Math.round((state.quizCorrect / state.quizTotal) * 100) + '%'
        : '—';
    }
  }

  function answerQuiz(pickedId) {
    if (!state.quizRound || state.quizAnswered) return;
    state.quizAnswered = true;
    state.quizPickedId = pickedId;
    state.quizTotal += 1;
    var isRight = pickedId === state.quizRound.winnerId;
    if (isRight) {
      state.quizCorrect += 1;
      state.quizStreak += 1;
      if (state.quizStreak > state.quizBestStreak) {
        state.quizBestStreak = state.quizStreak;
        saveQuizBestStreak(state.quizBestStreak);
        showToast('恭喜突破個人最高連勝紀錄：' + state.quizBestStreak + ' 連勝！');
      }
    } else {
      state.quizStreak = 0;
    }
    updateQuizStatsUI();
    renderQuizArena(false);
  }

  function renderQuizArena(ensureRound) {
    var arena = document.getElementById('quiz-arena');
    if (!arena) return;
    if (ensureRound && !state.quizRound) {
      generateQuizRound();
    }
    updateQuizStatsUI();
    var round = state.quizRound;
    if (!round) return;
    var def = QUIZ_METRIC_DEFS[round.metricKey] || QUIZ_METRIC_DEFS.horsepower;
    var revealed = state.quizAnswered;
    var isRight = revealed && state.quizPickedId === round.winnerId;
    var promptText = round.metricKey === 'accelZeroToHundred'
      ? '哪一輛的 ' + U().getZeroToHundredLabel() + ' 加速更快？'
      : def.prompt;

    function buildCardHtml(car, slotNum) {
      var isWinner = revealed && car.id === round.winnerId;
      var isPickedWrong = revealed && car.id === state.quizPickedId && !isWinner;
      var cls = 'quiz-car-card';
      if (isWinner) cls += ' is-winner';
      if (isPickedWrong) cls += ' is-wrong';
      var clueLine = round.metricKey === 'year'
        ? car.country + ' · ' + car.powertrainLabel
        : car.country + ' · ' + car.year + ' 年式 · ' + car.powertrainLabel;
      var valueDisplay = revealed ? def.format(car) : '？？？';

      return (
        '<button type="button" class="' + cls + '" data-quiz-pick="' + escapeHtml(car.id) + '"' + (revealed ? ' disabled' : '') + '>' +
        '<div class="quiz-car-media">' +
        '<img src="' + escapeHtml(car.image) + '" alt="' + escapeHtml(car.brand + ' ' + car.model) + '" referrerpolicy="no-referrer" data-quiz-img="' + escapeHtml(car.id) + '" />' +
        '<span class="quiz-key-badge tabular-nums">' + slotNum + '</span>' +
        (revealed && isWinner ? '<span class="quiz-result-chip is-win">勝出</span>' : '') +
        (revealed && isPickedWrong ? '<span class="quiz-result-chip is-lose">答錯</span>' : '') +
        '</div>' +
        '<div class="quiz-car-body">' +
        '<span class="quiz-car-meta">' + escapeHtml(clueLine) + '</span>' +
        '<strong class="quiz-car-title">' + escapeHtml(car.brand + ' ' + car.model) + '</strong>' +
        '<span class="quiz-car-engine">' + escapeHtml(car.engine) + '</span>' +
        '<div class="quiz-car-reveal tabular-nums">' + escapeHtml(valueDisplay) + '</div>' +
        '</div>' +
        '</button>'
      );
    }

    var feedbackHtml = revealed
      ? '<div class="quiz-feedback ' + (isRight ? 'is-right' : 'is-wrong') + '">' +
        '<strong>' + (isRight ? '答對了！連勝延續至 ' + state.quizStreak + ' 題' : '可惜差一點！本題正確答案已標示') + '</strong>' +
        '<div class="quiz-feedback-actions">' +
        '<button type="button" id="quiz-next-btn" class="btn btn-primary">下一題 →</button>' +
        '<button type="button" id="quiz-duel-pair-btn" class="btn btn-secondary">送入對決儀表</button>' +
        '<button type="button" id="quiz-inspect-a-btn" class="btn btn-subtle">左車規格</button>' +
        '<button type="button" id="quiz-inspect-b-btn" class="btn btn-subtle">右車規格</button>' +
        '</div>' +
        '</div>'
      : '<p class="quiz-hint">點擊卡片或按鍵盤 <kbd>1</kbd> / <kbd>2</kbd> 作答</p>';

    arena.innerHTML =
      '<div class="quiz-prompt-head">' +
      '<span class="quiz-topic-tag">' + escapeHtml(def.label) + '</span>' +
      '<h3 class="quiz-prompt-title">' + escapeHtml(promptText) + '</h3>' +
      '</div>' +
      '<div class="quiz-vs-grid">' +
      buildCardHtml(round.carA, 1) +
      '<div class="quiz-vs-badge" aria-hidden="true">VS</div>' +
      buildCardHtml(round.carB, 2) +
      '</div>' +
      feedbackHtml;

    arena.querySelectorAll('[data-quiz-img]').forEach(function (imgEl) {
      var cObj = getCarById(imgEl.getAttribute('data-quiz-img'));
      if (cObj) bindImageFallback(imgEl, cObj);
    });

    arena.querySelectorAll('[data-quiz-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        answerQuiz(btn.getAttribute('data-quiz-pick'));
      });
    });

    var nextBtn = document.getElementById('quiz-next-btn');
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        generateQuizRound();
        renderQuizArena(false);
      });
    }
    var duelPairBtn = document.getElementById('quiz-duel-pair-btn');
    if (duelPairBtn) {
      duelPairBtn.addEventListener('click', function () {
        state.compareIds = [round.carA.id, round.carB.id];
        saveCompareIds();
        updateDuelCountUI();
        renderGarage();
        renderCompareDashboard();
        scrollToSection('compare');
        showToast('已將本題兩輛車送入性能對決儀表');
      });
    }
    var inspectABtn = document.getElementById('quiz-inspect-a-btn');
    if (inspectABtn) {
      inspectABtn.addEventListener('click', function () {
        openCarModal(round.carA.id, inspectABtn, null, [round.carA.id, round.carB.id], '問答挑戰');
      });
    }
    var inspectBBtn = document.getElementById('quiz-inspect-b-btn');
    if (inspectBBtn) {
      inspectBBtn.addEventListener('click', function () {
        openCarModal(round.carB.id, inspectBBtn, null, [round.carA.id, round.carB.id], '問答挑戰');
      });
    }
  }

  function buildQuickSearchItems(query) {
    var q = (query || '').trim().toLowerCase();
    var allBrands = getBrandDirectoryEntries();
    var items = [];

    if (!q) {
      // Quick defaults: top 3 countries, top 4 brands, top 5 iconic cars
      countriesData.slice(0, 3).forEach(function (co) {
        items.push({
          type: 'country',
          group: '熱門產地國家',
          title: co.country,
          meta: co.countryEn + ' · 5 輛代表車',
          value: co.country
        });
      });
      allBrands
        .slice()
        .sort(function (a, b) { return b.count - a.count || b.avgHp - a.avgHp; })
        .slice(0, 4)
        .forEach(function (b) {
          items.push({
            type: 'brand',
            group: '熱門汽車品牌',
            title: b.brand,
            meta: b.countries.join(' / ') + ' · ' + b.count + ' 輛 · ' + (b.brandCategoryLabel || ''),
            value: b.brand
          });
        });
      cars.slice(0, 5).forEach(function (c) {
        items.push({
          type: 'car',
          group: '焦點代表車款',
          title: c.brand + ' ' + c.model,
          meta: c.country + ' · ' + c.year + ' 年 · ' + U().formatPower(c.horsepower),
          value: c.id,
          thumb: c.image
        });
      });
      return items;
    }

    countriesData.forEach(function (co) {
      var hay = (co.country + ' ' + co.countryEn + ' ' + (co.hubCity || '')).toLowerCase();
      if (hay.indexOf(q) !== -1) {
        items.push({
          type: 'country',
          group: '國家篩選',
          title: co.country,
          meta: co.countryEn + ' · 點擊於車庫顯示該國 5 輛車',
          value: co.country
        });
      }
    });

    allBrands.forEach(function (b) {
      var hay = (b.brand + ' ' + b.countries.join(' ') + ' ' + (b.brandCategoryLabel || '')).toLowerCase();
      if (hay.indexOf(q) !== -1) {
        items.push({
          type: 'brand',
          group: '品牌專頁',
          title: b.brand,
          meta: b.countries.join(' / ') + ' · ' + b.count + ' 輛 · 均 ' + U().formatPower(b.avgHp),
          value: b.brand
        });
      }
    });

    cars.forEach(function (c) {
      var hay = (c.brand + ' ' + c.model + ' ' + c.country + ' ' + c.countryEn + ' ' + c.city + ' ' + c.engine + ' ' + c.powertrainLabel + ' ' + (c.brandCategoryLabel || '') + ' ' + c.year).toLowerCase();
      if (hay.indexOf(q) !== -1) {
        items.push({
          type: 'car',
          group: '代表車款',
          title: c.brand + ' ' + c.model,
          meta: c.country + ' · ' + c.year + ' 年 · ' + U().formatPower(c.horsepower) + ' · ' + c.engine,
          value: c.id,
          thumb: c.image
        });
      }
    });

    return items.slice(0, 18);
  }

  function executeQuickSearchItem(item) {
    if (!item) return;
    closeQuickSearchModal(true);
    if (item.type === 'car') {
      openCarModal(item.value, state.qsLastFocusedEl, null, cars.map(function (c) { return c.id; }), '全站搜尋');
    } else if (item.type === 'brand') {
      openBrandModal(item.value, state.qsLastFocusedEl);
    } else if (item.type === 'country') {
      state.garageView = 'all';
      state.region = 'all';
      state.powertrain = 'all';
      state.era = 'all';
      state.brandCategory = 'all';
      state.brandName = 'all';
      state.search = item.value;
      var searchEl = document.getElementById('car-search');
      if (searchEl) searchEl.value = item.value;
      var brandSel = document.getElementById('brand-select');
      if (brandSel) brandSel.value = 'all';
      syncSegmentedButtons('#region-filters', 'data-region', 'all');
      syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
      syncSegmentedButtons('#era-filters', 'data-era', 'all');
      syncSegmentedButtons('#brand-category-filters', 'data-brand-cat', 'all');
      updateGarageViewTabsUI();
      renderGarage();
      scrollToSection('garage');
      showToast('已於車庫篩選「' + item.value + '」代表車款');
    }
  }

  function renderQuickSearchResults() {
    var listEl = document.getElementById('quick-search-results');
    var inputEl = document.getElementById('quick-search-input');
    if (!listEl) return;
    var items = buildQuickSearchItems(inputEl ? inputEl.value : '');
    state.qsItems = items;
    if (state.qsActiveIndex >= items.length) state.qsActiveIndex = 0;

    if (!items.length) {
      listEl.innerHTML = '<div class="qs-empty">找不到相符的車款、品牌或國家，請嘗試其他關鍵字。</div>';
      return;
    }

    var lastGroup = '';
    var html = '';
    items.forEach(function (item, idx) {
      if (item.group !== lastGroup) {
        lastGroup = item.group;
        html += '<div class="qs-group-label">' + escapeHtml(item.group) + '</div>';
      }
      var typeBadge = item.type === 'car' ? '車款' : (item.type === 'brand' ? '品牌' : '國家');
      html +=
        '<button type="button" role="option" aria-selected="' + (idx === state.qsActiveIndex ? 'true' : 'false') + '" class="qs-result-item' +
        (idx === state.qsActiveIndex ? ' is-active' : '') +
        '" data-qs-idx="' + idx + '">' +
        '<span class="qs-type-badge is-' + item.type + '">' + typeBadge + '</span>' +
        '<span class="qs-item-copy">' +
        '<strong class="qs-item-title">' + escapeHtml(item.title) + '</strong>' +
        '<span class="qs-item-meta">' + escapeHtml(item.meta) + '</span>' +
        '</span>' +
        '<span class="qs-enter-hint">↵</span>' +
        '</button>';
    });
    listEl.innerHTML = html;

    listEl.querySelectorAll('[data-qs-idx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = parseInt(btn.getAttribute('data-qs-idx'), 10);
        executeQuickSearchItem(state.qsItems[i]);
      });
      btn.addEventListener('mouseenter', function () {
        var i = parseInt(btn.getAttribute('data-qs-idx'), 10);
        state.qsActiveIndex = i;
        listEl.querySelectorAll('.qs-result-item').forEach(function (el, elIdx) {
          var act = elIdx === i;
          el.classList.toggle('is-active', act);
          el.setAttribute('aria-selected', act ? 'true' : 'false');
        });
      });
    });
  }

  function openQuickSearchModal() {
    var modal = document.getElementById('quick-search-modal');
    var inputEl = document.getElementById('quick-search-input');
    if (!modal) return;
    closeUnitPopover();
    closeMobileDrawer();
    closeShortcutsModal();
    closeCarModal();
    closeBrandModal(true);
    state.qsLastFocusedEl = document.activeElement;
    state.qsActiveIndex = 0;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    renderQuickSearchResults();
    if (inputEl) {
      inputEl.focus();
      inputEl.select();
    }
  }

  function closeQuickSearchModal(skipRestoreFocus) {
    var modal = document.getElementById('quick-search-modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    var carModal = document.getElementById('car-modal');
    var brandModal = document.getElementById('brand-modal');
    var shortcutsModal = document.getElementById('shortcuts-modal');
    if ((!carModal || carModal.hidden) && (!brandModal || brandModal.hidden) && (!shortcutsModal || shortcutsModal.hidden)) {
      document.body.style.overflow = '';
    }
    if (!skipRestoreFocus && state.qsLastFocusedEl && typeof state.qsLastFocusedEl.focus === 'function') {
      state.qsLastFocusedEl.focus();
    }
  }

  /* ========================================================================
     SPA 導覽與事件綁定
     ======================================================================== */

  function scrollToSection(sectionId) {
    var domTargetId = sectionId === 'favorites' ? 'garage' : sectionId;
    if (sectionId === 'favorites') {
      setGarageView('favorites');
    } else if (sectionId === 'garage') {
      setGarageView('all');
    }

    var target = document.getElementById(domTargetId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (window.location.hash !== '#' + sectionId) {
      try {
        window.history.replaceState(null, '', '#' + sectionId);
      } catch (_err) {
        // 忽略本地 file:// 限制
      }
    }
    setActiveNav(sectionId);
  }

  function setActiveNav(sectionId) {
    var navId = sectionId === 'garage' && state.garageView === 'favorites' ? 'favorites' : sectionId;
    document.querySelectorAll('.nav-link, .mobile-nav-link').forEach(function (link) {
      link.classList.toggle('is-active', link.getAttribute('data-route') === navId);
    });
  }

  /* ========================================================================
     全站單位切換與手機版導覽抽屜
     ======================================================================== */

  function syncUnitControlsUI() {
    var u = U();
    var current = u.getUnits();
    var summaryEl = document.getElementById('unit-menu-summary');
    if (summaryEl) {
      summaryEl.textContent = u.getSummaryBadgeText();
    }

    document.querySelectorAll('[data-unit-kind][data-unit-value]').forEach(function (btn) {
      var kind = btn.getAttribute('data-unit-kind');
      var val = btn.getAttribute('data-unit-value');
      var isActive = current[kind] === val;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    var isMetric = current.power === 'ps' && current.speed === 'kmh' && current.weight === 'kg';
    var isImperial = current.power === 'hp' && current.speed === 'mph' && current.weight === 'lb';
    document.querySelectorAll('[data-unit-preset]').forEach(function (btn) {
      var preset = btn.getAttribute('data-unit-preset');
      var active = (preset === 'metric' && isMetric) || (preset === 'imperial' && isImperial);
      btn.classList.toggle('is-active', active);
    });
  }

  function syncThemeButtonsUI() {
    var isLight = state.theme === 'light';
    var topBtn = document.getElementById('theme-toggle-btn');
    var mobileBtn = document.getElementById('mobile-theme-toggle-btn');
    if (topBtn) {
      topBtn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
      topBtn.setAttribute('title', isLight ? '切換為深色主題' : '切換為淺色主題');
    }
    if (mobileBtn) {
      mobileBtn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
      mobileBtn.textContent = isLight ? '切換為深色主題' : '切換為淺色主題';
    }
  }

  function applyTheme(themeName, persist) {
    var nextTheme = themeName === 'light' ? 'light' : 'dark';
    state.theme = nextTheme;
    if (nextTheme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    if (persist) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      } catch (_err) {
        // 忽略儲存限制
      }
    }
    syncThemeButtonsUI();
    renderOriginMapSection();
    renderCustomSimulator();
    renderCompareDashboard();
    renderInsightsSection();
    renderScatterSection();
  }

  function rerenderAllForUnitChange() {
    syncUnitControlsUI();
    renderHeroKpiStrip();
    renderHeroShowcase();
    renderOriginMapSection();
    renderGarage();
    renderCarFinder();
    syncCustomSimInputsFromState();
    renderCustomSimulator();
    renderSavedBuildsList();
    renderCompareDashboard();
    renderInsightsSection();
    renderScatterSection();
    renderBrandDirectory();
    renderQuizArena(false);
    renderLeaderboard();
  }

  function closeUnitPopover() {
    var pop = document.getElementById('unit-popover');
    var btn = document.getElementById('unit-menu-btn');
    if (pop) pop.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function openMobileDrawer() {
    var drawer = document.getElementById('mobile-nav-drawer');
    var backdrop = document.getElementById('mobile-nav-backdrop');
    var btn = document.getElementById('mobile-menu-btn');
    var closeBtn = document.getElementById('mobile-drawer-close');
    if (!drawer || !backdrop) return;
    closeUnitPopover();
    backdrop.hidden = false;
    drawer.hidden = false;
    if (btn) btn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    if (closeBtn) closeBtn.focus();
  }

  function closeMobileDrawer() {
    var drawer = document.getElementById('mobile-nav-drawer');
    var backdrop = document.getElementById('mobile-nav-backdrop');
    var btn = document.getElementById('mobile-menu-btn');
    if (!drawer || drawer.hidden) return;
    drawer.hidden = true;
    if (backdrop) backdrop.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
    var modal = document.getElementById('car-modal');
    if (!modal || modal.hidden) {
      document.body.style.overflow = '';
    }
  }

  function setupNavigationObserver() {
    var sections = document.querySelectorAll('main section[data-section]');
    if (!('IntersectionObserver' in window)) return;

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            setActiveNav(entry.target.getAttribute('data-section'));
          }
        });
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );

    sections.forEach(function (sec) {
      observer.observe(sec);
    });
  }

  function bindEvents() {
    // 導覽與錨點跳轉
    document.querySelectorAll('[data-route], [data-route-jump]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        var targetId = el.getAttribute('data-route') || el.getAttribute('data-route-jump');
        if (targetId) {
          e.preventDefault();
          closeMobileDrawer();
          scrollToSection(targetId);
        }
      });
    });

    // 全站單位切換彈出選單與選項（同時支援頂部 Popover 與手機抽屜）
    var unitMenuBtn = document.getElementById('unit-menu-btn');
    var unitPopover = document.getElementById('unit-popover');
    if (unitMenuBtn && unitPopover) {
      unitMenuBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var nextHidden = !unitPopover.hidden;
        unitPopover.hidden = nextHidden;
        unitMenuBtn.setAttribute('aria-expanded', nextHidden ? 'false' : 'true');
      });
      unitPopover.addEventListener('click', function (e) {
        e.stopPropagation();
      });
      document.addEventListener('click', function () {
        closeUnitPopover();
      });
    }

    document.querySelectorAll('[data-unit-kind][data-unit-value]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        U().setUnit(btn.getAttribute('data-unit-kind'), btn.getAttribute('data-unit-value'));
        rerenderAllForUnitChange();
      });
    });

    document.querySelectorAll('[data-unit-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        U().applyPreset(btn.getAttribute('data-unit-preset'));
        rerenderAllForUnitChange();
      });
    });

    // 淺色 / 深色主題切換
    var themeToggleBtn = document.getElementById('theme-toggle-btn');
    var mobileThemeBtn = document.getElementById('mobile-theme-toggle-btn');
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', function () {
        applyTheme(state.theme === 'light' ? 'dark' : 'light', true);
      });
    }
    if (mobileThemeBtn) {
      mobileThemeBtn.addEventListener('click', function () {
        applyTheme(state.theme === 'light' ? 'dark' : 'light', true);
      });
    }

    // 手機版漢堡選單抽屜
    var mobileMenuBtn = document.getElementById('mobile-menu-btn');
    var mobileDrawerClose = document.getElementById('mobile-drawer-close');
    var mobileBackdrop = document.getElementById('mobile-nav-backdrop');
    var mobileDuelBtn = document.getElementById('mobile-duel-btn');
    if (mobileMenuBtn) {
      mobileMenuBtn.addEventListener('click', openMobileDrawer);
    }
    if (mobileDrawerClose) {
      mobileDrawerClose.addEventListener('click', closeMobileDrawer);
    }
    if (mobileBackdrop) {
      mobileBackdrop.addEventListener('click', closeMobileDrawer);
    }
    if (mobileDuelBtn) {
      mobileDuelBtn.addEventListener('click', function () {
        closeMobileDrawer();
        scrollToSection('compare');
      });
    }

    // 互動式產地地圖縮放視角切換
    document.querySelectorAll('#map-zoom-controls [data-map-zoom]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextZoom = btn.getAttribute('data-map-zoom');
        if (nextZoom !== 'europe' && nextZoom !== 'asia-oceania') nextZoom = 'global';
        state.mapZoom = nextZoom;
        syncSegmentedButtons('#map-zoom-controls', 'data-map-zoom', state.mapZoom);
        renderOriginMapSection();
      });
    });

    // 偏好條件推薦引導面板
    var toggleFinderBtn = document.getElementById('toggle-finder-btn');
    var finderPanel = document.getElementById('car-finder-panel');
    if (toggleFinderBtn && finderPanel) {
      toggleFinderBtn.addEventListener('click', function () {
        state.finderOpen = !state.finderOpen;
        finderPanel.hidden = !state.finderOpen;
        toggleFinderBtn.setAttribute('aria-expanded', state.finderOpen ? 'true' : 'false');
        toggleFinderBtn.classList.toggle('is-selected', state.finderOpen);
        if (state.finderOpen) {
          renderCarFinder();
        }
      });
    }
    document.querySelectorAll('#finder-budget [data-finder-budget]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.finderBudget = btn.getAttribute('data-finder-budget');
        syncSegmentedButtons('#finder-budget', 'data-finder-budget', state.finderBudget);
        renderCarFinder();
      });
    });
    document.querySelectorAll('#finder-style [data-finder-style]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.finderStyle = btn.getAttribute('data-finder-style');
        syncSegmentedButtons('#finder-style', 'data-finder-style', state.finderStyle);
        renderCarFinder();
      });
    });
    document.querySelectorAll('#finder-powertrain [data-finder-pt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.finderPowertrain = btn.getAttribute('data-finder-pt');
        syncSegmentedButtons('#finder-powertrain', 'data-finder-pt', state.finderPowertrain);
        renderCarFinder();
      });
    });
    var finderResetBtn = document.getElementById('finder-reset-btn');
    if (finderResetBtn) {
      finderResetBtn.addEventListener('click', resetCarFinder);
    }

    // 車庫檢視頁籤切換（全部車庫 / 我的收藏清單）
    document.querySelectorAll('#garage-view-tabs [data-garage-view]').forEach(function (tabBtn) {
      tabBtn.addEventListener('click', function () {
        var view = tabBtn.getAttribute('data-garage-view');
        setGarageView(view);
        setActiveNav(view === 'favorites' ? 'favorites' : 'garage');
      });
    });

    var clearFavBtn = document.getElementById('clear-favorites-btn');
    if (clearFavBtn) {
      clearFavBtn.addEventListener('click', clearAllFavorites);
    }

    var compareFavsBtn = document.getElementById('compare-favorites-btn');
    if (compareFavsBtn) {
      compareFavsBtn.addEventListener('click', compareTopFavorites);
    }

    var shareFavsBtn = document.getElementById('share-favorites-btn');
    if (shareFavsBtn) {
      shareFavsBtn.addEventListener('click', function () {
        var shareUrl = buildFavoritesShareUrl();
        if (!shareUrl) {
          showToast('收藏清單目前為空，請先加入喜愛車款');
          return;
        }
        copyTextToClipboard(shareUrl, '已複製收藏清單分享連結，開啟網址即可瀏覽你的愛車');
      });
    }

    var headerDuelBtn = document.getElementById('header-duel-btn');
    if (headerDuelBtn) {
      headerDuelBtn.addEventListener('click', function () {
        scrollToSection('compare');
      });
    }

    // 洲別篩選
    document.querySelectorAll('#region-filters [data-region]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.region = btn.getAttribute('data-region');
        syncSegmentedButtons('#region-filters', 'data-region', state.region);
        renderGarage();
      });
    });

    // 動力形式篩選
    document.querySelectorAll('#powertrain-filters [data-powertrain]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.powertrain = btn.getAttribute('data-powertrain');
        syncSegmentedButtons('#powertrain-filters', 'data-powertrain', state.powertrain);
        renderGarage();
      });
    });

    // 世代篩選（全部 / 現代 / 經典）
    document.querySelectorAll('#era-filters [data-era]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.era = btn.getAttribute('data-era');
        syncSegmentedButtons('#era-filters', 'data-era', state.era);
        renderGarage();
      });
    });

    // 品牌分類與品牌篩選
    document.querySelectorAll('#brand-category-filters [data-brand-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.brandCategory = btn.getAttribute('data-brand-cat');
        syncSegmentedButtons('#brand-category-filters', 'data-brand-cat', state.brandCategory);
        renderGarage();
      });
    });

    var brandSelect = document.getElementById('brand-select');
    if (brandSelect) {
      brandSelect.addEventListener('change', function () {
        state.brandName = brandSelect.value || 'all';
        renderGarage();
      });
    }

    // 搜尋與排序
    var searchInput = document.getElementById('car-search');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.search = searchInput.value;
        renderGarage();
      });
    }

    var sortSelect = document.getElementById('car-sort');
    if (sortSelect) {
      sortSelect.addEventListener('change', function () {
        state.garageSort = sortSelect.value;
        renderGarage();
      });
    }

    // 對決席位選擇（支援最多 4 輛）
    [0, 1, 2, 3].forEach(function (slotIdx) {
      var selectEl = document.getElementById('slot-' + slotIdx);
      if (!selectEl) return;
      selectEl.addEventListener('change', function () {
        var val = selectEl.value;
        if (!val && slotIdx >= 2) {
          var removedIds = state.compareIds.slice();
          removedIds.splice(slotIdx, 1);
          state.compareIds = removedIds.filter(Boolean);
        } else if (val) {
          var nextIds = state.compareIds.slice();
          nextIds[slotIdx] = val;
          // 去除重複 ID 保持席位明確
          state.compareIds = nextIds.filter(function (id, idx, arr) {
            return id && arr.indexOf(id) === idx;
          });
        }
        if (state.compareIds.length < 2) {
          var fallbackCar = cars.find(function (c) {
            return c.id !== state.compareIds[0];
          });
          if (fallbackCar) state.compareIds.push(fallbackCar.id);
        }
        saveCompareIds();
        updateDuelCountUI();
        renderGarage();
        renderCompareDashboard();
      });
    });

    // 經典對決預設組合
    document.querySelectorAll('#preset-matchups [data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ids = btn.getAttribute('data-preset').split(',').filter(Boolean);
        if (ids.length >= 2) {
          state.compareIds = ids.slice(0, MAX_COMPARE);
          saveCompareIds();
          updateDuelCountUI();
          renderGarage();
          renderCompareDashboard();
        }
      });
    });

    // 排行榜多維篩選（地區 / 動力 / 世代 / 品牌分類 / 品牌）
    document.querySelectorAll('#lb-region-filters [data-lb-region]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.lbRegion = btn.getAttribute('data-lb-region');
        syncSegmentedButtons('#lb-region-filters', 'data-lb-region', state.lbRegion);
        renderLeaderboard();
      });
    });
    document.querySelectorAll('#lb-powertrain-filters [data-lb-powertrain]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.lbPowertrain = btn.getAttribute('data-lb-powertrain');
        syncSegmentedButtons('#lb-powertrain-filters', 'data-lb-powertrain', state.lbPowertrain);
        renderLeaderboard();
      });
    });
    document.querySelectorAll('#lb-era-filters [data-lb-era]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.lbEra = btn.getAttribute('data-lb-era');
        syncSegmentedButtons('#lb-era-filters', 'data-lb-era', state.lbEra);
        renderLeaderboard();
      });
    });
    document.querySelectorAll('#lb-brand-category-filters [data-lb-brand-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.lbBrandCategory = btn.getAttribute('data-lb-brand-cat');
        syncSegmentedButtons('#lb-brand-category-filters', 'data-lb-brand-cat', state.lbBrandCategory);
        renderLeaderboard();
      });
    });
    var lbBrandSelect = document.getElementById('lb-brand-select');
    if (lbBrandSelect) {
      lbBrandSelect.addEventListener('change', function () {
        state.lbBrandName = lbBrandSelect.value || 'all';
        renderLeaderboard();
      });
    }
    var lbResetBtn = document.getElementById('lb-reset-filters');
    if (lbResetBtn) {
      lbResetBtn.addEventListener('click', resetLeaderboardFilters);
    }

    // 排行榜欄位排序
    document.querySelectorAll('.sort-th').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-sort-key');
        if (state.tableSortKey === key) {
          state.tableSortDir = state.tableSortDir === 'desc' ? 'asc' : 'desc';
        } else {
          state.tableSortKey = key;
          state.tableSortDir =
            key === 'accelZeroToHundred' ||
            key === 'quarterMileSec' ||
            key === 'priceUsdK' ||
            key === 'nurburgringSeconds'
              ? 'asc'
              : 'desc';
        }
        renderLeaderboard();
      });
    });

    // 散佈圖自訂試算車款疊加開關、快速組合、座標軸與動力篩選
    var scatterToggle = document.getElementById('scatter-include-custom');
    if (scatterToggle) {
      scatterToggle.checked = state.scatterIncludeCustom;
      scatterToggle.addEventListener('change', function () {
        state.scatterIncludeCustom = Boolean(scatterToggle.checked);
        renderScatterSection();
      });
    }

    var scatterXSelect = document.getElementById('scatter-x-axis');
    var scatterYSelect = document.getElementById('scatter-y-axis');
    if (scatterXSelect) {
      scatterXSelect.value = state.scatterXAxis;
      scatterXSelect.addEventListener('change', function () {
        state.scatterXAxis = scatterXSelect.value;
        renderScatterSection();
      });
    }

    if (scatterYSelect) {
      scatterYSelect.value = state.scatterYAxis;
      scatterYSelect.addEventListener('change', function () {
        state.scatterYAxis = scatterYSelect.value;
        renderScatterSection();
      });
    }

    document.querySelectorAll('#scatter-presets [data-scatter-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pair = (btn.getAttribute('data-scatter-preset') || '').split(',');
        if (pair.length === 2) {
          state.scatterXAxis = pair[0];
          state.scatterYAxis = pair[1];
          if (scatterXSelect) scatterXSelect.value = state.scatterXAxis;
          if (scatterYSelect) scatterYSelect.value = state.scatterYAxis;
          renderScatterSection();
        }
      });
    });

    document.querySelectorAll('#scatter-pt-filters [data-scatter-pt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.scatterPtFilter = btn.getAttribute('data-scatter-pt');
        syncSegmentedButtons('#scatter-pt-filters', 'data-scatter-pt', state.scatterPtFilter);
        renderScatterSection();
      });
    });

    // CSV 匯出
    var exportBtn = document.getElementById('export-csv-btn');
    if (exportBtn) {
      exportBtn.addEventListener('click', exportLeaderboardCsv);
    }

    // 最近瀏覽紀錄清除
    var recentClearBtn = document.getElementById('recent-clear-btn');
    if (recentClearBtn) {
      recentClearBtn.addEventListener('click', function () {
        state.recentIds = [];
        saveRecentCarIds();
        renderRecentViewedBar();
        showToast('已清除最近瀏覽紀錄');
      });
    }

    // 跨國統計指標切換
    document.querySelectorAll('#insights-metric-controls [data-insights-metric]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.insightsMetric = btn.getAttribute('data-insights-metric');
        syncSegmentedButtons('#insights-metric-controls', 'data-insights-metric', state.insightsMetric);
        renderInsightsSection();
      });
    });

    // 對決組合網址分享
    var shareDuelBtn = document.getElementById('share-duel-btn');
    if (shareDuelBtn) {
      shareDuelBtn.addEventListener('click', function () {
        var shareUrl = buildDuelShareUrl();
        if (!shareUrl) {
          showToast('目前席位包含本機自訂清單，請先選取標準車款');
          return;
        }
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(shareUrl).then(
            function () {
              showToast('已複製對決分享連結，開啟網址即可重現目前對決');
            },
            function () {
              fallbackCopy(shareUrl, '已複製對決分享連結');
              showToast('已複製對決分享連結');
            }
          );
        } else {
          fallbackCopy(shareUrl, '已複製對決分享連結');
          showToast('已複製對決分享連結');
        }
      });
    }

    // 對決 PNG 圖卡匯出
    var exportDuelPngBtn = document.getElementById('export-duel-png-btn');
    if (exportDuelPngBtn) {
      exportDuelPngBtn.addEventListener('click', function () {
        if (!window.CarExport || typeof window.CarExport.exportDuelCard !== 'function') {
          showToast('圖卡匯出模組尚未就緒，請稍後再試');
          return;
        }
        var selectedCars = state.compareIds
          .map(function (id) {
            return getCarById(id);
          })
          .filter(Boolean);
        var originalLabel = exportDuelPngBtn.textContent;
        exportDuelPngBtn.disabled = true;
        exportDuelPngBtn.textContent = '產生圖卡中…';
        window.CarExport.exportDuelCard(selectedCars).then(
          function () {
            showToast('已匯出性能對決圖卡 PNG');
          },
          function () {
            showToast('對決圖卡匯出失敗，請重試');
          }
        ).then(function () {
          exportDuelPngBtn.disabled = false;
          exportDuelPngBtn.textContent = originalLabel;
        });
      });
    }

    // 彈窗關閉
    var modal = document.getElementById('car-modal');
    var modalCloseBtn = document.getElementById('modal-close-btn');
    if (modalCloseBtn) {
      modalCloseBtn.addEventListener('click', closeCarModal);
    }
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeCarModal();
      });
    }

    // 快捷鍵說明彈窗
    var shortcutsBtn = document.getElementById('shortcuts-btn');
    var shortcutsModal = document.getElementById('shortcuts-modal');
    var shortcutsCloseBtn = document.getElementById('shortcuts-close-btn');
    if (shortcutsBtn) {
      shortcutsBtn.addEventListener('click', openShortcutsModal);
    }
    if (shortcutsCloseBtn) {
      shortcutsCloseBtn.addEventListener('click', closeShortcutsModal);
    }
    if (shortcutsModal) {
      shortcutsModal.addEventListener('click', function (e) {
        if (e.target === shortcutsModal) closeShortcutsModal();
      });
    }

    // 品牌專頁彈窗
    var brandModal = document.getElementById('brand-modal');
    var brandModalCloseBtn = document.getElementById('brand-modal-close-btn');
    if (brandModalCloseBtn) {
      brandModalCloseBtn.addEventListener('click', function () {
        closeBrandModal(false);
      });
    }
    if (brandModal) {
      brandModal.addEventListener('click', function (e) {
        if (e.target === brandModal) closeBrandModal(false);
      });
    }

    // 篩選網址複製與快速清除
    var shareFilterBtn = document.getElementById('share-filter-btn');
    if (shareFilterBtn) {
      shareFilterBtn.addEventListener('click', function () {
        copyTextToClipboard(buildGarageFilterShareUrl(), '已複製目前車庫篩選連結');
      });
    }
    var quickResetBtn = document.getElementById('garage-quick-reset-btn');
    if (quickResetBtn) {
      quickResetBtn.addEventListener('click', function () {
        setGarageView('all');
        resetGarageFilters();
        showToast('已清除全部車庫篩選條件');
      });
    }

    // 品牌總覽索引牆事件
    document.querySelectorAll('#brand-dir-cat-filters [data-bdir-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.brandDirCat = btn.getAttribute('data-bdir-cat');
        syncSegmentedButtons('#brand-dir-cat-filters', 'data-bdir-cat', state.brandDirCat);
        renderBrandDirectory();
      });
    });
    var bdirSearch = document.getElementById('brand-dir-search');
    if (bdirSearch) {
      bdirSearch.addEventListener('input', function () {
        state.brandDirSearch = bdirSearch.value;
        renderBrandDirectory();
      });
    }
    var bdirSort = document.getElementById('brand-dir-sort');
    if (bdirSort) {
      bdirSort.addEventListener('change', function () {
        state.brandDirSort = bdirSort.value;
        renderBrandDirectory();
      });
    }

    // 性能二選一問答模式切換
    document.querySelectorAll('#quiz-mode-controls [data-quiz-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.quizMode = btn.getAttribute('data-quiz-mode');
        syncSegmentedButtons('#quiz-mode-controls', 'data-quiz-mode', state.quizMode);
        generateQuizRound();
        renderQuizArena(false);
      });
    });

    // 全站快速搜尋觸發與操作
    var qsOpenBtn = document.getElementById('quick-search-open-btn');
    var qsModal = document.getElementById('quick-search-modal');
    var qsCloseBtn = document.getElementById('quick-search-close-btn');
    var qsInput = document.getElementById('quick-search-input');
    if (qsOpenBtn) {
      qsOpenBtn.addEventListener('click', openQuickSearchModal);
    }
    if (qsCloseBtn) {
      qsCloseBtn.addEventListener('click', function () { closeQuickSearchModal(false); });
    }
    if (qsModal) {
      qsModal.addEventListener('click', function (e) {
        if (e.target === qsModal) closeQuickSearchModal(false);
      });
    }
    if (qsInput) {
      qsInput.addEventListener('input', function () {
        state.qsActiveIndex = 0;
        renderQuickSearchResults();
      });
      qsInput.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (state.qsItems.length) {
            state.qsActiveIndex = (state.qsActiveIndex + 1) % state.qsItems.length;
            renderQuickSearchResults();
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (state.qsItems.length) {
            state.qsActiveIndex = (state.qsActiveIndex - 1 + state.qsItems.length) % state.qsItems.length;
            renderQuickSearchResults();
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (state.qsItems.length) {
            executeQuickSearchItem(state.qsItems[state.qsActiveIndex]);
          }
        }
      });
    }

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        var qm = document.getElementById('quick-search-modal');
        if (qm && !qm.hidden) closeQuickSearchModal(false);
        else openQuickSearchModal();
        return;
      }

      if (e.key === 'Escape') {
        closeUnitPopover();
        closeMobileDrawer();
        closeQuickSearchModal(false);
        closeCarModal();
        closeBrandModal(false);
        closeShortcutsModal();
        return;
      }

      var target = e.target;
      var tag = target && target.tagName ? target.tagName.toUpperCase() : '';
      var isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (target && target.isContentEditable);
      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      var carModalOpen = document.getElementById('car-modal');
      var isModalOpen = Boolean(carModalOpen && !carModalOpen.hidden && state.activeModalCarId);
      var isModalTabFocused = target && target.classList && target.classList.contains('modal-tab-btn');
      if (isModalOpen && !isModalTabFocused && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        stepModalCar(e.key === 'ArrowRight' ? 1 : -1);
        return;
      }
      if (isModalOpen && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        syncModalFavoriteAction(state.activeModalCarId);
        return;
      }
      if (isModalOpen && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        syncModalDuelAction(state.activeModalCarId);
        return;
      }

      // Quiz 1 / 2 / Enter 快捷鍵（無彈窗開啟時）
      var anyModalOpen = isModalOpen ||
        (document.getElementById('brand-modal') && !document.getElementById('brand-modal').hidden) ||
        (document.getElementById('shortcuts-modal') && !document.getElementById('shortcuts-modal').hidden) ||
        (document.getElementById('quick-search-modal') && !document.getElementById('quick-search-modal').hidden);
      if (!anyModalOpen && state.quizRound) {
        if (!state.quizAnswered && (e.key === '1' || e.key === '2')) {
          var qSection = document.getElementById('quiz');
          if (qSection) {
            var qRect = qSection.getBoundingClientRect();
            if (qRect.top < window.innerHeight && qRect.bottom > 0) {
              answerQuiz(e.key === '1' ? state.quizRound.carA.id : state.quizRound.carB.id);
              return;
            }
          }
        }
      }

      if (e.key === '/') {
        e.preventDefault();
        openQuickSearchModal();
      } else if (e.key === 't' || e.key === 'T') {
        var nextTheme = state.theme === 'light' ? 'dark' : 'light';
        applyTheme(nextTheme, true);
        showToast(nextTheme === 'light' ? '已切換為淺色主題' : '已切換為深色主題');
      } else if (e.key === '?') {
        e.preventDefault();
        var sm = document.getElementById('shortcuts-modal');
        if (sm && !sm.hidden) {
          closeShortcutsModal();
        } else {
          openShortcutsModal();
        }
      }
    });

    bindCustomSimulatorEvents();
  }

  /* ========================================================================
     自訂車款試算表單與即時雷達圖
     ======================================================================== */

  function populateCustomSimBenchmarkSelect() {
    var select = document.getElementById('sim-benchmark');
    if (!select) return;
    select.innerHTML = '';

    var noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = '不疊加對照（僅顯示自訂車款）';
    select.appendChild(noneOpt);

    cars.forEach(function (car) {
      var opt = document.createElement('option');
      opt.value = car.id;
      opt.textContent = car.country + ' — ' + car.brand + ' ' + car.model;
      select.appendChild(opt);
    });

    select.value = state.customSim.benchmarkId || '';
  }

  function showSimStatus(message, isError) {
    var msgEl = document.getElementById('sim-status-msg');
    if (!msgEl) return;
    msgEl.textContent = message;
    msgEl.classList.toggle('is-error', Boolean(isError));
    if (state.statusTimerId) {
      window.clearTimeout(state.statusTimerId);
    }
    state.statusTimerId = window.setTimeout(function () {
      msgEl.textContent = '';
      msgEl.classList.remove('is-error');
    }, 3600);
  }

  function copyTextToClipboard(text, okMsg) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(
        function () {
          showSimStatus(okMsg, false);
        },
        function () {
          fallbackCopy(text, okMsg);
        }
      );
      return;
    }
    fallbackCopy(text, okMsg);
  }

  function fallbackCopy(text, okMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'readonly');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showSimStatus(okMsg, false);
    } catch (_err) {
      showSimStatus('無法自動複製，請手動複製網址列連結', true);
    }
    document.body.removeChild(ta);
  }

  function buildShareUrl(sim) {
    var base = window.location.href.split('#')[0].split('?')[0];
    var params = new URLSearchParams();
    params.set('n', (sim.name || '').trim() || '自訂性能概念車');
    params.set('hp', String(Math.round(sim.horsepower)));
    params.set('w', String(Math.round(sim.curbWeight)));
    params.set('pt', sim.powertrainType || 'ice');
    params.set('dt', sim.drivetrainType || 'rwd');
    params.set('ae', sim.aeroPreset || 'sport');
    if (sim.benchmarkId) params.set('bm', sim.benchmarkId);
    return base + '?' + params.toString() + '#custom-simulator';
  }

  function hydrateCustomSimFromUrl() {
    if (!window.location.search) return;
    try {
      var params = new URLSearchParams(window.location.search);
      if (!params.has('hp') && !params.has('w') && !params.has('n')) return;
      var loaded = normalizeSimData({
        name: params.get('n') || undefined,
        horsepower: params.get('hp'),
        curbWeight: params.get('w'),
        powertrainType: params.get('pt'),
        drivetrainType: params.get('dt'),
        aeroPreset: params.get('ae'),
        benchmarkId: params.get('bm') || ''
      });
      state.customSim = loaded;
      state.activeSimBuildId = null;
      saveCustomSim();

      var banner = document.getElementById('sim-share-banner');
      var bannerText = document.getElementById('sim-share-banner-text');
      if (banner && bannerText) {
        bannerText.textContent =
          '已從分享連結載入「' +
          loaded.name +
          '」(' +
          U().formatPower(loaded.horsepower) +
          ' · ' +
          U().formatWeight(loaded.curbWeight) +
          ')';
        banner.hidden = false;
      }
    } catch (_err) {
      // 忽略無效網址參數
    }
  }

  function saveCurrentCustomBuild() {
    var name = (state.customSim.name || '').trim() || '自訂性能概念車';
    var entry = normalizeSimData(state.customSim);
    entry.name = name;
    entry.updatedAt = Date.now();

    if (state.activeSimBuildId) {
      var idx = state.savedBuilds.findIndex(function (b) {
        return b.id === state.activeSimBuildId;
      });
      if (idx !== -1 && state.savedBuilds[idx].name === name) {
        entry.id = state.activeSimBuildId;
        state.savedBuilds[idx] = entry;
        saveSavedBuilds();
        renderSavedBuildsList();
        populateCompareSelectors();
        if (state.compareIds.indexOf(SAVED_PREFIX + entry.id) !== -1) {
          renderCompareDashboard();
        }
        showSimStatus('已更新清單中的「' + name + '」', false);
        return;
      }
    }

    entry.id = 'b_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    state.savedBuilds.unshift(entry);
    if (state.savedBuilds.length > 20) state.savedBuilds.length = 20;
    state.activeSimBuildId = entry.id;
    saveSavedBuilds();
    renderSavedBuildsList();
    populateCompareSelectors();
    showSimStatus('已儲存「' + name + '」至瀏覽器本機清單', false);
  }

  function loadBuildIntoSimulator(buildId) {
    var found = state.savedBuilds.find(function (b) {
      return b.id === buildId;
    });
    if (!found) return;
    state.customSim = normalizeSimData(found);
    state.activeSimBuildId = found.id;
    saveCustomSim();
    syncCustomSimInputsFromState();
    renderCustomSimulator();
    renderSavedBuildsList();
    showSimStatus('已載入「' + found.name + '」', false);
  }

  function deleteSavedBuild(buildId) {
    var found = state.savedBuilds.find(function (b) {
      return b.id === buildId;
    });
    state.savedBuilds = state.savedBuilds.filter(function (b) {
      return b.id !== buildId;
    });
    if (state.activeSimBuildId === buildId) state.activeSimBuildId = null;

    var compareKey = SAVED_PREFIX + buildId;
    var removedCompare = false;
    state.compareIds = state.compareIds.filter(function (id) {
      if (id === compareKey) {
        removedCompare = true;
        return false;
      }
      return true;
    });
    if (removedCompare && state.compareIds.length < 2) {
      state.compareIds = ['germany', 'italy'];
      saveCompareIds();
    }

    saveSavedBuilds();
    updateDuelCountUI();
    renderSavedBuildsList();
    renderCompareDashboard();
    if (found) {
      showSimStatus('已刪除「' + found.name + '」', false);
    }
  }

  function sendBuildToCompare(buildId) {
    var key = SAVED_PREFIX + buildId;
    if (state.compareIds.indexOf(key) === -1) {
      if (state.compareIds.length < MAX_COMPARE) {
        state.compareIds.push(key);
      } else {
        state.compareIds[MAX_COMPARE - 1] = key;
      }
      saveCompareIds();
      updateDuelCountUI();
    }
    renderCompareDashboard();
    scrollToSection('compare');
  }

  function renderSavedBuildsList() {
    var countEl = document.getElementById('sim-saved-count');
    var listEl = document.getElementById('sim-saved-list');
    if (countEl) countEl.textContent = '(' + state.savedBuilds.length + ')';
    if (!listEl) return;

    listEl.innerHTML = '';
    if (state.savedBuilds.length === 0) {
      listEl.innerHTML =
        '<p class="panel-note sim-saved-empty">目前尚未儲存任何自訂車款，調整參數後點擊「儲存至清單」即可保留多組設定。</p>';
      return;
    }

    var u = U();
    var ptMap = { ice: '純燃油', hybrid: '油電混合', ev: '純電動' };

    state.savedBuilds.forEach(function (build) {
      var obj = buildCustomCarObject(build, SAVED_PREFIX + build.id);
      var item = document.createElement('div');
      item.className =
        'sim-saved-item' + (state.activeSimBuildId === build.id ? ' is-active' : '');

      var info = document.createElement('div');
      info.className = 'sim-saved-info';
      info.innerHTML =
        '<strong class="sim-saved-name">' +
        escapeHtml(build.name) +
        '</strong>' +
        '<span class="sim-saved-meta tabular-nums">' +
        (ptMap[build.powertrainType] || '純燃油') +
        ' · ' +
        u.formatPower(build.horsepower) +
        ' · ' +
        u.formatWeight(build.curbWeight) +
        ' · ' +
        u.getZeroToHundredLabel() +
        ' ' +
        u.formatAccel(obj.accelZeroToHundred) +
        '</span>';

      var actions = document.createElement('div');
      actions.className = 'sim-saved-actions';

      var loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'wt-preset-btn';
      loadBtn.textContent = '載入';
      loadBtn.addEventListener('click', function () {
        loadBuildIntoSimulator(build.id);
      });

      var compareBtn = document.createElement('button');
      compareBtn.type = 'button';
      compareBtn.className = 'wt-preset-btn';
      compareBtn.textContent = '送入對決';
      compareBtn.addEventListener('click', function () {
        sendBuildToCompare(build.id);
      });

      var shareBtn = document.createElement('button');
      shareBtn.type = 'button';
      shareBtn.className = 'wt-preset-btn';
      shareBtn.textContent = '複製連結';
      shareBtn.addEventListener('click', function () {
        copyTextToClipboard(
          buildShareUrl(build),
          '已複製「' + build.name + '」的分享連結'
        );
      });

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'wt-preset-btn sim-del-btn';
      delBtn.textContent = '刪除';
      delBtn.addEventListener('click', function () {
        deleteSavedBuild(build.id);
      });

      actions.appendChild(loadBtn);
      actions.appendChild(compareBtn);
      actions.appendChild(shareBtn);
      actions.appendChild(delBtn);

      item.appendChild(info);
      item.appendChild(actions);
      listEl.appendChild(item);
    });
  }

  function syncCustomSimInputsFromState() {
    var u = U();
    var sim = state.customSim;
    var nameEl = document.getElementById('sim-name');
    var hpLabelEl = document.getElementById('sim-hp-label');
    var weightLabelEl = document.getElementById('sim-weight-label');
    var hpEl = document.getElementById('sim-hp');
    var hpRangeEl = document.getElementById('sim-hp-range');
    var weightEl = document.getElementById('sim-weight');
    var weightRangeEl = document.getElementById('sim-weight-range');
    var ptEl = document.getElementById('sim-powertrain');
    var dtEl = document.getElementById('sim-drivetrain');
    var aeroEl = document.getElementById('sim-aero');
    var benchEl = document.getElementById('sim-benchmark');

    var minHpDisp = u.convertPower(120);
    var maxHpDisp = u.convertPower(2500);
    var curHpDisp = u.convertPower(sim.horsepower);
    var minWDisp = u.convertWeight(700);
    var maxWDisp = u.convertWeight(2800);
    var curWDisp = u.convertWeight(sim.curbWeight);

    if (hpLabelEl) hpLabelEl.textContent = '最大馬力 (' + u.getPowerUnitLabel() + ')';
    if (weightLabelEl) weightLabelEl.textContent = '整備車重 (' + u.getWeightUnitLabel() + ')';

    if (nameEl) nameEl.value = sim.name;
    [hpEl, hpRangeEl].forEach(function (el) {
      if (!el) return;
      el.min = String(minHpDisp);
      el.max = String(maxHpDisp);
      el.step = '5';
      el.value = String(curHpDisp);
    });
    [weightEl, weightRangeEl].forEach(function (el) {
      if (!el) return;
      el.min = String(minWDisp);
      el.max = String(maxWDisp);
      el.step = '10';
      el.value = String(curWDisp);
    });
    if (ptEl) ptEl.value = sim.powertrainType;
    if (dtEl) dtEl.value = sim.drivetrainType;
    if (aeroEl) aeroEl.value = sim.aeroPreset;
    if (benchEl) benchEl.value = sim.benchmarkId || '';
  }

  function renderCustomSimulator() {
    var u = U();
    var customCar = buildCustomCarObject(state.customSim, CUSTOM_CAR_ID);
    var hpReadout = document.getElementById('sim-hp-readout');
    var weightReadout = document.getElementById('sim-weight-readout');
    var kpiGrid = document.getElementById('sim-kpi-grid');
    var radarContainer = document.getElementById('sim-radar-container');
    var radarLegend = document.getElementById('sim-radar-legend');

    if (hpReadout) {
      hpReadout.textContent = u.formatPower(customCar.horsepower);
    }
    if (weightReadout) {
      weightReadout.textContent = u.formatWeight(customCar.curbWeight);
    }

    if (kpiGrid) {
      kpiGrid.innerHTML =
        '<div class="sim-kpi-cell">' +
        '<span class="telemetry-label">馬力重量比</span>' +
        '<strong class="telemetry-value tabular-nums">' +
        u.formatPowerToWeight(customCar.powerToWeight) +
        '</strong>' +
        '</div>' +
        '<div class="sim-kpi-cell">' +
        '<span class="telemetry-label">預估 ' +
        u.getZeroToHundredLabel() +
        '</span>' +
        '<strong class="telemetry-value tabular-nums">' +
        u.formatAccel(customCar.accelZeroToHundred) +
        '</strong>' +
        '</div>' +
        '<div class="sim-kpi-cell">' +
        '<span class="telemetry-label">預估最高極速</span>' +
        '<strong class="telemetry-value tabular-nums">' +
        u.formatSpeed(customCar.topSpeed) +
        '</strong>' +
        '</div>' +
        '<div class="sim-kpi-cell">' +
        '<span class="telemetry-label">綜合雷達評級</span>' +
        '<strong class="telemetry-value tabular-nums sim-score-accent">' +
        customCar.overallScore +
        ' / 100</strong>' +
        '</div>';
    }

    var chartCars = [customCar];
    if (state.customSim.benchmarkId) {
      var benchCar = cars.find(function (c) {
        return c.id === state.customSim.benchmarkId;
      });
      if (benchCar) chartCars.push(benchCar);
    }

    if (window.CarCharts && radarContainer && radarLegend) {
      window.CarCharts.renderRadarChart(radarContainer, radarLegend, chartCars);
    }

    if (state.compareIds.indexOf(CUSTOM_CAR_ID) !== -1) {
      renderCompareDashboard();
    } else {
      populateCompareSelectors();
    }

    if (state.scatterIncludeCustom) {
      renderScatterSection();
    }
  }

  function bindCustomSimulatorEvents() {
    var nameEl = document.getElementById('sim-name');
    var hpEl = document.getElementById('sim-hp');
    var hpRangeEl = document.getElementById('sim-hp-range');
    var weightEl = document.getElementById('sim-weight');
    var weightRangeEl = document.getElementById('sim-weight-range');
    var ptEl = document.getElementById('sim-powertrain');
    var dtEl = document.getElementById('sim-drivetrain');
    var aeroEl = document.getElementById('sim-aero');
    var benchEl = document.getElementById('sim-benchmark');
    var sendBtn = document.getElementById('sim-send-compare-btn');
    var saveBtn = document.getElementById('sim-save-build-btn');
    var shareBtn = document.getElementById('sim-share-btn');
    var resetBtn = document.getElementById('sim-reset-btn');
    var shareDismissBtn = document.getElementById('sim-share-dismiss');
    var jumpBtn = document.getElementById('jump-custom-sim-btn');

    if (jumpBtn) {
      jumpBtn.addEventListener('click', function (e) {
        e.preventDefault();
        var simTarget = document.getElementById('custom-simulator');
        if (simTarget) {
          simTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    if (shareDismissBtn) {
      shareDismissBtn.addEventListener('click', function () {
        var banner = document.getElementById('sim-share-banner');
        if (banner) banner.hidden = true;
      });
    }

    if (nameEl) {
      nameEl.addEventListener('input', function () {
        state.customSim.name = nameEl.value.slice(0, 40);
        saveCustomSim();
        renderCustomSimulator();
      });
    }

    if (hpEl) {
      hpEl.addEventListener('input', function () {
        var parsed = parseFloat(hpEl.value);
        if (!isNaN(parsed) && parsed > 0) {
          state.customSim.horsepower = clampNum(U().convertPowerFromInput(parsed), 120, 2500);
          if (hpRangeEl) hpRangeEl.value = String(U().convertPower(state.customSim.horsepower));
          saveCustomSim();
          renderCustomSimulator();
        }
      });
      hpEl.addEventListener('blur', function () {
        hpEl.value = String(U().convertPower(state.customSim.horsepower));
      });
    }

    if (hpRangeEl) {
      hpRangeEl.addEventListener('input', function () {
        var val = Number(hpRangeEl.value);
        state.customSim.horsepower = clampNum(U().convertPowerFromInput(val), 120, 2500);
        if (hpEl) hpEl.value = String(U().convertPower(state.customSim.horsepower));
        saveCustomSim();
        renderCustomSimulator();
      });
    }

    if (weightEl) {
      weightEl.addEventListener('input', function () {
        var parsed = parseFloat(weightEl.value);
        if (!isNaN(parsed) && parsed > 0) {
          state.customSim.curbWeight = clampNum(U().convertWeightFromInput(parsed), 700, 2800);
          if (weightRangeEl) weightRangeEl.value = String(U().convertWeight(state.customSim.curbWeight));
          saveCustomSim();
          renderCustomSimulator();
        }
      });
      weightEl.addEventListener('blur', function () {
        weightEl.value = String(U().convertWeight(state.customSim.curbWeight));
      });
    }

    if (weightRangeEl) {
      weightRangeEl.addEventListener('input', function () {
        var val = Number(weightRangeEl.value);
        state.customSim.curbWeight = clampNum(U().convertWeightFromInput(val), 700, 2800);
        if (weightEl) weightEl.value = String(U().convertWeight(state.customSim.curbWeight));
        saveCustomSim();
        renderCustomSimulator();
      });
    }

    if (ptEl) {
      ptEl.addEventListener('change', function () {
        state.customSim.powertrainType = ptEl.value;
        saveCustomSim();
        renderCustomSimulator();
      });
    }

    if (dtEl) {
      dtEl.addEventListener('change', function () {
        state.customSim.drivetrainType = dtEl.value;
        saveCustomSim();
        renderCustomSimulator();
      });
    }

    if (aeroEl) {
      aeroEl.addEventListener('change', function () {
        state.customSim.aeroPreset = aeroEl.value;
        saveCustomSim();
        renderCustomSimulator();
      });
    }

    if (benchEl) {
      benchEl.addEventListener('change', function () {
        state.customSim.benchmarkId = benchEl.value;
        saveCustomSim();
        renderCustomSimulator();
      });
    }

    if (sendBtn) {
      sendBtn.addEventListener('click', function () {
        if (state.compareIds.indexOf(CUSTOM_CAR_ID) === -1) {
          if (state.compareIds.length < MAX_COMPARE) {
            state.compareIds.push(CUSTOM_CAR_ID);
          } else {
            state.compareIds[MAX_COMPARE - 1] = CUSTOM_CAR_ID;
          }
          saveCompareIds();
          updateDuelCountUI();
        }
        renderCompareDashboard();
        scrollToSection('compare');
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', saveCurrentCustomBuild);
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        copyTextToClipboard(
          buildShareUrl(state.customSim),
          '已複製分享連結，貼上網址即可重現目前設定'
        );
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.customSim = getDefaultCustomSim();
        state.activeSimBuildId = null;
        saveCustomSim();
        syncCustomSimInputsFromState();
        renderCustomSimulator();
        renderSavedBuildsList();
        showSimStatus('已重設為預設概念車參數', false);
      });
    }
  }

  function init() {
    syncThemeButtonsUI();
    syncUnitControlsUI();
    hydrateCustomSimFromUrl();
    hydrateDuelFromUrl();
    hydrateFavoritesFromUrl();
    renderHeroCountryTabs();
    renderHeroKpiStrip();
    renderHeroShowcase();
    renderOriginMapSection();
    updateDuelCountUI();
    populateBrandSelects();
    hydrateGarageFiltersFromUrl();
    renderRecentViewedBar();
    renderGarage();
    renderCarFinder();
    populateCustomSimBenchmarkSelect();
    syncCustomSimInputsFromState();
    renderCustomSimulator();
    renderSavedBuildsList();
    renderCompareDashboard();
    renderInsightsSection();
    renderBrandDirectory();
    renderQuizArena(true);
    renderScatterSection();
    renderLeaderboard();
    bindEvents();
    setupNavigationObserver();
    setupScrollUtilities();
    setupCarModalSwipe();

    if (window.location.hash) {
      var hashId = window.location.hash.replace('#', '');
      if (hashId === 'favorites') {
        setGarageView('favorites');
        setActiveNav('favorites');
      } else if (hashId === 'custom-simulator') {
        setActiveNav('garage');
        var simEl = document.getElementById('custom-simulator');
        if (simEl) simEl.scrollIntoView({ behavior: 'auto', block: 'start' });
      } else if (document.getElementById(hashId)) {
        setActiveNav(hashId);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
