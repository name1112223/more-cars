/* 全球汽車性能圖鑑 — 純原生 JavaScript SPA 控制器 */
(function () {
  'use strict';

  var STORAGE_KEY = 'global_car_duel_ids_v1';
  var FAVORITES_STORAGE_KEY = 'global_car_favorites_v1';
  var CUSTOM_SIM_STORAGE_KEY = 'global_car_custom_sim_v1';
  var SAVED_BUILDS_STORAGE_KEY = 'global_car_saved_builds_v1';
  var THEME_STORAGE_KEY = 'global_car_theme_v1';
  var RECENT_STORAGE_KEY = 'global_car_recent_v1';
  var CAR_NOTES_STORAGE_KEY = 'global_car_notes_v1';
  var PRESET_CAR_TAGS = ['必收清單', '賽道玩具', '夢想日常', '經典傳奇', '性價首選', '未來關注'];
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
      getCurrencyUnitLabel: function () { return 'USD'; },
      getCurrencyUnitHeaderLabel: function () { return '萬USD'; },
      getZeroToHundredLabel: function () { return '0–100 km/h'; },
      getZeroToTwoHundredLabel: function () { return '0–200 km/h'; },
      getSummaryBadgeText: function () { return 'PS · km/h · kg · USD'; },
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
      formatAccel: function (v) { return Number(v).toFixed(2).replace(/0$/, '') + ' 秒'; },
      formatPrice: function (v) {
        if (typeof v !== 'number' || !isFinite(v)) return '—';
        return '$' + (v / 10).toFixed(v >= 1000 ? 0 : 1) + ' 萬 USD';
      },
      formatPriceCompact: function (v) {
        if (typeof v !== 'number' || !isFinite(v)) return '—';
        return '$' + (v / 10).toFixed(v >= 1000 ? 0 : 1) + ' 萬';
      },
      formatPriceRange: function (minV, maxV) {
        if (typeof minV !== 'number' || !isFinite(minV)) return '—';
        if (typeof maxV !== 'number' || !isFinite(maxV) || minV === maxV) return '$' + (minV / 10).toFixed(minV >= 1000 ? 0 : 1) + ' 萬 USD';
        return '$' + (minV / 10).toFixed(minV >= 1000 ? 0 : 1) + ' 萬–$' + (maxV / 10).toFixed(maxV >= 1000 ? 0 : 1) + ' 萬 USD';
      },
      getBudgetLabel: function (key) {
        if (key === 'entry') return '親民 <$15 萬';
        if (key === 'mid') return '主力 $15–60 萬';
        if (key === 'hyper') return '頂級 $60 萬+';
        return '不限預算';
      }
    };
  }

  function formatPriceUsd(priceUsdK) {
    return U().formatPrice(priceUsdK);
  }

  function getInitialGarageLimit() {
    return window.innerWidth && window.innerWidth <= 640 ? 12 : 24;
  }

  function getGarageBatchStep() {
    return window.innerWidth && window.innerWidth <= 640 ? 12 : 24;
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
    driveGroup: 'all',
    bodyStyle: 'all',
    era: 'all',
    ringOnly: false,
    brandCategory: 'all',
    brandName: 'all',
    search: '',
    garageSort: 'hp-desc',
    garageLimit: getInitialGarageLimit(),
    garageFiltersExpanded: false,
    searchDebounceTimer: null,
    finderOpen: false,
    finderBudget: 'all',
    finderStyle: 'balanced',
    finderPowertrain: 'all',
    compareIds: [],
    favoriteIds: loadSavedFavoriteIds(),
    favTagFilter: 'all',
    carNotes: loadCarNotes(),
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
    valueMetric: 'hp-per-10k',
    valuePowertrain: 'all',
    valueBudget: 'all',
    brandDirCat: 'all',
    brandDirSearch: '',
    brandDirSort: 'hp-desc',
    ringCarA: 'germany-2',
    ringCarB: 'germany',
    ringPt: 'all',
    ringDrive: 'all',
    ringSearch: '',
    timelineEra: '2020s',
    timelineMetric: 'avgHp',
    dgTier: 'balanced',
    dgSelectedIds: [],
    dgPt: 'all',
    dgAffordOnly: true,
    dgSearch: '',
    dgSort: 'value-desc',
    dgLimit: 12,
    dgSavedLineups: [],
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

  function loadCarNotes() {
    var result = {};
    try {
      var raw = window.localStorage.getItem(CAR_NOTES_STORAGE_KEY);
      if (!raw) return result;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return result;
      Object.keys(parsed).forEach(function (carId) {
        if (!cars.some(function (c) { return c.id === carId; })) return;
        var entry = parsed[carId];
        if (!entry || typeof entry !== 'object') return;
        var note = typeof entry.note === 'string' ? entry.note.slice(0, 280) : '';
        var tags = Array.isArray(entry.tags)
          ? entry.tags
              .filter(function (t) { return typeof t === 'string' && t.trim().length > 0; })
              .map(function (t) { return t.trim().slice(0, 12); })
              .filter(function (t, i, arr) { return arr.indexOf(t) === i; })
              .slice(0, 6)
          : [];
        if (note.trim() || tags.length) {
          result[carId] = {
            note: note,
            tags: tags,
            updatedAt: Number(entry.updatedAt) || Date.now()
          };
        }
      });
    } catch (_err) {
      // 忽略儲存限制
    }
    return result;
  }

  function saveCarNotes() {
    try {
      window.localStorage.setItem(CAR_NOTES_STORAGE_KEY, JSON.stringify(state.carNotes));
    } catch (_err) {
      // 忽略儲存例外
    }
  }

  function getCarNoteEntry(carId) {
    var entry = state.carNotes && state.carNotes[carId];
    if (!entry) return { note: '', tags: [] };
    return {
      note: typeof entry.note === 'string' ? entry.note : '',
      tags: Array.isArray(entry.tags) ? entry.tags.slice() : []
    };
  }

  function setCarNoteEntry(carId, note, tags) {
    var cleanNote = typeof note === 'string' ? note.slice(0, 280) : '';
    var cleanTags = Array.isArray(tags)
      ? tags
          .filter(function (t) { return typeof t === 'string' && t.trim().length > 0; })
          .map(function (t) { return t.trim().slice(0, 12); })
          .filter(function (t, i, arr) { return arr.indexOf(t) === i; })
          .slice(0, 6)
      : [];
    if (!cleanNote.trim() && !cleanTags.length) {
      delete state.carNotes[carId];
    } else {
      state.carNotes[carId] = {
        note: cleanNote,
        tags: cleanTags,
        updatedAt: Date.now()
      };
    }
    saveCarNotes();
  }

  function countCarNoteRecords() {
    return Object.keys(state.carNotes || {}).length;
  }

  function renderFavoritesTagBar() {
    var bar = document.getElementById('favorites-tag-bar');
    if (!bar) return;
    if (state.garageView !== 'favorites') {
      bar.hidden = true;
      bar.innerHTML = '';
      return;
    }

    var tagCounts = {};
    var notedCount = 0;
    state.favoriteIds.forEach(function (id) {
      var entry = getCarNoteEntry(id);
      if (entry.note.trim()) notedCount += 1;
      entry.tags.forEach(function (t) {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      });
    });

    var tagKeys = Object.keys(tagCounts).sort(function (a, b) {
      return tagCounts[b] - tagCounts[a] || a.localeCompare(b, 'zh-Hant');
    });

    if (!tagKeys.length && notedCount === 0) {
      bar.hidden = true;
      bar.innerHTML = '';
      if (state.favTagFilter !== 'all') state.favTagFilter = 'all';
      return;
    }

    if (state.favTagFilter !== 'all' && state.favTagFilter !== '__has_note__' && !tagCounts[state.favTagFilter]) {
      state.favTagFilter = 'all';
    }

    bar.hidden = false;
    var chips = [
      '<button type="button" class="fav-tag-chip' + (state.favTagFilter === 'all' ? ' is-active' : '') + '" data-fav-tag="all">全部收藏 <span class="tabular-nums">(' + state.favoriteIds.length + ')</span></button>'
    ];
    if (notedCount > 0) {
      chips.push(
        '<button type="button" class="fav-tag-chip' + (state.favTagFilter === '__has_note__' ? ' is-active' : '') + '" data-fav-tag="__has_note__">含個人筆記 <span class="tabular-nums">(' + notedCount + ')</span></button>'
      );
    }
    tagKeys.forEach(function (tag) {
      chips.push(
        '<button type="button" class="fav-tag-chip' + (state.favTagFilter === tag ? ' is-active' : '') + '" data-fav-tag="' + escapeHtml(tag) + '">' + escapeHtml(tag) + ' <span class="tabular-nums">(' + tagCounts[tag] + ')</span></button>'
      );
    });
    bar.innerHTML = chips.join('');

    bar.querySelectorAll('[data-fav-tag]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.favTagFilter = btn.getAttribute('data-fav-tag') || 'all';
        renderGarage();
      });
    });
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
            u.formatPriceCompact(avgPrice) +
            '</strong></div>' +
            '</div>' +
            '</article>'
          );
        })
        .join('');
      revealCardsInContainer(ptGrid, '.insights-pt-card');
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
          state.driveGroup = 'all';
          state.bodyStyle = 'all';
          state.era = 'all';
          state.ringOnly = false;
          state.brandCategory = 'all';
          state.brandName = 'all';
          state.search = countryName;
          state.garageLimit = getInitialGarageLimit();
          var searchEl = document.getElementById('car-search');
          if (searchEl) searchEl.value = countryName;
          var brandSelectEl = document.getElementById('brand-select');
          if (brandSelectEl) brandSelectEl.value = 'all';
          syncSegmentedButtons('#region-filters', 'data-region', 'all');
          syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
          syncSegmentedButtons('#drive-filters', 'data-drive', 'all');
          syncSegmentedButtons('#body-style-filters', 'data-body-style', 'all');
          syncSegmentedButtons('#era-filters', 'data-era', 'all');
          syncRingOnlyButton();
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
          state.driveGroup = 'all';
          state.bodyStyle = 'all';
          state.era = 'all';
          state.ringOnly = false;
          state.brandCategory = catKey;
          state.brandName = 'all';
          state.search = '';
          state.garageLimit = getInitialGarageLimit();
          var searchEl = document.getElementById('car-search');
          if (searchEl) searchEl.value = '';
          var brandSelectEl = document.getElementById('brand-select');
          if (brandSelectEl) brandSelectEl.value = 'all';
          syncSegmentedButtons('#region-filters', 'data-region', 'all');
          syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
          syncSegmentedButtons('#drive-filters', 'data-drive', 'all');
          syncSegmentedButtons('#body-style-filters', 'data-body-style', 'all');
          syncSegmentedButtons('#era-filters', 'data-era', 'all');
          syncRingOnlyButton();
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

  function buildCarShareUrl(carId) {
    var base = window.location.origin + window.location.pathname;
    var params = new URLSearchParams();
    params.set('car', carId);
    return base + '?' + params.toString();
  }

  function clearCarParamFromUrl() {
    try {
      if (!window.location.search) return;
      var params = new URLSearchParams(window.location.search);
      if (!params.has('car')) return;
      params.delete('car');
      var qs = params.toString();
      var nextUrl = window.location.pathname + (qs ? '?' + qs : '') + (window.location.hash || '');
      window.history.replaceState(null, '', nextUrl);
    } catch (_err) {
      // 忽略網址列更新例外
    }
  }

  function hydrateCarModalFromUrl() {
    if (!window.location.search) return;
    try {
      var params = new URLSearchParams(window.location.search);
      var carId = params.get('car');
      if (!carId) return;
      var target = getCarById(carId);
      if (!target) return;
      window.setTimeout(function () {
        openCarModal(carId, null, null, null, '分享連結');
      }, 220);
    } catch (_err) {
      // 忽略無效網址參數
    }
  }

  function getCarValueMetrics(car) {
    var priceK = Math.max(1, Number(car.priceUsdK) || 1);
    var hp = Math.max(0, Number(car.horsepower) || 0);
    var pwr = Math.max(0, Number(car.powerToWeight) || 0);
    var units10k = priceK / 10;
    return {
      hpPer10k: hp / units10k,
      pwrPer10k: pwr / units10k,
      costPerHp: (priceK * 1000) / Math.max(1, hp),
      pwr: pwr
    };
  }

  function getSimilarRivals(car, limit) {
    var count = limit || 3;
    var logPrice = Math.log10(Math.max(10, Number(car.priceUsdK) || 50));
    var scored = cars
      .filter(function (c) { return c.id !== car.id; })
      .map(function (c) {
        var hpDiff = Math.abs(c.horsepower - car.horsepower) / Math.max(150, car.horsepower);
        var pwrDiff = Math.abs(c.powerToWeight - car.powerToWeight) / Math.max(120, car.powerToWeight);
        var yrDiff = Math.abs((c.year || 2020) - (car.year || 2020)) / 30;
        var priceDiff = Math.abs(Math.log10(Math.max(10, Number(c.priceUsdK) || 50)) - logPrice) / 1.0;
        var dist = hpDiff * 0.34 + pwrDiff * 0.28 + priceDiff * 0.22 + yrDiff * 0.16;
        if (c.powertrainType === car.powertrainType) dist -= 0.04;
        if (c.brand === car.brand) dist += 0.12;
        return { car: c, dist: dist };
      })
      .sort(function (a, b) { return a.dist - b.dist; });
    return scored.slice(0, count).map(function (s) { return s.car; });
  }

  function renderValueAnalysis() {
    var kpiGrid = document.getElementById('value-kpi-grid');
    var listEl = document.getElementById('value-ranking-list');
    var statusEl = document.getElementById('value-ranking-status');
    if (!kpiGrid || !listEl) return;

    var u = U();
    var allWithVal = cars.map(function (c) {
      return { car: c, val: getCarValueMetrics(c) };
    });

    var bestHpVal = allWithVal.slice().sort(function (a, b) { return b.val.hpPer10k - a.val.hpPer10k; })[0];
    var bestPwrVal = allWithVal.slice().sort(function (a, b) { return b.val.pwrPer10k - a.val.pwrPer10k; })[0];
    var topPwr = allWithVal.slice().sort(function (a, b) { return b.val.pwr - a.val.pwr; })[0];
    var under3sCheapest = allWithVal
      .filter(function (x) { return x.car.accelZeroToHundred <= 3.0; })
      .sort(function (a, b) { return a.car.priceUsdK - b.car.priceUsdK; })[0];

    var kpiCards = [
      {
        label: '最強馬力性價比',
        entry: bestHpVal,
        metric: bestHpVal ? bestHpVal.val.hpPer10k.toFixed(1) + ' PS / $10K' : '—',
        sub: bestHpVal ? '每匹僅約 $' + Math.round(bestHpVal.val.costPerHp).toLocaleString() : ''
      },
      {
        label: '最強推重比投資',
        entry: bestPwrVal,
        metric: bestPwrVal ? bestPwrVal.val.pwrPer10k.toFixed(1) + ' PS/t · $10K' : '—',
        sub: bestPwrVal ? u.formatPowerToWeight(bestPwrVal.car.powerToWeight) : ''
      },
      {
        label: '純粹推重比王者',
        entry: topPwr,
        metric: topPwr ? u.formatPowerToWeight(topPwr.car.powerToWeight) : '—',
        sub: topPwr ? u.formatPower(topPwr.car.horsepower) + ' / ' + u.formatWeight(topPwr.car.curbWeight) : ''
      },
      {
        label: '最親民 3 秒內怪獸',
        entry: under3sCheapest,
        metric: under3sCheapest ? formatPriceUsd(under3sCheapest.car.priceUsdK) : '—',
        sub: under3sCheapest ? u.formatAccel(under3sCheapest.car.accelZeroToHundred) + ' · ' + u.formatPower(under3sCheapest.car.horsepower) : ''
      }
    ];

    kpiGrid.innerHTML = kpiCards
      .filter(function (k) { return k.entry; })
      .map(function (k) {
        var c = k.entry.car;
        return (
          '<button type="button" class="value-kpi-card" data-value-inspect="' + escapeHtml(c.id) + '">' +
          '<span class="value-kpi-label">' + escapeHtml(k.label) + '</span>' +
          '<strong class="value-kpi-car">' + escapeHtml(c.brand + ' ' + c.model) + '</strong>' +
          '<span class="value-kpi-metric tabular-nums">' + escapeHtml(k.metric) + '</span>' +
          '<span class="value-kpi-sub tabular-nums">' + escapeHtml(k.sub) + '</span>' +
          '</button>'
        );
      })
      .join('');
    revealCardsInContainer(kpiGrid, '.value-kpi-card');

    var filtered = allWithVal.filter(function (x) {
      if (state.valuePowertrain !== 'all' && x.car.powertrainType !== state.valuePowertrain) return false;
      var p = Number(x.car.priceUsdK) || 0;
      if (state.valueBudget === 'under-100' && p > 100) return false;
      if (state.valueBudget === 'under-300' && p > 300) return false;
      if (state.valueBudget === 'hyper' && p <= 500) return false;
      return true;
    });

    var metricKey = state.valueMetric || 'hp-per-10k';
    filtered.sort(function (a, b) {
      if (metricKey === 'pwr-per-10k') return b.val.pwrPer10k - a.val.pwrPer10k;
      if (metricKey === 'cost-per-hp') return a.val.costPerHp - b.val.costPerHp;
      if (metricKey === 'pwr-rank') return b.val.pwr - a.val.pwr;
      return b.val.hpPer10k - a.val.hpPer10k;
    });

    var topList = filtered.slice(0, 12);
    if (statusEl) {
      statusEl.textContent = '符合條件 ' + filtered.length + ' 輛 · 顯示前 ' + topList.length + ' 名代表車款';
    }

    if (!topList.length) {
      listEl.innerHTML = '<div class="empty-state">目前篩選條件下沒有符合的車款，請放寬動力或售價門檻。</div>';
      return;
    }

    var maxScore = metricKey === 'cost-per-hp'
      ? Math.max.apply(null, topList.map(function (x) { return 1 / Math.max(1, x.val.costPerHp); }))
      : Math.max.apply(null, topList.map(function (x) {
          if (metricKey === 'pwr-per-10k') return x.val.pwrPer10k;
          if (metricKey === 'pwr-rank') return x.val.pwr;
          return x.val.hpPer10k;
        }));

    listEl.innerHTML = topList.map(function (item, idx) {
      var c = item.car;
      var v = item.val;
      var raw = metricKey === 'pwr-per-10k'
        ? v.pwrPer10k
        : metricKey === 'cost-per-hp'
          ? 1 / Math.max(1, v.costPerHp)
          : metricKey === 'pwr-rank'
            ? v.pwr
            : v.hpPer10k;
      var pct = Math.max(10, Math.round((raw / Math.max(0.0001, maxScore)) * 100));
      var mainDisplay = metricKey === 'pwr-per-10k'
        ? v.pwrPer10k.toFixed(1) + ' PS/t / $10K'
        : metricKey === 'cost-per-hp'
          ? '$' + Math.round(v.costPerHp).toLocaleString() + ' / PS'
          : metricKey === 'pwr-rank'
            ? u.formatPowerToWeight(c.powerToWeight)
            : v.hpPer10k.toFixed(1) + ' PS / $10K';
      var subMeta = c.country + ' · ' + c.year + ' · ' + c.powertrainLabel + ' · ' + formatPriceUsd(c.priceUsdK);
      var inDuel = state.compareIds.indexOf(c.id) !== -1;

      return (
        '<div class="value-rank-row">' +
        '<span class="value-rank-num tabular-nums' + (idx < 3 ? ' is-top' : '') + '">' + (idx + 1) + '</span>' +
        '<img src="' + escapeHtml(c.image) + '" alt="' + escapeHtml(c.brand + ' ' + c.model) + '" class="value-rank-thumb" referrerpolicy="no-referrer" data-val-img="' + escapeHtml(c.id) + '" />' +
        '<div class="value-rank-main">' +
        '<div class="value-rank-head">' +
        '<strong class="value-rank-title">' + escapeHtml(c.brand + ' ' + c.model) + '</strong>' +
        '<span class="value-rank-badge tabular-nums">' + escapeHtml(mainDisplay) + '</span>' +
        '</div>' +
        '<span class="value-rank-meta">' + escapeHtml(subMeta) + ' · ' + escapeHtml(u.formatPower(c.horsepower)) + ' · ' + escapeHtml(u.formatAccel(c.accelZeroToHundred)) + '</span>' +
        '<div class="value-rank-bar-track"><span class="value-rank-bar-fill pt-' + escapeHtml(c.powertrainType) + '" style="width:' + pct + '%"></span></div>' +
        '</div>' +
        '<div class="value-rank-actions">' +
        '<button type="button" class="btn btn-subtle value-row-btn" data-value-inspect="' + escapeHtml(c.id) + '">規格</button>' +
        '<button type="button" class="btn ' + (inDuel ? 'btn-primary' : 'btn-secondary') + ' value-row-btn" data-value-duel="' + escapeHtml(c.id) + '">' + (inDuel ? '已選' : '+ 對決') + '</button>' +
        '</div>' +
        '</div>'
      );
    }).join('');

    listEl.querySelectorAll('[data-val-img]').forEach(function (imgEl) {
      var cObj = getCarById(imgEl.getAttribute('data-val-img'));
      if (cObj) bindImageFallback(imgEl, cObj);
    });

    var navIds = topList.map(function (x) { return x.car.id; });
    kpiGrid.querySelectorAll('[data-value-inspect]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openCarModal(btn.getAttribute('data-value-inspect'), btn, null, navIds, '價值排行榜');
      });
    });
    listEl.querySelectorAll('[data-value-inspect]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openCarModal(btn.getAttribute('data-value-inspect'), btn, null, navIds, '價值排行榜');
      });
    });
    listEl.querySelectorAll('[data-value-duel]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cid = btn.getAttribute('data-value-duel');
        toggleCompareCar(cid);
        renderValueAnalysis();
      });
    });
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

  var lastRenderedHeroId = null;
  var heroSwapTimerId = null;

  function renderHeroShowcase() {
    var car = getCarById(state.featuredId);
    if (!car) return;

    var frame = document.getElementById('hero-media-frame');
    var img = document.getElementById('hero-car-image');
    var meta = document.getElementById('hero-car-meta');
    var name = document.getElementById('hero-car-name');
    var caption = document.querySelector('.hero-caption');
    var telemetry = document.getElementById('hero-telemetry-row');
    var inspectBtn = document.getElementById('hero-inspect-btn');
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var isSwitch = lastRenderedHeroId !== null && lastRenderedHeroId !== car.id;
    lastRenderedHeroId = car.id;

    if (frame && (!img || img.tagName !== 'IMG')) {
      var freshImg = document.createElement('img');
      freshImg.id = 'hero-car-image';
      freshImg.setAttribute('referrerpolicy', 'no-referrer');
      frame.insertBefore(freshImg, frame.firstChild);
      img = freshImg;
    }

    function applyHeroImage() {
      if (!img) return;
      img.src = car.image;
      img.alt = car.country + ' ' + car.brand + ' ' + car.model;
      bindImageFallback(img, car);
      var finishFade = function () {
        window.requestAnimationFrame(function () {
          if (img) img.classList.remove('is-hero-swapping');
        });
      };
      if (img.complete) {
        finishFade();
      } else {
        img.addEventListener('load', finishFade, { once: true });
        img.addEventListener('error', finishFade, { once: true });
        window.setTimeout(finishFade, 260);
      }
    }

    if (img) {
      if (heroSwapTimerId) {
        window.clearTimeout(heroSwapTimerId);
        heroSwapTimerId = null;
      }
      if (isSwitch && !reducedMotion) {
        img.classList.add('is-hero-swapping');
        heroSwapTimerId = window.setTimeout(function () {
          heroSwapTimerId = null;
          applyHeroImage();
        }, 90);
      } else {
        applyHeroImage();
      }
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

    if (isSwitch && !reducedMotion && caption) {
      caption.classList.remove('is-hero-entering');
      void caption.offsetWidth;
      caption.classList.add('is-hero-entering');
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
      if (isSwitch && !reducedMotion) {
        telemetry.classList.remove('is-hero-entering');
        void telemetry.offsetWidth;
        telemetry.classList.add('is-hero-entering');
      }
    }
  }

  var atlasRevealObserver = null;
  var atlasRevealDelayMap = new WeakMap();

  function revealAtlasEl(el) {
    if (!el || !el.classList.contains('atlas-reveal-pending')) return;
    var delayMs = atlasRevealDelayMap.get(el) || 0;
    el.classList.remove('atlas-reveal-pending');
    el.classList.add('atlas-revealed');
    window.setTimeout(function () {
      el.classList.remove('atlas-revealed');
      el.style.removeProperty('--atlas-delay');
    }, Math.min(delayMs, 300) + 460);
  }

  function revealCardsInContainer(container, selector) {
    if (!container) return;
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;
    var items = Array.prototype.slice.call(container.querySelectorAll(selector));
    if (!items.length) return;

    items.forEach(function (el, idx) {
      var delayMs = Math.min(idx % 8, 7) * 32;
      atlasRevealDelayMap.set(el, delayMs);
      el.style.setProperty('--atlas-delay', delayMs + 'ms');
      el.classList.remove('atlas-revealed');
      el.classList.add('atlas-reveal-pending');
    });

    if (!('IntersectionObserver' in window)) {
      window.requestAnimationFrame(function () {
        items.forEach(revealAtlasEl);
      });
      return;
    }

    if (!atlasRevealObserver) {
      atlasRevealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              revealAtlasEl(entry.target);
              atlasRevealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.04, rootMargin: '70px 0px 70px 0px' }
      );
    }

    items.forEach(function (el) {
      atlasRevealObserver.observe(el);
    });

    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        var vh = window.innerHeight || 900;
        items.forEach(function (el) {
          var rect = el.getBoundingClientRect();
          if (rect.top < vh * 1.12 && rect.bottom > -60) {
            revealAtlasEl(el);
            if (atlasRevealObserver) atlasRevealObserver.unobserve(el);
          }
        });
      });
    });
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

    var ringCount = cars.filter(function (c) {
      return c.nurburgring && typeof c.nurburgring.lapSeconds === 'number';
    }).length;
    var ringCountEl = document.getElementById('ring-only-count');
    if (ringCountEl) {
      ringCountEl.textContent = '(' + ringCount + ')';
    }

    var footerSummaryEl = document.getElementById('footer-atlas-summary');
    if (footerSummaryEl) {
      var nationTotal = countriesData.length || 15;
      var brandSet = {};
      var minYear = Infinity;
      var maxYear = -Infinity;
      cars.forEach(function (c) {
        if (c.brand) brandSet[c.brand] = true;
        if (typeof c.year === 'number') {
          if (c.year < minYear) minYear = c.year;
          if (c.year > maxYear) maxYear = c.year;
        }
      });
      var brandTotal = Object.keys(brandSet).length;
      var yearSpan = minYear <= maxYear ? minYear + '–' + maxYear + ' 年份跨度' : '';
      footerSummaryEl.textContent = [
        '收錄 ' + nationTotal + ' 國 · ' + brandTotal + ' 品牌 · ' + cars.length + ' 輛代表車款',
        yearSpan,
        ringCount + ' 輛具紐柏林北環官方／媒體實測圈速'
      ].filter(Boolean).join(' ｜ ');
    }
  }

  /* ========================================================================
     互動式十五國產地分布地圖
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
        state.driveGroup = 'all';
        state.bodyStyle = 'all';
        state.era = 'all';
        state.ringOnly = false;
        state.brandCategory = 'all';
        state.brandName = 'all';
        state.search = activeCountryObj.country;
        state.garageLimit = getInitialGarageLimit();
        var searchEl = document.getElementById('car-search');
        if (searchEl) searchEl.value = activeCountryObj.country;
        var brandSelectEl = document.getElementById('brand-select');
        if (brandSelectEl) brandSelectEl.value = 'all';
        syncSegmentedButtons('#region-filters', 'data-region', 'all');
        syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
        syncSegmentedButtons('#drive-filters', 'data-drive', 'all');
        syncSegmentedButtons('#body-style-filters', 'data-body-style', 'all');
        syncSegmentedButtons('#era-filters', 'data-era', 'all');
        syncSegmentedButtons('#brand-category-filters', 'data-brand-cat', 'all');
        syncRingOnlyButton();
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
      if (state.garageView === 'favorites') {
        if (!isFavorite(car.id)) return false;
        if (state.favTagFilter && state.favTagFilter !== 'all') {
          var noteEntry = getCarNoteEntry(car.id);
          if (state.favTagFilter === '__has_note__') {
            if (!noteEntry.note.trim()) return false;
          } else if (noteEntry.tags.indexOf(state.favTagFilter) === -1) {
            return false;
          }
        }
      }
      if (state.region !== 'all' && car.region !== state.region) return false;
      if (state.powertrain !== 'all' && car.powertrainType !== state.powertrain) return false;
      if (state.driveGroup !== 'all' && car.driveGroup !== state.driveGroup) return false;
      if (state.bodyStyle !== 'all' && car.bodyStyle !== state.bodyStyle) return false;
      if (state.era === 'modern' && (car.year || 2024) < 2018) return false;
      if (state.era === 'classic' && (car.year || 2024) > 2017) return false;
      if (['2020s', '2010s', '2000s', '1990s', 'pre1990'].indexOf(state.era) !== -1 && car.eraDecade !== state.era) return false;
      if (state.ringOnly && !(car.nurburgring && typeof car.nurburgring.lapSeconds === 'number')) return false;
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
          car.powertrainLabel,
          car.bodyStyleLabel || '',
          car.driveGroupLabel || '',
          car.eraDecadeLabel || '',
          car.drivetrain || '',
          String(car.year || '')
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
      state.driveGroup !== 'all' ||
      state.bodyStyle !== 'all' ||
      state.era !== 'all' ||
      state.ringOnly ||
      state.brandCategory !== 'all' ||
      state.brandName !== 'all' ||
      Boolean(state.search && state.search.trim()) ||
      state.garageSort !== 'hp-desc';
    var quickResetBtn = document.getElementById('garage-quick-reset-btn');
    if (quickResetBtn) quickResetBtn.hidden = !hasActiveFilters;
    var searchClearBtn = document.getElementById('car-search-clear-btn');
    if (searchClearBtn) searchClearBtn.hidden = !(state.search && state.search.length > 0);
    renderGarageActiveChips();
    syncGarageMobileFilterToggle();
    if (state.filtersHydrated) {
      syncGarageFiltersToUrl();
    }

    var visibleCount = Math.min(filtered.length, Math.max(getInitialGarageLimit(), state.garageLimit));
    var visibleList = filtered.slice(0, visibleCount);
    var loadMoreWrap = document.getElementById('garage-load-more-wrap');
    var loadMoreText = document.getElementById('garage-load-progress-text');
    var loadMoreFill = document.getElementById('garage-load-track-fill');
    var loadMoreBtn = document.getElementById('garage-load-more-btn');
    var showAllBtn = document.getElementById('garage-show-all-btn');

    if (statusEl) {
      if (state.garageView === 'favorites') {
        statusEl.textContent =
          '我的收藏清單：顯示 ' + visibleCount + ' / 符合 ' + filtered.length + ' 輛（共收藏 ' + state.favoriteIds.length + ' 輛）';
      } else if (visibleCount < filtered.length) {
        statusEl.textContent = '目前顯示 ' + visibleCount + ' / 符合 ' + filtered.length + ' 輛（全站 ' + cars.length + ' 輛）';
      } else {
        statusEl.textContent = '目前顯示 ' + filtered.length + ' / ' + cars.length + ' 輛代表車款';
      }
    }

    if (loadMoreWrap) {
      var hasMore = filtered.length > visibleCount;
      loadMoreWrap.hidden = !hasMore;
      if (hasMore) {
        var remaining = filtered.length - visibleCount;
        var nextStep = Math.min(getGarageBatchStep(), remaining);
        if (loadMoreText) {
          loadMoreText.textContent = '已載入 ' + visibleCount + ' / ' + filtered.length + ' 輛車款（尚有 ' + remaining + ' 輛）';
        }
        if (loadMoreFill) {
          loadMoreFill.style.width = Math.round((visibleCount / filtered.length) * 100) + '%';
        }
        if (loadMoreBtn) {
          loadMoreBtn.textContent = '載入更多 (+' + nextStep + ')';
        }
        if (showAllBtn) {
          showAllBtn.textContent = '顯示全部 (' + filtered.length + ')';
        }
      }
    }

    grid.innerHTML = '';

    renderFavoritesTagBar();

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

    var filteredIds = filtered.map(function (c) { return c.id; });
    var garageNavLabel = state.garageView === 'favorites' ? '收藏清單' : '車庫篩選';
    var ringRankInfo = getNurburgringRankMap();
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var cardsToReveal = [];

    if (garageRevealObserver) {
      garageRevealObserver.disconnect();
      garageRevealObserver = null;
    }

    visibleList.forEach(function (car, cardIdx) {
      var isInDuel = state.compareIds.indexOf(car.id) !== -1;
      var favorited = isFavorite(car.id);
      var card = document.createElement('article');
      card.className = 'car-card' + (isInDuel ? ' is-in-duel' : '');
      if (!reducedMotion) {
        var delayMs = Math.min(cardIdx % 12, 11) * 38;
        card.classList.add('is-reveal-pending');
        card.style.setProperty('--enter-delay', delayMs + 'ms');
        cardsToReveal.push({ el: card, delayMs: delayMs });
      }

      var media = document.createElement('div');
      media.className = 'car-card-media';
      var img = document.createElement('img');
      img.src = car.image;
      img.alt = car.country + ' ' + car.brand + ' ' + car.model;
      img.loading = 'lazy';
      img.decoding = 'async';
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

      var ringRank = ringRankInfo.map[car.id];
      var isClassic = (car.year || 2024) <= 2017;
      var eraTag = (car.year ? car.year + ' · ' : '') + (car.bodyStyleLabel || '') + (car.driveGroupLabel ? ' · ' + car.driveGroupLabel : '');
      var ringBadgeText = ringRank
        ? '北環 #' + String(ringRank).padStart(2, '0') + ' · ' + car.nurburgring.lapDisplay
        : formatPriceUsd(car.priceUsdK);

      var badgeLine = document.createElement('div');
      badgeLine.className = 'card-badges-line';
      badgeLine.innerHTML =
        '<span class="card-era-tag' +
        (isClassic ? ' is-classic' : '') +
        '">' +
        escapeHtml(eraTag) +
        '</span>' +
        '<span class="card-ring-tag' +
        (ringRank ? ' is-timed' : ' is-price') +
        ' tabular-nums">' +
        escapeHtml(ringBadgeText) +
        '</span>';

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
      var cardNoteEntry = getCarNoteEntry(car.id);
      if (cardNoteEntry.tags.length || cardNoteEntry.note.trim()) {
        var userTagsLine = document.createElement('div');
        userTagsLine.className = 'card-user-tags';
        userTagsLine.innerHTML =
          cardNoteEntry.tags.map(function (t) {
            return '<span class="card-user-tag">' + escapeHtml(t) + '</span>';
          }).join('') +
          (cardNoteEntry.note.trim() ? '<span class="card-user-note-dot" title="' + escapeHtml(cardNoteEntry.note.trim()) + '">含筆記</span>' : '');
        body.appendChild(userTagsLine);
      }
      body.appendChild(specs);
      body.appendChild(actions);

      card.appendChild(media);
      card.appendChild(body);
      attachCardTilt(card);
      grid.appendChild(card);
    });

    if (!reducedMotion && cardsToReveal.length) {
      setupGarageCardReveal(cardsToReveal);
    }
  }

  var garageRevealObserver = null;

  function revealGarageCard(card, delayMs) {
    if (!card || !card.classList.contains('is-reveal-pending')) return;
    card.classList.remove('is-reveal-pending');
    card.classList.add('is-revealed');
    window.setTimeout(function () {
      card.classList.remove('is-revealed');
      card.classList.add('is-motion-ready');
      card.style.removeProperty('--enter-delay');
    }, Math.min(delayMs, 450) + 520);
  }

  function setupGarageCardReveal(items) {
    if (!('IntersectionObserver' in window)) {
      window.requestAnimationFrame(function () {
        items.forEach(function (item) {
          revealGarageCard(item.el, item.delayMs);
        });
      });
      return;
    }

    var delayMap = new WeakMap();
    garageRevealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var el = entry.target;
            var d = delayMap.get(el) || 0;
            revealGarageCard(el, d);
            garageRevealObserver.unobserve(el);
          }
        });
      },
      { threshold: 0.04, rootMargin: '80px 0px 80px 0px' }
    );

    items.forEach(function (item) {
      delayMap.set(item.el, item.delayMs);
      garageRevealObserver.observe(item.el);
    });

    // 確保首屏與篩選切換當下已在視窗內的卡片能流暢依序淡入
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        var vh = window.innerHeight || 900;
        items.forEach(function (item) {
          var rect = item.el.getBoundingClientRect();
          if (rect.top < vh * 1.15 && rect.bottom > -80) {
            revealGarageCard(item.el, item.delayMs);
            if (garageRevealObserver) {
              garageRevealObserver.unobserve(item.el);
            }
          }
        });
      });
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

  function getGarageActiveFilterItems() {
    var items = [];
    var regionLabels = { europe: '歐洲', asia: '亞洲', americas: '美洲', oceania: '大洋洲' };
    var ptLabels = { ice: '純燃油', hybrid: '油電混合', ev: '純電動' };
    var driveLabels = { awd: '四驅 AWD', rwd: '後驅 RWD', fwd: '前驅 FWD' };
    var bodyLabels = {
      coupe: '跑車／超跑',
      hatch: '掀背鋼砲',
      sedan: '性能房車',
      wagon: '旅行車',
      suv: '性能休旅',
      roadster: '敞篷／輕量'
    };
    var eraLabels = {
      '2020s': '2020s',
      '2010s': '2010s',
      '2000s': '2000s',
      '1990s': '1990s',
      pre1990: '≤1989',
      modern: '現代 (2018+)',
      classic: '經典 (≤2017)'
    };

    if (state.region !== 'all') {
      items.push({ key: 'region', label: '洲別：' + (regionLabels[state.region] || state.region) });
    }
    if (state.powertrain !== 'all') {
      items.push({ key: 'powertrain', label: '動力：' + (ptLabels[state.powertrain] || state.powertrain) });
    }
    if (state.driveGroup !== 'all') {
      items.push({ key: 'driveGroup', label: '驅動：' + (driveLabels[state.driveGroup] || state.driveGroup) });
    }
    if (state.bodyStyle !== 'all') {
      items.push({ key: 'bodyStyle', label: '車型：' + (bodyLabels[state.bodyStyle] || state.bodyStyle) });
    }
    if (state.era !== 'all') {
      items.push({ key: 'era', label: '年代：' + (eraLabels[state.era] || state.era) });
    }
    if (state.ringOnly) {
      items.push({ key: 'ringOnly', label: '僅限北環實測' });
    }
    if (state.brandCategory !== 'all') {
      var catObj = brandCategories.find(function (c) { return c.key === state.brandCategory; });
      items.push({ key: 'brandCategory', label: '品牌系：' + (catObj ? catObj.label : state.brandCategory) });
    }
    if (state.brandName !== 'all') {
      items.push({ key: 'brandName', label: '品牌：' + state.brandName });
    }
    if (state.search && state.search.trim()) {
      items.push({ key: 'search', label: '關鍵字：「' + state.search.trim() + '」' });
    }
    return items;
  }

  function renderGarageActiveChips() {
    var root = document.getElementById('garage-active-chips');
    if (!root) return;
    var items = getGarageActiveFilterItems();
    root.innerHTML = '';
    root.hidden = items.length === 0;
    if (items.length === 0) return;

    items.forEach(function (item) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'active-filter-chip';
      chip.setAttribute('aria-label', '移除篩選條件 ' + item.label);
      chip.innerHTML = '<span>' + escapeHtml(item.label) + '</span><span class="chip-x" aria-hidden="true">×</span>';
      chip.addEventListener('click', function () {
        if (item.key === 'region') {
          state.region = 'all';
          syncSegmentedButtons('#region-filters', 'data-region', 'all');
        } else if (item.key === 'powertrain') {
          state.powertrain = 'all';
          syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
        } else if (item.key === 'driveGroup') {
          state.driveGroup = 'all';
          syncSegmentedButtons('#drive-filters', 'data-drive', 'all');
        } else if (item.key === 'bodyStyle') {
          state.bodyStyle = 'all';
          syncSegmentedButtons('#body-style-filters', 'data-body-style', 'all');
        } else if (item.key === 'era') {
          state.era = 'all';
          syncSegmentedButtons('#era-filters', 'data-era', 'all');
        } else if (item.key === 'ringOnly') {
          state.ringOnly = false;
          syncRingOnlyButton();
        } else if (item.key === 'brandCategory') {
          state.brandCategory = 'all';
          syncSegmentedButtons('#brand-category-filters', 'data-brand-cat', 'all');
        } else if (item.key === 'brandName') {
          state.brandName = 'all';
          var bs = document.getElementById('brand-select');
          if (bs) bs.value = 'all';
        } else if (item.key === 'search') {
          state.search = '';
          var si = document.getElementById('car-search');
          if (si) si.value = '';
        }
        state.garageLimit = getInitialGarageLimit();
        renderGarage();
      });
      root.appendChild(chip);
    });
  }

  function syncGarageMobileFilterToggle() {
    var toggleBtn = document.getElementById('garage-filters-toggle-btn');
    var groupsEl = document.getElementById('garage-filter-groups');
    var badgeEl = document.getElementById('garage-filters-active-badge');
    var count = 0;
    if (state.region !== 'all') count++;
    if (state.powertrain !== 'all') count++;
    if (state.driveGroup !== 'all') count++;
    if (state.bodyStyle !== 'all') count++;
    if (state.era !== 'all') count++;
    if (state.ringOnly) count++;
    if (state.brandCategory !== 'all') count++;

    if (badgeEl) {
      badgeEl.hidden = count === 0;
      badgeEl.textContent = String(count);
    }
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', state.garageFiltersExpanded ? 'true' : 'false');
      toggleBtn.classList.toggle('is-active', state.garageFiltersExpanded);
    }
    if (groupsEl) {
      groupsEl.classList.toggle('is-mobile-open', state.garageFiltersExpanded);
    }
  }

  function resetGarageFilters() {
    state.region = 'all';
    state.powertrain = 'all';
    state.driveGroup = 'all';
    state.bodyStyle = 'all';
    state.era = 'all';
    state.ringOnly = false;
    state.brandCategory = 'all';
    state.brandName = 'all';
    state.search = '';
    state.garageSort = 'hp-desc';
    state.garageLimit = getInitialGarageLimit();

    var searchEl = document.getElementById('car-search');
    var sortEl = document.getElementById('car-sort');
    var brandSelectEl = document.getElementById('brand-select');
    if (searchEl) searchEl.value = '';
    if (sortEl) sortEl.value = 'hp-desc';
    if (brandSelectEl) brandSelectEl.value = 'all';

    syncSegmentedButtons('#region-filters', 'data-region', 'all');
    syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
    syncSegmentedButtons('#drive-filters', 'data-drive', 'all');
    syncSegmentedButtons('#body-style-filters', 'data-body-style', 'all');
    syncSegmentedButtons('#era-filters', 'data-era', 'all');
    syncRingOnlyButton();
    syncSegmentedButtons('#brand-category-filters', 'data-brand-cat', 'all');
    renderGarage();
  }

  function syncRingOnlyButton() {
    var ringBtn = document.getElementById('ring-only-btn');
    if (!ringBtn) return;
    ringBtn.classList.toggle('is-active', Boolean(state.ringOnly));
    ringBtn.setAttribute('aria-pressed', state.ringOnly ? 'true' : 'false');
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
        selectedCars,
        cars.concat([buildCustomCarObject(state.customSim)])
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
      priceUsdK: '參考售價 (' + u.getCurrencyUnitHeaderLabel() + ')',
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
        ? u.formatPriceCompact(car.priceUsdK)
        : '—';

      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td class="tabular-nums sticky-col sticky-rank" data-label="排名">' +
        String(index + 1).padStart(2, '0') +
        '</td>' +
        '<td class="sticky-col sticky-car" data-label="代表車款"><button type="button" class="row-car-btn" data-car-id="' +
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
        '<td data-label="國家 / 研發地">' +
        escapeHtml(car.country) +
        ' · ' +
        escapeHtml(car.city) +
        '</td>' +
        '<td data-label="動力架構">' +
        escapeHtml(car.powertrainLabel) +
        '</td>' +
        '<td class="num-col tabular-nums" data-label="馬力 (' + u.getPowerUnitLabel() + ')">' +
        u.convertPower(car.horsepower).toLocaleString('zh-TW') +
        '</td>' +
        '<td class="num-col tabular-nums" data-label="扭力 (' + u.getTorqueUnitLabel() + ')">' +
        u.convertTorque(car.torque).toLocaleString('zh-TW') +
        '</td>' +
        '<td class="num-col tabular-nums" data-label="0–100 (秒)">' +
        car.accelZeroToHundred.toFixed(2).replace(/0$/, '') +
        '</td>' +
        '<td class="num-col tabular-nums" data-label="0–400m (秒)">' +
        qmText +
        '</td>' +
        '<td class="num-col tabular-nums" data-label="極速 (' + u.getSpeedUnitLabel() + ')">' +
        u.convertSpeed(car.topSpeed).toLocaleString('zh-TW') +
        '</td>' +
        '<td class="num-col tabular-nums" data-label="推重比 (' + u.getPowerToWeightUnitLabel() + ')">' +
        u.convertPowerToWeight(car.powerToWeight).toLocaleString('zh-TW') +
        '</td>' +
        '<td class="num-col tabular-nums" data-label="參考售價">' +
        priceText +
        '</td>' +
        '<td class="num-col tabular-nums" data-label="紐柏林單圈">' +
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
    if (!preserveTab || modal.hidden) {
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
    var inDreamGarage = state.dgSelectedIds.indexOf(car.id) !== -1;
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
      '<button type="button" id="modal-dg-toggle" class="btn btn-secondary' +
      (inDreamGarage ? ' is-in-dg' : '') +
      '" aria-pressed="' +
      (inDreamGarage ? 'true' : 'false') +
      '">' +
      (inDreamGarage ? '已在夢幻車庫（移出）' : '加入夢幻車庫') +
      '</button>' +
      '<button type="button" id="modal-spotlight-btn" class="btn btn-secondary">設為首頁焦點車款</button>' +
      '<button type="button" id="modal-share-car-btn" class="btn btn-secondary">複製單車連結</button>' +
      '<button type="button" id="modal-export-png-btn" class="btn btn-secondary">匯出規格圖卡 PNG</button>' +
      '<button type="button" id="modal-print-btn" class="btn btn-secondary">列印規格書</button>' +
      '</div>' +
      (function () {
        var ne = getCarNoteEntry(car.id);
        var allTags = PRESET_CAR_TAGS.slice();
        ne.tags.forEach(function (t) {
          if (allTags.indexOf(t) === -1) allTags.push(t);
        });
        return (
          '<section class="modal-notes-panel" aria-label="個人標籤與筆記">' +
            '<div class="modal-notes-head">' +
              '<h3 class="modal-notes-title">個人標籤與筆記</h3>' +
              '<span id="modal-notes-status" class="modal-notes-status">僅儲存於本機瀏覽器</span>' +
            '</div>' +
            '<div id="modal-tags-list" class="modal-tags-list">' +
              allTags.map(function (t) {
                var active = ne.tags.indexOf(t) !== -1;
                return '<button type="button" class="modal-tag-pill' + (active ? ' is-active' : '') + '" data-note-tag="' + escapeHtml(t) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + escapeHtml(t) + '</button>';
              }).join('') +
              '<form id="modal-custom-tag-form" class="modal-custom-tag-form">' +
                '<input type="text" id="modal-custom-tag-input" class="modal-custom-tag-input" maxlength="12" placeholder="+ 自訂標籤" aria-label="新增自訂標籤" />' +
              '</form>' +
            '</div>' +
            '<textarea id="modal-note-input" class="modal-note-input" rows="2" maxlength="280" placeholder="記錄你的試駕心得、喜愛亮點或購車備忘（自動儲存）...">' + escapeHtml(ne.note) + '</textarea>' +
          '</section>'
        );
      })() +
      (function () {
        var rivals = getSimilarRivals(car, 3);
        if (!rivals.length) return '';
        var zeroLabelShort = u.getZeroToHundredLabel().replace(' km/h', '').replace(' mph', '');
        function buildDeltaPill(diff, unitLabel, betterWhen, decimals) {
          var absVal = Math.abs(diff);
          if (absVal < (decimals ? 0.05 : 1)) {
            return '<span class="rival-delta is-even">' + unitLabel + ' 相同</span>';
          }
          var isBetter = betterWhen === 'max' ? diff > 0 : diff < 0;
          var formatted = decimals ? absVal.toFixed(decimals) : Math.round(absVal).toLocaleString();
          var sign = diff > 0 ? '+' : '−';
          var prefix = betterWhen === 'accel'
            ? (diff < 0 ? '快 ' : '慢 ')
            : (betterWhen === 'weight' ? (diff < 0 ? '輕 ' : '重 ') : sign);
          return '<span class="rival-delta ' + (isBetter ? 'is-better' : 'is-behind') + '">' +
            escapeHtml(prefix + formatted + ' ' + unitLabel) +
            '</span>';
        }
        var groupMaxHp = Math.max.apply(null, [car].concat(rivals).map(function (x) { return x.horsepower || 1; }));
        var groupBestAccel = Math.min.apply(null, [car].concat(rivals).map(function (x) { return x.accelZeroToHundred || 10; }));
        var curHpPct = Math.max(12, Math.round(((car.horsepower || 0) / groupMaxHp) * 100));
        var curAccelPct = Math.max(12, Math.round((groupBestAccel / Math.max(0.5, car.accelZeroToHundred || 10)) * 100));
        var duelAllCount = Math.min(MAX_COMPARE, 1 + rivals.length);
        return (
          '<section class="modal-rivals-section" aria-label="同級對手推薦">' +
          '<div class="modal-rivals-head">' +
          '<div class="modal-rivals-title-group">' +
          '<h3 class="modal-rivals-title">同級對手視覺對比</h3>' +
          '<span class="modal-rivals-hint">差值相對本車（' + escapeHtml(car.model) + '）· 依馬力、推重比、年代與售價演算</span>' +
          '</div>' +
          '<button type="button" id="modal-rivals-duel-all-btn" class="btn btn-secondary modal-rivals-all-btn">一鍵 ' + duelAllCount + ' 車同級對決</button>' +
          '</div>' +
          '<div class="modal-rivals-grid">' +
          rivals.map(function (r) {
            var rHpConv = u.convertPower(r.horsepower) - u.convertPower(car.horsepower);
            var rAccelDiff = Number(r.accelZeroToHundred || 0) - Number(car.accelZeroToHundred || 0);
            var rWeightDiff = u.convertWeight(r.curbWeight) - u.convertWeight(car.curbWeight);
            var rHpPct = Math.max(12, Math.round(((r.horsepower || 0) / groupMaxHp) * 100));
            var rAccelPct = Math.max(12, Math.round((groupBestAccel / Math.max(0.5, r.accelZeroToHundred || 10)) * 100));
            return (
              '<div class="modal-rival-card">' +
              '<img src="' + escapeHtml(r.image) + '" alt="' + escapeHtml(r.brand + ' ' + r.model) + '" class="modal-rival-thumb" referrerpolicy="no-referrer" data-rival-img="' + escapeHtml(r.id) + '" />' +
              '<div class="modal-rival-body">' +
              '<span class="modal-rival-meta">' + escapeHtml(r.country + ' · ' + r.year + ' · ' + r.powertrainLabel) + '</span>' +
              '<strong class="modal-rival-name">' + escapeHtml(r.brand + ' ' + r.model) + '</strong>' +
              '<span class="modal-rival-spec tabular-nums">' + escapeHtml(u.formatPower(r.horsepower) + ' · ' + u.formatAccel(r.accelZeroToHundred)) + '</span>' +
              '<div class="rival-delta-row tabular-nums">' +
              buildDeltaPill(rHpConv, u.getPowerUnitLabel(), 'max', 0) +
              buildDeltaPill(rAccelDiff, 's', 'accel', 1) +
              buildDeltaPill(rWeightDiff, u.getWeightUnitLabel(), 'weight', 0) +
              '</div>' +
              '<div class="rival-mini-bars" aria-label="與本車性能相對條">' +
              '<div class="rival-mini-bar-row">' +
              '<span class="rival-mini-label">馬力</span>' +
              '<div class="rival-mini-track">' +
              '<span class="rival-mini-fill is-rival" style="width:' + rHpPct + '%"></span>' +
              '<span class="rival-mini-marker" style="left:' + curHpPct + '%" title="本車水準"></span>' +
              '</div>' +
              '</div>' +
              '<div class="rival-mini-bar-row">' +
              '<span class="rival-mini-label">' + escapeHtml(zeroLabelShort) + '</span>' +
              '<div class="rival-mini-track">' +
              '<span class="rival-mini-fill is-accel" style="width:' + rAccelPct + '%"></span>' +
              '<span class="rival-mini-marker" style="left:' + curAccelPct + '%" title="本車水準"></span>' +
              '</div>' +
              '</div>' +
              '</div>' +
              '<div class="modal-rival-actions">' +
              '<button type="button" class="btn btn-subtle modal-rival-btn" data-rival-open="' + escapeHtml(r.id) + '">檢視</button>' +
              '<button type="button" class="btn btn-primary modal-rival-btn" data-rival-h2h="' + escapeHtml(r.id) + '">1v1 對決</button>' +
              '</div>' +
              '</div>' +
              '</div>'
            );
          }).join('') +
          '</div>' +
          '</section>'
        );
      })() +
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

    var modalDgBtn = document.getElementById('modal-dg-toggle');
    if (modalDgBtn) {
      modalDgBtn.addEventListener('click', function () {
        toggleDreamGarageFromModal(car.id);
      });
    }

    var modalPrintBtn = document.getElementById('modal-print-btn');
    if (modalPrintBtn) {
      modalPrintBtn.addEventListener('click', function () {
        document.body.classList.add('is-printing-car-modal');
        var cleaned = false;
        function cleanupPrint() {
          if (cleaned) return;
          cleaned = true;
          document.body.classList.remove('is-printing-car-modal');
          window.removeEventListener('afterprint', cleanupPrint);
        }
        window.addEventListener('afterprint', cleanupPrint);
        setTimeout(cleanupPrint, 2500);
        window.print();
      });
    }

    (function bindModalNotesEditor() {
      var tagsWrap = document.getElementById('modal-tags-list');
      var customForm = document.getElementById('modal-custom-tag-form');
      var customInput = document.getElementById('modal-custom-tag-input');
      var noteInput = document.getElementById('modal-note-input');
      var statusEl = document.getElementById('modal-notes-status');
      var currentTags = getCarNoteEntry(car.id).tags.slice();
      var saveTimer = null;

      function persistAndFlash(immediate) {
        var doSave = function () {
          setCarNoteEntry(car.id, noteInput ? noteInput.value : '', currentTags);
          renderGarage();
          if (statusEl) statusEl.textContent = '已自動儲存於本機';
        };
        if (saveTimer) clearTimeout(saveTimer);
        if (immediate) doSave();
        else saveTimer = setTimeout(doSave, 260);
      }

      if (tagsWrap) {
        tagsWrap.addEventListener('click', function (e) {
          var pill = e.target.closest('[data-note-tag]');
          if (!pill) return;
          var t = pill.getAttribute('data-note-tag');
          var idx = currentTags.indexOf(t);
          if (idx !== -1) {
            currentTags.splice(idx, 1);
            pill.classList.remove('is-active');
            pill.setAttribute('aria-pressed', 'false');
          } else if (currentTags.length < 6) {
            currentTags.push(t);
            pill.classList.add('is-active');
            pill.setAttribute('aria-pressed', 'true');
          } else {
            showToast('每輛車最多可附加 6 個標籤');
            return;
          }
          persistAndFlash(true);
        });
      }

      if (customForm && customInput && tagsWrap) {
        customForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var val = customInput.value.trim().slice(0, 12);
          if (!val) return;
          if (currentTags.indexOf(val) === -1) {
            if (currentTags.length >= 6) {
              showToast('每輛車最多可附加 6 個標籤');
              return;
            }
            currentTags.push(val);
            var existing = Array.prototype.find.call(tagsWrap.querySelectorAll('[data-note-tag]'), function (el) {
              return el.getAttribute('data-note-tag') === val;
            });
            if (existing) {
              existing.classList.add('is-active');
              existing.setAttribute('aria-pressed', 'true');
            } else {
              var newPill = document.createElement('button');
              newPill.type = 'button';
              newPill.className = 'modal-tag-pill is-active';
              newPill.setAttribute('data-note-tag', val);
              newPill.setAttribute('aria-pressed', 'true');
              newPill.textContent = val;
              tagsWrap.insertBefore(newPill, customForm);
            }
            persistAndFlash(true);
          }
          customInput.value = '';
        });
      }

      if (noteInput) {
        noteInput.addEventListener('input', function () {
          if (statusEl) statusEl.textContent = '儲存中...';
          persistAndFlash(false);
        });
        noteInput.addEventListener('blur', function () {
          persistAndFlash(true);
        });
      }
    })();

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

    var modalShareCarBtn = document.getElementById('modal-share-car-btn');
    if (modalShareCarBtn) {
      modalShareCarBtn.addEventListener('click', function () {
        copyTextToClipboard(
          buildCarShareUrl(car.id),
          '已複製「' + car.brand + ' ' + car.model + '」專屬連結'
        );
      });
    }

    body.querySelectorAll('[data-rival-img]').forEach(function (imgEl) {
      var rObj = getCarById(imgEl.getAttribute('data-rival-img'));
      if (rObj) bindImageFallback(imgEl, rObj);
    });
    body.querySelectorAll('[data-rival-open]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var rId = btn.getAttribute('data-rival-open');
        openCarModal(rId, btn, 'specs');
      });
    });
    body.querySelectorAll('[data-rival-h2h]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var rId = btn.getAttribute('data-rival-h2h');
        var rObj = getCarById(rId);
        if (!rObj) return;
        state.compareIds = [car.id, rId];
        saveCompareIds();
        updateDuelCountUI();
        renderGarage();
        renderCompareDashboard();
        closeCarModal();
        scrollToSection('compare');
        showToast('已啟動 ' + car.model + ' vs ' + rObj.model + ' 1v1 對決');
      });
    });

    var duelAllBtn = document.getElementById('modal-rivals-duel-all-btn');
    if (duelAllBtn) {
      duelAllBtn.addEventListener('click', function () {
        var rivalsNow = getSimilarRivals(car, Math.max(1, MAX_COMPARE - 1));
        state.compareIds = [car.id].concat(rivalsNow.map(function (x) { return x.id; })).slice(0, MAX_COMPARE);
        saveCompareIds();
        updateDuelCountUI();
        renderGarage();
        renderCompareDashboard();
        closeCarModal();
        scrollToSection('compare');
        showToast('已載入「' + car.model + '」與 ' + (state.compareIds.length - 1) + ' 輛同級對手對決');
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
    clearCarParamFromUrl();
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
      ? U().formatPriceRange(
          Math.min.apply(null, priced.map(function (c) { return c.priceUsdK; })),
          Math.max.apply(null, priced.map(function (c) { return c.priceUsdK; }))
        )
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

    var brandMetricState = {
      view: 'bars',
      metric: 'hp'
    };

    var globalAvgHp = cars.reduce(function (s, c) { return s + (c.horsepower || 0); }, 0) / Math.max(1, cars.length);
    var globalAvgAccel = cars.reduce(function (s, c) { return s + (c.accelZeroToHundred || 0); }, 0) / Math.max(1, cars.length);
    var globalAvgSpeed = cars.reduce(function (s, c) { return s + (c.topSpeed || 0); }, 0) / Math.max(1, cars.length);
    var globalAvgPwr = cars.reduce(function (s, c) { return s + (c.powerToWeight || 0); }, 0) / Math.max(1, cars.length);
    var globalPricedAll = cars.filter(function (c) { return typeof c.priceUsdK === 'number'; });
    var globalAvgPrice = globalPricedAll.length
      ? globalPricedAll.reduce(function (s, c) { return s + c.priceUsdK; }, 0) / globalPricedAll.length
      : 0;

    var metricDefs = {
      hp: {
        label: '馬力',
        better: 'max',
        globalAvg: globalAvgHp,
        getVal: function (c) { return typeof c.horsepower === 'number' ? c.horsepower : null; },
        format: function (v) { return u.formatPower(v); }
      },
      accel: {
        label: u.getZeroToHundredLabel().replace(' km/h', '').replace(' mph', '') + ' 加速',
        better: 'min',
        globalAvg: globalAvgAccel,
        getVal: function (c) { return typeof c.accelZeroToHundred === 'number' ? c.accelZeroToHundred : null; },
        format: function (v) { return Number(v).toFixed(2).replace(/0$/, '') + ' 秒'; }
      },
      speed: {
        label: '極速',
        better: 'max',
        globalAvg: globalAvgSpeed,
        getVal: function (c) { return typeof c.topSpeed === 'number' ? c.topSpeed : null; },
        format: function (v) { return u.formatSpeed(v); }
      },
      pwr: {
        label: '推重比',
        better: 'max',
        globalAvg: globalAvgPwr,
        getVal: function (c) { return typeof c.powerToWeight === 'number' ? c.powerToWeight : null; },
        format: function (v) { return u.formatPowerToWeight(v); }
      },
      price: {
        label: '參考售價',
        better: 'min',
        globalAvg: globalAvgPrice,
        getVal: function (c) { return typeof c.priceUsdK === 'number' ? c.priceUsdK : null; },
        format: function (v) { return u.formatPrice(v); }
      }
    };

    var catClass = 'brand-cat-' + escapeHtml(first.brandCategory || 'euro-icons');

    function buildBrandBarsHtml(metricKey) {
      var def = metricDefs[metricKey] || metricDefs.hp;
      var items = brandCars
        .map(function (c) { return { car: c, val: def.getVal(c) }; })
        .filter(function (x) { return typeof x.val === 'number' && x.val > 0; });

      if (!items.length) {
        return '<p class="brand-compare-empty">此品牌車款暫無此指標數據</p>';
      }

      items.sort(function (a, b) {
        return def.better === 'min' ? a.val - b.val : b.val - a.val;
      });

      var vals = items.map(function (x) { return x.val; });
      var maxVal = Math.max.apply(null, vals.concat([def.globalAvg || 0])) || 1;
      var minVal = Math.min.apply(null, vals.concat([def.globalAvg || vals[0]])) || 0.1;

      function toBarPct(val) {
        if (def.better === 'min') {
          return Math.max(12, Math.min(100, Math.round((minVal / Math.max(0.01, val)) * 100)));
        }
        return Math.max(10, Math.min(100, Math.round((val / maxVal) * 100)));
      }

      var avgPct = def.globalAvg > 0 ? toBarPct(def.globalAvg) : null;
      var avgNote = def.better === 'min' ? '（越短越強，條越長越領先）' : '（相對陣容與全站均標）';

      return (
        '<div class="brand-bars-meta">' +
        '<span>排序：最佳優先 ' + avgNote + '</span>' +
        (def.globalAvg > 0 ? '<span class="brand-avg-pill tabular-nums">全站均標：' + escapeHtml(def.format(def.globalAvg)) + '</span>' : '') +
        '</div>' +
        '<div class="brand-power-bars">' +
        items.map(function (item, idx) {
          var pct = toBarPct(item.val);
          var isLead = idx === 0;
          return (
            '<button type="button" class="brand-power-row' + (isLead ? ' is-leader' : '') + '" data-brand-bar-car="' + escapeHtml(item.car.id) + '" title="檢視 ' + escapeHtml(item.car.model) + ' 規格檔案">' +
            '<span class="brand-power-name">' + (isLead ? '<span class="brand-lead-dot" aria-hidden="true"></span>' : '') + escapeHtml(item.car.model) + '</span>' +
            '<div class="brand-power-track">' +
            '<span class="brand-power-fill ' + catClass + '" style="width:' + pct + '%"></span>' +
            (avgPct !== null ? '<span class="brand-avg-line" style="left:' + avgPct + '%" aria-hidden="true"></span>' : '') +
            '</div>' +
            '<span class="brand-power-val tabular-nums">' + escapeHtml(def.format(item.val)) + '</span>' +
            '</button>'
          );
        }).join('') +
        '</div>'
      );
    }

    function buildBrandMatrixHtml() {
      var bestHp = Math.max.apply(null, brandCars.map(function (c) { return c.horsepower || 0; }));
      var bestAccel = Math.min.apply(null, brandCars.map(function (c) { return c.accelZeroToHundred || 999; }));
      var bestSpeed = Math.max.apply(null, brandCars.map(function (c) { return c.topSpeed || 0; }));
      var bestPwr = Math.max.apply(null, brandCars.map(function (c) { return c.powerToWeight || 0; }));
      var pricedVals = brandCars.filter(function (c) { return typeof c.priceUsdK === 'number'; }).map(function (c) { return c.priceUsdK; });
      var bestPrice = pricedVals.length ? Math.min.apply(null, pricedVals) : null;

      return (
        '<div class="brand-matrix-wrap">' +
        '<table class="brand-matrix-table">' +
        '<thead><tr>' +
        '<th>車款</th><th>年式</th><th>動力</th><th>馬力</th><th>' + escapeHtml(u.getZeroToHundredLabel().replace(' km/h', '').replace(' mph', '')) + '</th><th>極速</th><th>推重比</th><th>售價</th><th>車庫</th>' +
        '</tr></thead>' +
        '<tbody>' +
        brandCars.map(function (c) {
          var inDg = state.dgSelectedIds.indexOf(c.id) !== -1;
          var isBestHp = c.horsepower === bestHp;
          var isBestAccel = c.accelZeroToHundred === bestAccel;
          var isBestSpeed = c.topSpeed === bestSpeed;
          var isBestPwr = c.powerToWeight === bestPwr;
          var isBestPrice = bestPrice !== null && c.priceUsdK === bestPrice;
          return (
            '<tr>' +
            '<td><button type="button" class="brand-matrix-car-btn" data-open-car-id="' + escapeHtml(c.id) + '">' + escapeHtml(c.model) + '</button></td>' +
            '<td class="tabular-nums">' + escapeHtml(String(c.year || '—')) + '</td>' +
            '<td>' + escapeHtml(c.powertrainLabel || '—') + '</td>' +
            '<td class="tabular-nums' + (isBestHp ? ' is-best' : '') + '">' + escapeHtml(u.formatPower(c.horsepower)) + '</td>' +
            '<td class="tabular-nums' + (isBestAccel ? ' is-best' : '') + '">' + escapeHtml(u.formatAccel(c.accelZeroToHundred)) + '</td>' +
            '<td class="tabular-nums' + (isBestSpeed ? ' is-best' : '') + '">' + escapeHtml(u.formatSpeed(c.topSpeed)) + '</td>' +
            '<td class="tabular-nums' + (isBestPwr ? ' is-best' : '') + '">' + escapeHtml(u.formatPowerToWeight(c.powerToWeight)) + '</td>' +
            '<td class="tabular-nums' + (isBestPrice ? ' is-best' : '') + '">' + (typeof c.priceUsdK === 'number' ? escapeHtml(u.formatPrice(c.priceUsdK)) : '—') + '</td>' +
            '<td><button type="button" class="brand-mini-dg-btn' + (inDg ? ' is-in-dg' : '') + '" data-brand-dg-id="' + escapeHtml(c.id) + '">' + (inDg ? '已入庫' : '+ 車庫') + '</button></td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody>' +
        '</table>' +
        '</div>'
      );
    }

    var modelsHtml = brandCars
      .map(function (c) {
        var ringRank = ringInfo.map[c.id];
        var ringLabel = ringRank ? '北環 #' + String(ringRank).padStart(2, '0') + ' · ' + c.nurburgring.lapDisplay : '無官方北環計時';
        var inDg = state.dgSelectedIds.indexOf(c.id) !== -1;
        var inDuel = state.compareIds.indexOf(c.id) !== -1;
        return (
          '<article class="brand-model-card">' +
          '<div class="brand-model-media">' +
          '<img src="' + escapeHtml(c.image) + '" alt="' + escapeHtml(c.brand + ' ' + c.model) + '" loading="lazy" referrerpolicy="no-referrer" data-brand-car-img="' + escapeHtml(c.id) + '" />' +
          '<span class="brand-model-year tabular-nums">' + escapeHtml(String(c.year || '')) + '</span>' +
          '</div>' +
          '<div class="brand-model-body">' +
          '<div class="brand-model-meta">' + escapeHtml(c.country + ' · ' + c.powertrainLabel) + (typeof c.priceUsdK === 'number' ? ' · ' + escapeHtml(u.formatPrice(c.priceUsdK)) : '') + '</div>' +
          '<h4 class="brand-model-title">' + escapeHtml(c.model) + '</h4>' +
          '<p class="brand-model-engine">' + escapeHtml(c.engine) + '</p>' +
          '<div class="brand-model-specs tabular-nums">' +
          '<div><span class="spec-label">馬力</span><strong>' + u.formatPower(c.horsepower) + '</strong></div>' +
          '<div><span class="spec-label">' + u.getZeroToHundredLabel().replace(' km/h', '').replace(' mph', '') + '</span><strong>' + u.formatAccel(c.accelZeroToHundred) + '</strong></div>' +
          '<div><span class="spec-label">極速</span><strong>' + u.formatSpeed(c.topSpeed) + '</strong></div>' +
          '</div>' +
          '<div class="brand-model-ring-line tabular-nums">' + escapeHtml(ringLabel) + '</div>' +
          '<div class="brand-model-foot">' +
          '<button type="button" class="btn btn-secondary brand-model-open-btn" data-open-car-id="' + escapeHtml(c.id) + '">規格</button>' +
          '<button type="button" class="btn ' + (inDuel ? 'btn-primary' : 'btn-subtle') + ' brand-model-action-btn" data-brand-duel-id="' + escapeHtml(c.id) + '">' + (inDuel ? '對決中' : '+ 對決') + '</button>' +
          '<button type="button" class="btn ' + (inDg ? 'btn-primary is-in-dg' : 'btn-subtle') + ' brand-model-action-btn" data-brand-dg-id="' + escapeHtml(c.id) + '">' + (inDg ? '已入庫' : '+ 車庫') + '</button>' +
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

    function countBrandInDg() {
      return brandCars.filter(function (c) { return state.dgSelectedIds.indexOf(c.id) !== -1; }).length;
    }

    function getBatchBtnLabel() {
      var inCount = countBrandInDg();
      var tier = getDreamTier(state.dgTier);
      if (inCount === brandCars.length) {
        return '已全數入庫（' + tier.title + '）';
      }
      if (inCount > 0) {
        return '加入其餘車款（已入庫 ' + inCount + '/' + brandCars.length + '）';
      }
      return '一鍵加入夢幻車庫';
    }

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
      '<button type="button" id="brand-dg-batch-btn" class="btn btn-secondary">' + escapeHtml(getBatchBtnLabel()) + '</button>' +
      '<button type="button" id="brand-filter-garage-btn" class="btn btn-subtle">於車庫篩選「' + escapeHtml(brandName) + '」</button>' +
      '</div>' +
      '</div>' +
      '<div class="brand-kpi-grid tabular-nums">' +
      '<div class="brand-kpi-card"><span class="spec-label">品牌平均馬力</span><strong>' + u.formatPower(avgHp) + '</strong></div>' +
      '<div class="brand-kpi-card"><span class="spec-label">平均 ' + u.getZeroToHundredLabel() + '</span><strong>' + avgAccel.toFixed(2) + ' 秒</strong></div>' +
      '<div class="brand-kpi-card"><span class="spec-label">最高收錄極速</span><strong>' + u.formatSpeed(maxSpeed) + '</strong></div>' +
      '<div class="brand-kpi-card"><span class="spec-label">平均推重比</span><strong>' + u.formatPowerToWeight(avgPwr) + '</strong></div>' +
      '</div>' +
      (brandCars.length >= 2
        ? '<section class="brand-power-section" aria-label="同品牌代表車款陣容對比">' +
          '<div class="brand-compare-head">' +
          '<h3 class="brand-section-title">代表車款陣容對比</h3>' +
          '<div class="brand-view-tabs" role="tablist" aria-label="陣容對比檢視模式">' +
          '<button type="button" class="brand-tab-btn is-active" role="tab" aria-selected="true" data-brand-view="bars">指標分布</button>' +
          '<button type="button" class="brand-tab-btn" role="tab" aria-selected="false" data-brand-view="matrix">規格橫比表</button>' +
          '</div>' +
          '</div>' +
          '<div class="brand-metric-pills" id="brand-metric-pills" role="group" aria-label="選擇比較指標">' +
          Object.keys(metricDefs).map(function (key) {
            return '<button type="button" class="brand-metric-pill' + (key === 'hp' ? ' is-active' : '') + '" data-brand-metric="' + key + '">' + escapeHtml(metricDefs[key].label) + '</button>';
          }).join('') +
          '</div>' +
          '<div id="brand-compare-stage"></div>' +
          '</section>'
        : '') +
      '<section class="brand-models-section" aria-label="收錄車款一覽">' +
      '<h3 class="brand-section-title">品牌代表車款（' + brandCars.length + ' 輛）</h3>' +
      '<div class="brand-model-grid">' +
      modelsHtml +
      '</div>' +
      '</section>' +
      heritageHtml;

    function syncBrandActionButtons() {
      var batchBtn = document.getElementById('brand-dg-batch-btn');
      if (batchBtn) {
        batchBtn.textContent = getBatchBtnLabel();
        batchBtn.classList.toggle('is-in-dg', countBrandInDg() === brandCars.length);
      }
      body.querySelectorAll('[data-brand-dg-id]').forEach(function (btn) {
        var cid = btn.getAttribute('data-brand-dg-id');
        var inDg = state.dgSelectedIds.indexOf(cid) !== -1;
        btn.classList.toggle('is-in-dg', inDg);
        if (btn.classList.contains('brand-model-action-btn')) {
          btn.classList.toggle('btn-primary', inDg);
          btn.classList.toggle('btn-subtle', !inDg);
        }
        btn.textContent = inDg ? '已入庫' : '+ 車庫';
      });
      body.querySelectorAll('[data-brand-duel-id]').forEach(function (btn) {
        var cid = btn.getAttribute('data-brand-duel-id');
        var inDuel = state.compareIds.indexOf(cid) !== -1;
        btn.classList.toggle('btn-primary', inDuel);
        btn.classList.toggle('btn-subtle', !inDuel);
        btn.textContent = inDuel ? '對決中' : '+ 對決';
      });
    }

    function bindBrandStageHandlers(stageEl) {
      if (!stageEl) return;
      stageEl.querySelectorAll('[data-brand-bar-car]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = btn.getAttribute('data-brand-bar-car');
          closeBrandModal(true);
          openCarModal(cid, state.brandLastFocusedEl || btn, null, brandCarIds, brandName + ' 品牌專頁');
        });
      });
      stageEl.querySelectorAll('[data-open-car-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = btn.getAttribute('data-open-car-id');
          closeBrandModal(true);
          openCarModal(cid, state.brandLastFocusedEl || btn, null, brandCarIds, brandName + ' 品牌專頁');
        });
      });
      stageEl.querySelectorAll('[data-brand-dg-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          toggleDreamGarageFromModal(btn.getAttribute('data-brand-dg-id'));
          syncBrandActionButtons();
        });
      });
    }

    function renderBrandCompareStage() {
      var stageEl = document.getElementById('brand-compare-stage');
      var pillsEl = document.getElementById('brand-metric-pills');
      if (!stageEl) return;
      if (pillsEl) {
        pillsEl.hidden = brandMetricState.view !== 'bars';
      }
      stageEl.innerHTML = brandMetricState.view === 'matrix'
        ? buildBrandMatrixHtml()
        : buildBrandBarsHtml(brandMetricState.metric);
      bindBrandStageHandlers(stageEl);
    }

    renderBrandCompareStage();

    body.querySelectorAll('[data-brand-view]').forEach(function (tabBtn) {
      tabBtn.addEventListener('click', function () {
        brandMetricState.view = tabBtn.getAttribute('data-brand-view');
        body.querySelectorAll('[data-brand-view]').forEach(function (b) {
          var active = b === tabBtn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        renderBrandCompareStage();
      });
    });

    body.querySelectorAll('[data-brand-metric]').forEach(function (pillBtn) {
      pillBtn.addEventListener('click', function () {
        brandMetricState.metric = pillBtn.getAttribute('data-brand-metric');
        body.querySelectorAll('[data-brand-metric]').forEach(function (b) {
          b.classList.toggle('is-active', b === pillBtn);
        });
        renderBrandCompareStage();
      });
    });

    body.querySelectorAll('[data-brand-car-img]').forEach(function (imgEl) {
      var cid = imgEl.getAttribute('data-brand-car-img');
      var cObj = getCarById(cid);
      if (cObj) bindImageFallback(imgEl, cObj);
    });

    body.querySelectorAll('.brand-model-grid [data-open-car-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cid = btn.getAttribute('data-open-car-id');
        closeBrandModal(true);
        openCarModal(cid, state.brandLastFocusedEl || btn, null, brandCarIds, brandName + ' 品牌專頁');
      });
    });

    body.querySelectorAll('.brand-model-grid [data-brand-duel-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cid = btn.getAttribute('data-brand-duel-id');
        var wasIn = state.compareIds.indexOf(cid) !== -1;
        if (wasIn && state.compareIds.length <= 2) {
          closeBrandModal(true);
          scrollToSection('compare');
          return;
        }
        toggleCompareCar(cid);
        syncBrandActionButtons();
        var cObj = getCarById(cid);
        if (cObj) {
          var nowIn = state.compareIds.indexOf(cid) !== -1;
          showToast(nowIn ? '已將 ' + cObj.model + ' 加入性能對決' : '已將 ' + cObj.model + ' 移出性能對決');
        }
      });
    });

    body.querySelectorAll('.brand-model-grid [data-brand-dg-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cid = btn.getAttribute('data-brand-dg-id');
        toggleDreamGarageFromModal(cid);
        syncBrandActionButtons();
      });
    });

    var brandDgBatchBtn = document.getElementById('brand-dg-batch-btn');
    if (brandDgBatchBtn) {
      brandDgBatchBtn.addEventListener('click', function () {
        var tier = getDreamTier(state.dgTier);
        var stats = calcDreamSquadStats(getDreamSelectedCars(), tier);
        var remainingSlots = Math.max(0, tier.slots - state.dgSelectedIds.length);
        var remainingBudget = Math.max(0, stats.remainingK);

        if (countBrandInDg() === brandCars.length) {
          showToast('「' + brandName + '」收錄車款皆已在「' + tier.title + '」中');
          return;
        }
        if (remainingSlots <= 0) {
          showToast('「' + tier.title + '」車位已滿（' + tier.slots + ' 輛），請先移出車款再加入');
          return;
        }

        var candidates = brandCars
          .filter(function (c) { return state.dgSelectedIds.indexOf(c.id) === -1; })
          .sort(function (a, b) { return (b.horsepower || 0) - (a.horsepower || 0); });
        var added = [];
        candidates.forEach(function (c) {
          var priceK = typeof c.priceUsdK === 'number' ? c.priceUsdK : 0;
          if (added.length < remainingSlots && priceK <= remainingBudget) {
            state.dgSelectedIds.push(c.id);
            remainingBudget -= priceK;
            added.push(c);
          }
        });

        if (!added.length) {
          showToast('「' + tier.title + '」剩餘預算不足（尚餘 ' + formatPriceUsd(remainingBudget) + '），無法容納此品牌車款');
          return;
        }

        saveDreamGarageStore();
        renderDreamGarageSection();
        syncBrandActionButtons();
        showToast('已將「' + brandName + '」' + added.length + ' 輛車款加入「' + tier.title + '」（' + state.dgSelectedIds.length + '/' + tier.slots + '）');
      });
    }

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
        state.driveGroup = 'all';
        state.bodyStyle = 'all';
        state.era = 'all';
        state.ringOnly = false;
        state.brandCategory = 'all';
        state.brandName = brandName;
        state.search = '';
        state.garageLimit = getInitialGarageLimit();
        var searchEl = document.getElementById('car-search');
        if (searchEl) searchEl.value = '';
        var brandSel = document.getElementById('brand-select');
        if (brandSel) brandSel.value = brandName;
        syncSegmentedButtons('#region-filters', 'data-region', 'all');
        syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
        syncSegmentedButtons('#drive-filters', 'data-drive', 'all');
        syncSegmentedButtons('#body-style-filters', 'data-body-style', 'all');
        syncSegmentedButtons('#era-filters', 'data-era', 'all');
        syncRingOnlyButton();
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
    var anyOpen = Array.prototype.some.call(
      document.querySelectorAll('.modal-backdrop'),
      function (el) { return !el.hidden; }
    );
    if (!anyOpen) {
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
      var sideFill = document.getElementById('side-chapter-fill');
      if (sideFill) {
        sideFill.style.height = pct.toFixed(2) + '%';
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
     車庫篩選條件網址同步、觸控滑動切車、品牌索引牆與全站搜尋
     ======================================================================== */

  var FILTER_PARAM_KEYS = ['region', 'pt', 'drive', 'body', 'era', 'ring', 'bcat', 'brand', 'q', 'sort', 'view'];

  function buildGarageFilterShareUrl() {
    var base = window.location.href.split('#')[0].split('?')[0];
    var params = new URLSearchParams();
    if (state.garageView === 'favorites') params.set('view', 'favorites');
    if (state.region !== 'all') params.set('region', state.region);
    if (state.powertrain !== 'all') params.set('pt', state.powertrain);
    if (state.driveGroup !== 'all') params.set('drive', state.driveGroup);
    if (state.bodyStyle !== 'all') params.set('body', state.bodyStyle);
    if (state.era !== 'all') params.set('era', state.era);
    if (state.ringOnly) params.set('ring', '1');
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
      if (state.driveGroup !== 'all') params.set('drive', state.driveGroup);
      if (state.bodyStyle !== 'all') params.set('body', state.bodyStyle);
      if (state.era !== 'all') params.set('era', state.era);
      if (state.ringOnly) params.set('ring', '1');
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
      var validDrives = ['all', 'awd', 'rwd', 'fwd'];
      var validBodies = ['all', 'coupe', 'hatch', 'sedan', 'wagon', 'suv', 'roadster'];
      var validEras = ['all', '2020s', '2010s', '2000s', '1990s', 'pre1990', 'modern', 'classic'];
      var validCats = ['all'].concat(brandCategories.map(function (c) { return c.key; }));
      var validSorts = ['hp-desc', 'accel-asc', 'quarter-asc', 'speed-desc', 'pwr-desc', 'ring-asc', 'price-asc'];

      var matchedAny = false;
      var region = params.get('region');
      if (region && validRegions.indexOf(region) !== -1) { state.region = region; matchedAny = true; }
      var pt = params.get('pt');
      if (pt && validPts.indexOf(pt) !== -1) { state.powertrain = pt; matchedAny = true; }
      var drive = params.get('drive');
      if (drive && validDrives.indexOf(drive) !== -1) { state.driveGroup = drive; matchedAny = true; }
      var body = params.get('body');
      if (body && validBodies.indexOf(body) !== -1) { state.bodyStyle = body; matchedAny = true; }
      var era = params.get('era');
      if (era && validEras.indexOf(era) !== -1) { state.era = era; matchedAny = true; }
      if (params.get('ring') === '1') { state.ringOnly = true; matchedAny = true; }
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
        syncSegmentedButtons('#drive-filters', 'data-drive', state.driveGroup);
        syncSegmentedButtons('#body-style-filters', 'data-body-style', state.bodyStyle);
        syncSegmentedButtons('#era-filters', 'data-era', state.era);
        syncRingOnlyButton();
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
    revealCardsInContainer(grid, '.brand-dir-card');
  }

  function getQuickSearchCommands() {
    return [
      {
        id: 'passport',
        title: '開啟個人護照與本機資料',
        meta: '檢視收藏統計、里程碑徽章與 JSON 備份還原',
        keywords: '護照 統計 徽章 備份 還原 資料 passport backup json'
      },
      {
        id: 'passport-export-png',
        title: '匯出個人車迷護照圖卡 PNG',
        meta: '一鍵生成收藏統計與動力偏好分享圖卡',
        keywords: '護照 圖卡 匯出 png 分享 統計報告 passport export'
      },
      {
        id: 'backup-export-json',
        title: '一鍵下載本機紀錄備份檔 (JSON)',
        meta: '打包收藏、筆記標籤、夢幻車庫與盲測紀錄',
        keywords: '備份 下載 匯出 json 跨裝置 backup export'
      },
      {
        id: 'quiz-endless',
        title: '開始性能盲測挑戰（無盡連勝）',
        meta: '二選一比較加速、馬力、極速、售價與北環圈速',
        keywords: '盲測 挑戰 問答 測驗 連勝 誰更快 quiz'
      },
      {
        id: 'quiz-sprint',
        title: '開始十題競速賽（性能盲測）',
        meta: '十題計時積分挑戰並可匯出戰績 PNG 圖卡',
        keywords: '十題 競速 限時 盲測 挑戰 戰績 sprint quiz'
      },
      {
        id: 'favorites',
        title: '前往我的收藏清單',
        meta: '檢視已收藏車款並使用個人標籤篩選',
        keywords: '收藏 喜歡 筆記 標籤 favorites bookmarks'
      },
      {
        id: 'dream-garage',
        title: '前往夢幻車庫組隊挑戰',
        meta: '在預算限制內配置 S 級夢幻車庫陣容',
        keywords: '夢幻車庫 組隊 預算 挑戰 dream garage'
      },
      {
        id: 'nurburgring',
        title: '前往紐柏林北環圈速排行',
        meta: '官方單圈排行榜與雙車 20.832 km 距離差距換算',
        keywords: '紐柏林 北環 賽道 單圈 圈速 nurburgring'
      },
      {
        id: 'toggle-theme',
        title: state.theme === 'light' ? '切換為深色主題' : '切換為淺色主題',
        meta: '即時切換全站深淺配色與圖表風格',
        keywords: '主題 深色 淺色 配色 夜間 日間 theme dark light'
      },
      {
        id: 'shortcuts',
        title: '查看鍵盤快捷鍵說明 (?)',
        meta: '檢視全站搜尋、彈窗切換與收藏快捷鍵',
        keywords: '快捷鍵 鍵盤 說明 help shortcuts'
      }
    ];
  }

  function buildQuickSearchItems(query) {
    var q = (query || '').trim().toLowerCase();
    var allBrands = getBrandDirectoryEntries();
    var commands = getQuickSearchCommands();
    var items = [];

    if (!q) {
      // 空查詢優先顯示高頻指令、近期瀏覽車款、熱門產地與品牌
      commands.slice(0, 4).forEach(function (cmd) {
        items.push({
          type: 'command',
          group: '快捷指令',
          title: cmd.title,
          meta: cmd.meta,
          value: cmd.id
        });
      });

      if (state.recentIds.length) {
        state.recentIds.slice(0, 3).forEach(function (rid) {
          var rc = getCarById(rid);
          if (!rc) return;
          var rNote = getCarNoteEntry(rc.id);
          items.push({
            type: 'car',
            group: '近期瀏覽車款',
            title: rc.brand + ' ' + rc.model,
            meta:
              rc.country +
              ' · ' +
              rc.year +
              ' 年 · ' +
              U().formatPower(rc.horsepower) +
              (rNote.tags.length ? ' · 標籤：' + rNote.tags.slice(0, 2).join(' / ') : ''),
            value: rc.id,
            thumb: rc.image
          });
        });
      }

      countriesData.slice(0, 3).forEach(function (co) {
        var coCount = cars.filter(function (c) { return c.country === co.country; }).length;
        items.push({
          type: 'country',
          group: '熱門產地國家',
          title: co.country,
          meta: co.countryEn + ' · ' + coCount + ' 輛代表車',
          value: co.country
        });
      });
      allBrands
        .slice()
        .sort(function (a, b) { return b.count - a.count || b.avgHp - a.avgHp; })
        .slice(0, 3)
        .forEach(function (b) {
          items.push({
            type: 'brand',
            group: '熱門汽車品牌',
            title: b.brand,
            meta: b.countries.join(' / ') + ' · ' + b.count + ' 輛 · ' + (b.brandCategoryLabel || ''),
            value: b.brand
          });
        });
      return items;
    }

    commands.forEach(function (cmd) {
      var chay = (cmd.title + ' ' + cmd.meta + ' ' + cmd.keywords).toLowerCase();
      if (chay.indexOf(q) !== -1) {
        items.push({
          type: 'command',
          group: '快捷指令',
          title: cmd.title,
          meta: cmd.meta,
          value: cmd.id
        });
      }
    });

    countriesData.forEach(function (co) {
      var hay = (co.country + ' ' + co.countryEn + ' ' + (co.hubCity || '')).toLowerCase();
      if (hay.indexOf(q) !== -1) {
        var coCount = cars.filter(function (c) { return c.country === co.country; }).length;
        items.push({
          type: 'country',
          group: '國家篩選',
          title: co.country,
          meta: co.countryEn + ' · 點擊於車庫顯示該國 ' + coCount + ' 輛車',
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
      var noteEntry = getCarNoteEntry(c.id);
      var tagStr = noteEntry.tags.join(' ');
      var noteStr = noteEntry.note || '';
      var hay = (
        c.brand + ' ' + c.model + ' ' + c.country + ' ' + c.countryEn + ' ' + c.city + ' ' +
        c.engine + ' ' + c.powertrainLabel + ' ' + (c.brandCategoryLabel || '') + ' ' +
        (c.bodyStyleLabel || '') + ' ' + (c.driveGroupLabel || '') + ' ' + (c.eraDecadeLabel || '') + ' ' +
        c.year + ' ' + tagStr + ' ' + noteStr
      ).toLowerCase();
      if (hay.indexOf(q) !== -1) {
        var matchedPersonal =
          (tagStr && tagStr.toLowerCase().indexOf(q) !== -1) ||
          (noteStr && noteStr.toLowerCase().indexOf(q) !== -1);
        var extraMeta = '';
        if (matchedPersonal) {
          if (noteEntry.tags.length && tagStr.toLowerCase().indexOf(q) !== -1) {
            extraMeta = ' · 標籤：' + noteEntry.tags.join(' / ');
          } else if (noteStr.trim()) {
            extraMeta = ' · 筆記：「' + noteStr.trim().slice(0, 22) + (noteStr.trim().length > 22 ? '…' : '') + '」';
          }
        }
        items.push({
          type: 'car',
          group: matchedPersonal ? '符合個人筆記 / 標籤' : '代表車款',
          title: c.brand + ' ' + c.model,
          meta: c.country + ' · ' + c.year + ' · ' + (c.bodyStyleLabel || '') + ' · ' + U().formatPower(c.horsepower) + extraMeta,
          value: c.id,
          thumb: c.image
        });
      }
    });

    return items.slice(0, 22);
  }

  function executeQuickSearchItem(item) {
    if (!item) return;
    closeQuickSearchModal(true);
    if (item.type === 'command') {
      switch (item.value) {
        case 'passport':
          openPassportModal(state.qsLastFocusedEl, 'stats');
          break;
        case 'passport-export-png':
          triggerPassportCardExport();
          break;
        case 'backup-export-json':
          exportBackupJsonFile();
          break;
        case 'quiz-endless':
          quizState.playMode = 'endless';
          document.querySelectorAll('#quiz-format-bar [data-quiz-format]').forEach(function (b) {
            var active = b.getAttribute('data-quiz-format') === 'endless';
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-selected', active ? 'true' : 'false');
          });
          openQuizModal(state.qsLastFocusedEl);
          break;
        case 'quiz-sprint':
          quizState.playMode = 'sprint';
          document.querySelectorAll('#quiz-format-bar [data-quiz-format]').forEach(function (b) {
            var active = b.getAttribute('data-quiz-format') === 'sprint';
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-selected', active ? 'true' : 'false');
          });
          openQuizModal(state.qsLastFocusedEl);
          break;
        case 'favorites':
          scrollToSection('favorites');
          break;
        case 'dream-garage':
          scrollToSection('dream-garage');
          break;
        case 'nurburgring':
          scrollToSection('nurburgring');
          break;
        case 'toggle-theme':
          applyTheme(state.theme === 'light' ? 'dark' : 'light', true);
          showToast('已切換為' + (state.theme === 'light' ? '淺色' : '深色') + '主題');
          break;
        case 'shortcuts':
          openShortcutsModal(state.qsLastFocusedEl);
          break;
      }
      return;
    }
    if (item.type === 'car') {
      openCarModal(item.value, state.qsLastFocusedEl, null, cars.map(function (c) { return c.id; }), '全站搜尋');
    } else if (item.type === 'brand') {
      openBrandModal(item.value, state.qsLastFocusedEl);
    } else if (item.type === 'country') {
      state.garageView = 'all';
      state.region = 'all';
      state.powertrain = 'all';
      state.driveGroup = 'all';
      state.bodyStyle = 'all';
      state.era = 'all';
      state.ringOnly = false;
      state.brandCategory = 'all';
      state.brandName = 'all';
      state.search = item.value;
      state.garageLimit = getInitialGarageLimit();
      var searchEl = document.getElementById('car-search');
      if (searchEl) searchEl.value = item.value;
      var brandSel = document.getElementById('brand-select');
      if (brandSel) brandSel.value = 'all';
      syncSegmentedButtons('#region-filters', 'data-region', 'all');
      syncSegmentedButtons('#powertrain-filters', 'data-powertrain', 'all');
      syncSegmentedButtons('#drive-filters', 'data-drive', 'all');
      syncSegmentedButtons('#body-style-filters', 'data-body-style', 'all');
      syncSegmentedButtons('#era-filters', 'data-era', 'all');
      syncRingOnlyButton();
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
      var typeBadge =
        item.type === 'command'
          ? '指令'
          : item.type === 'car'
          ? '車款'
          : item.type === 'brand'
          ? '品牌'
          : '國家';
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
    var anyOpen = Array.prototype.some.call(document.querySelectorAll('.modal-backdrop'), function (m) {
      return !m.hidden;
    });
    if (!anyOpen) {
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

  var NAV_ROUTE_GROUP_MAP = {
    overview: 'explore',
    'origin-map': 'explore',
    garage: 'explore',
    favorites: 'explore',
    compare: 'arena',
    nurburgring: 'arena',
    'dream-garage': 'arena',
    insights: 'insights',
    timeline: 'insights'
  };

  function closeAllNavDropdowns() {
    document.querySelectorAll('.nav-dropdown').forEach(function (menu) {
      menu.hidden = true;
    });
    document.querySelectorAll('.nav-group-trigger').forEach(function (btn) {
      btn.setAttribute('aria-expanded', 'false');
    });
  }

  function setActiveNav(sectionId) {
    var navId = sectionId === 'garage' && state.garageView === 'favorites' ? 'favorites' : sectionId;
    var activeGroup = NAV_ROUTE_GROUP_MAP[navId] || null;
    document.querySelectorAll('.nav-link[data-route], .nav-dropdown-item, .mobile-nav-link, .side-chapter-dot').forEach(function (link) {
      var isAct = link.getAttribute('data-route') === navId;
      link.classList.toggle('is-active', isAct);
      if (link.classList.contains('side-chapter-dot')) {
        if (isAct) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      }
    });
    document.querySelectorAll('.nav-group-trigger').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-nav-group-btn') === activeGroup);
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

    // 同步推薦篩選引導的預算區間文案為目前貨幣
    document.querySelectorAll('#finder-budget [data-finder-budget]').forEach(function (btn) {
      var key = btn.getAttribute('data-finder-budget');
      btn.textContent = u.getBudgetLabel(key);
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
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', nextTheme === 'light' ? '#f4f6f9' : '#0b0e14');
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
    renderNurburgringSection();
    renderInsightsSection();
    renderTimelineSection();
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
    renderNurburgringSection();
    renderInsightsSection();
    renderValueAnalysis();
    renderTimelineSection();
    renderDreamGarageSection();
    renderScatterSection();
    renderBrandDirectory();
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
    // 導覽分組下拉選單
    document.querySelectorAll('[data-nav-group-btn]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var groupKey = btn.getAttribute('data-nav-group-btn');
        var menu = document.getElementById('nav-menu-' + groupKey);
        if (!menu) return;
        var willOpen = menu.hidden;
        closeAllNavDropdowns();
        closeUnitPopover();
        menu.hidden = !willOpen;
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      });
    });

    document.querySelectorAll('.nav-dropdown').forEach(function (menu) {
      menu.addEventListener('click', function (e) {
        e.stopPropagation();
      });
    });

    document.addEventListener('click', function () {
      closeAllNavDropdowns();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeAllNavDropdowns();
      }
    });

    // 導覽與錨點跳轉
    document.querySelectorAll('[data-route], [data-route-jump]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        var targetId = el.getAttribute('data-route') || el.getAttribute('data-route-jump');
        if (targetId) {
          e.preventDefault();
          closeAllNavDropdowns();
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
        closeAllNavDropdowns();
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
        state.garageLimit = getInitialGarageLimit();
        syncSegmentedButtons('#region-filters', 'data-region', state.region);
        renderGarage();
      });
    });

    // 動力形式篩選
    document.querySelectorAll('#powertrain-filters [data-powertrain]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.powertrain = btn.getAttribute('data-powertrain');
        state.garageLimit = getInitialGarageLimit();
        syncSegmentedButtons('#powertrain-filters', 'data-powertrain', state.powertrain);
        renderGarage();
      });
    });

    // 驅動方式篩選
    document.querySelectorAll('#drive-filters [data-drive]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.driveGroup = btn.getAttribute('data-drive');
        state.garageLimit = getInitialGarageLimit();
        syncSegmentedButtons('#drive-filters', 'data-drive', state.driveGroup);
        renderGarage();
      });
    });

    // 車身型式篩選
    document.querySelectorAll('#body-style-filters [data-body-style]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.bodyStyle = btn.getAttribute('data-body-style');
        state.garageLimit = getInitialGarageLimit();
        syncSegmentedButtons('#body-style-filters', 'data-body-style', state.bodyStyle);
        renderGarage();
      });
    });

    // 年代篩選（2020s / 2010s / 2000s / 1990s / ≤1989）
    document.querySelectorAll('#era-filters [data-era]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.era = btn.getAttribute('data-era');
        state.garageLimit = getInitialGarageLimit();
        syncSegmentedButtons('#era-filters', 'data-era', state.era);
        renderGarage();
      });
    });

    // 手機版進階篩選展開／收合
    var garageFiltersToggleBtn = document.getElementById('garage-filters-toggle-btn');
    if (garageFiltersToggleBtn) {
      garageFiltersToggleBtn.addEventListener('click', function () {
        state.garageFiltersExpanded = !state.garageFiltersExpanded;
        syncGarageMobileFilterToggle();
      });
    }

    // 紐柏林北環實測紀錄快速篩選
    var ringOnlyBtn = document.getElementById('ring-only-btn');
    if (ringOnlyBtn) {
      ringOnlyBtn.addEventListener('click', function () {
        state.ringOnly = !state.ringOnly;
        state.garageLimit = getInitialGarageLimit();
        syncRingOnlyButton();
        renderGarage();
      });
    }

    // 品牌分類與品牌篩選
    document.querySelectorAll('#brand-category-filters [data-brand-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.brandCategory = btn.getAttribute('data-brand-cat');
        state.garageLimit = getInitialGarageLimit();
        syncSegmentedButtons('#brand-category-filters', 'data-brand-cat', state.brandCategory);
        renderGarage();
      });
    });

    var brandSelect = document.getElementById('brand-select');
    if (brandSelect) {
      brandSelect.addEventListener('change', function () {
        state.brandName = brandSelect.value || 'all';
        state.garageLimit = getInitialGarageLimit();
        renderGarage();
      });
    }

    // 搜尋與排序（加入防抖動提升 250 輛車輸入流暢度）
    var searchInput = document.getElementById('car-search');
    var searchClearBtn = document.getElementById('car-search-clear-btn');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var val = searchInput.value;
        if (searchClearBtn) searchClearBtn.hidden = !val;
        if (state.searchDebounceTimer) {
          window.clearTimeout(state.searchDebounceTimer);
        }
        state.searchDebounceTimer = window.setTimeout(function () {
          state.search = val;
          state.garageLimit = getInitialGarageLimit();
          renderGarage();
        }, 120);
      });
    }
    if (searchClearBtn) {
      searchClearBtn.addEventListener('click', function () {
        if (state.searchDebounceTimer) window.clearTimeout(state.searchDebounceTimer);
        state.search = '';
        state.garageLimit = getInitialGarageLimit();
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        searchClearBtn.hidden = true;
        renderGarage();
      });
    }

    var sortSelect = document.getElementById('car-sort');
    if (sortSelect) {
      sortSelect.addEventListener('change', function () {
        state.garageSort = sortSelect.value;
        state.garageLimit = getInitialGarageLimit();
        renderGarage();
      });
    }

    // 車庫分批載入更多／顯示全部
    var loadMoreBtn = document.getElementById('garage-load-more-btn');
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', function () {
        state.garageLimit += getGarageBatchStep();
        renderGarage();
      });
    }
    var showAllBtn = document.getElementById('garage-show-all-btn');
    if (showAllBtn) {
      showAllBtn.addEventListener('click', function () {
        state.garageLimit = cars.length;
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

    // 性價比與推重比價值排行榜切換
    document.querySelectorAll('#value-metric-controls [data-value-metric]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.valueMetric = btn.getAttribute('data-value-metric');
        syncSegmentedButtons('#value-metric-controls', 'data-value-metric', state.valueMetric);
        renderValueAnalysis();
      });
    });
    document.querySelectorAll('#value-pt-controls [data-value-pt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.valuePowertrain = btn.getAttribute('data-value-pt');
        syncSegmentedButtons('#value-pt-controls', 'data-value-pt', state.valuePowertrain);
        renderValueAnalysis();
      });
    });
    document.querySelectorAll('#value-budget-controls [data-value-budget]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.valueBudget = btn.getAttribute('data-value-budget');
        syncSegmentedButtons('#value-budget-controls', 'data-value-budget', state.valueBudget);
        renderValueAnalysis();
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
        closeQuizModal();
        closeIosInstallModal();
        closePassportModal();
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
      window.CarCharts.renderRadarChart(radarContainer, radarLegend, chartCars, cars.concat([customCar]));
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

  /* ========================================================================
     紐柏林北環圈速排行與距離差距換算專區
     ======================================================================== */

  var RING_LENGTH_KM = 20.832;

  function getTimedRingCars() {
    return cars
      .filter(function (c) {
        return c.nurburgring && typeof c.nurburgring.lapSeconds === 'number' && c.nurburgring.lapSeconds > 0;
      })
      .slice()
      .sort(function (a, b) {
        return a.nurburgring.lapSeconds - b.nurburgring.lapSeconds;
      });
  }

  function formatRingSpeedKmh(lapSec) {
    return (RING_LENGTH_KM / (lapSec / 3600));
  }

  function formatRingDelta(sec) {
    if (Math.abs(sec) < 0.005) return '0.00 s';
    return (sec > 0 ? '+' : '-') + Math.abs(sec).toFixed(2) + ' s';
  }

  function renderRingKpis(timed) {
    var grid = document.getElementById('ring-kpi-grid');
    if (!grid || !timed.length) return;
    var u = U();
    var fastest = timed[0];
    var fastestEv = timed.find(function (c) { return c.powertrainType === 'ev'; });
    var fastestRwd = timed.find(function (c) { return c.driveGroup === 'rwd'; });
    var avgSec = timed.reduce(function (s, c) { return s + c.nurburgring.lapSeconds; }, 0) / timed.length;
    var avgMin = Math.floor(avgSec / 60);
    var avgRem = (avgSec % 60).toFixed(1).padStart(4, '0');
    var fastSpd = u.formatSpeed(formatRingSpeedKmh(fastest.nurburgring.lapSeconds));

    grid.innerHTML =
      '<div class="ring-kpi-card">' +
      '<span class="ring-kpi-label">全站最快紀錄</span>' +
      '<strong class="ring-kpi-value tabular-nums">' + escapeHtml(fastest.nurburgring.lapDisplay) + '</strong>' +
      '<span class="ring-kpi-sub">' + escapeHtml(fastest.brand + ' ' + fastest.model + ' · 均速 ' + fastSpd) + '</span>' +
      '</div>' +
      '<div class="ring-kpi-card">' +
      '<span class="ring-kpi-label">最快純電單圈</span>' +
      '<strong class="ring-kpi-value tabular-nums">' + escapeHtml(fastestEv ? fastestEv.nurburgring.lapDisplay : '—') + '</strong>' +
      '<span class="ring-kpi-sub">' + escapeHtml(fastestEv ? fastestEv.brand + ' ' + fastestEv.model : '無紀錄') + '</span>' +
      '</div>' +
      '<div class="ring-kpi-card">' +
      '<span class="ring-kpi-label">最快後驅 (RWD)</span>' +
      '<strong class="ring-kpi-value tabular-nums">' + escapeHtml(fastestRwd ? fastestRwd.nurburgring.lapDisplay : '—') + '</strong>' +
      '<span class="ring-kpi-sub">' + escapeHtml(fastestRwd ? fastestRwd.brand + ' ' + fastestRwd.model : '無紀錄') + '</span>' +
      '</div>' +
      '<div class="ring-kpi-card">' +
      '<span class="ring-kpi-label">實測收錄總數 · 均圈</span>' +
      '<strong class="ring-kpi-value tabular-nums">' + timed.length + ' 輛 · ' + avgMin + ':' + avgRem + '</strong>' +
      '<span class="ring-kpi-sub">跨越多代 20.6 / 20.832 km 賽道基準</span>' +
      '</div>';
  }

  function populateRingSelects(timed) {
    var selA = document.getElementById('ring-car-a');
    var selB = document.getElementById('ring-car-b');
    if (!selA || !selB || !timed.length) return;

    var ids = timed.map(function (c) { return c.id; });
    if (ids.indexOf(state.ringCarA) === -1) state.ringCarA = timed[0].id;
    if (ids.indexOf(state.ringCarB) === -1) state.ringCarB = (timed[6] || timed[1] || timed[0]).id;

    var optsHtml = timed
      .map(function (c, idx) {
        return (
          '<option value="' + escapeHtml(c.id) + '">' +
          '#' + (idx + 1) + ' ' + escapeHtml(c.brand + ' ' + c.model) + ' (' + escapeHtml(c.nurburgring.lapDisplay) + ')' +
          '</option>'
        );
      })
      .join('');
    selA.innerHTML = optsHtml;
    selB.innerHTML = optsHtml;
    selA.value = state.ringCarA;
    selB.value = state.ringCarB;
  }

  function renderRingGapResult(timed) {
    var el = document.getElementById('ring-gap-result');
    if (!el || !timed.length) return;
    var u = U();
    var carA = timed.find(function (c) { return c.id === state.ringCarA; }) || timed[0];
    var carB = timed.find(function (c) { return c.id === state.ringCarB; }) || timed[1] || timed[0];
    var secA = carA.nurburgring.lapSeconds;
    var secB = carB.nurburgring.lapSeconds;
    var faster = secA <= secB ? carA : carB;
    var slower = secA <= secB ? carB : carA;
    var fastSec = Math.min(secA, secB);
    var slowSec = Math.max(secA, secB);
    var deltaSec = slowSec - fastSec;

    var fastAvgMps = (RING_LENGTH_KM * 1000) / fastSec;
    var slowAvgMps = (RING_LENGTH_KM * 1000) / slowSec;
    var gapMeters = Math.round(slowAvgMps * deltaSec);
    var carLengths = Math.max(0, Math.round(gapMeters / 4.55));
    var slowPct = Math.max(4, Math.min(100, (fastSec / slowSec) * 100));

    el.innerHTML =
      '<div class="ring-gap-metrics">' +
      '<div class="ring-gap-stat">' +
      '<span class="ring-gap-stat-label">領先車款與單圈秒差</span>' +
      '<strong class="ring-gap-stat-value tabular-nums">' + (deltaSec < 0.01 ? '平手' : deltaSec.toFixed(2) + ' 秒') + '</strong>' +
      '<span class="ring-gap-stat-note">' + (deltaSec < 0.01 ? '兩車圈速完全相同' : escapeHtml(faster.brand + ' ' + faster.model) + ' 率先衝線') + '</span>' +
      '</div>' +
      '<div class="ring-gap-stat">' +
      '<span class="ring-gap-stat-label">衝線瞬間實際距離差</span>' +
      '<strong class="ring-gap-stat-value tabular-nums">' + gapMeters.toLocaleString() + ' 公尺</strong>' +
      '<span class="ring-gap-stat-note">約落後 ' + carLengths.toLocaleString() + ' 個車身（以車長 4.55 m 估算）</span>' +
      '</div>' +
      '<div class="ring-gap-stat">' +
      '<span class="ring-gap-stat-label">平均時速差（20.832 km）</span>' +
      '<strong class="ring-gap-stat-value tabular-nums">' + escapeHtml(u.formatSpeed(fastAvgMps * 3.6)) + '</strong>' +
      '<span class="ring-gap-stat-note">對照 ' + escapeHtml(u.formatSpeed(slowAvgMps * 3.6)) + '</span>' +
      '</div>' +
      '</div>' +
      '<div class="ring-track-visual">' +
      '<div class="ring-track-row">' +
      '<span class="ring-track-name">' + escapeHtml(faster.brand + ' ' + faster.model) + '</span>' +
      '<div class="ring-track-rail"><div class="ring-track-fill is-fast" style="width:100%"></div></div>' +
      '<span class="ring-track-time tabular-nums">' + escapeHtml(faster.nurburgring.lapDisplay) + '</span>' +
      '</div>' +
      '<div class="ring-track-row">' +
      '<span class="ring-track-name">' + escapeHtml(slower.brand + ' ' + slower.model) + '</span>' +
      '<div class="ring-track-rail"><div class="ring-track-fill is-slow" style="width:' + slowPct.toFixed(2) + '%"></div></div>' +
      '<span class="ring-track-time tabular-nums">' + escapeHtml(slower.nurburgring.lapDisplay) + '</span>' +
      '</div>' +
      '<p class="ring-track-caption">當領先車完成 20.832 km 衝線時，後方車款依平均均速推算已完成約 ' + slowPct.toFixed(1) + '% 賽程（尚餘約 ' + gapMeters.toLocaleString() + ' 公尺）。註：少數早期紀錄原為 20.6 km 傳統區段，本換算統一以 20.832 km 基準近似對照。</p>' +
      '</div>';
  }

  function renderRingBoard(timed) {
    var listEl = document.getElementById('ring-board-list');
    var statusEl = document.getElementById('ring-status');
    if (!listEl) return;
    var u = U();
    var q = (state.ringSearch || '').trim().toLowerCase();
    var fastestSec = timed.length ? timed[0].nurburgring.lapSeconds : 400;
    var slowestSec = timed.length ? timed[timed.length - 1].nurburgring.lapSeconds : 530;
    var spanSec = Math.max(10, slowestSec - fastestSec);

    var filtered = timed.filter(function (c) {
      if (state.ringPt !== 'all' && c.powertrainType !== state.ringPt) return false;
      if (state.ringDrive !== 'all' && c.driveGroup !== state.ringDrive) return false;
      if (q) {
        var hay = (c.brand + ' ' + c.model + ' ' + c.country + ' ' + (c.nurburgring.driver || '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (statusEl) {
      statusEl.textContent = '顯示 ' + filtered.length + ' / ' + timed.length + ' 輛實測紀錄';
    }

    if (!filtered.length) {
      listEl.innerHTML = '<div class="ring-gap-result" style="text-align:center;color:var(--text-muted);">目前條件下沒有符合的紐柏林北環實測紀錄。</div>';
      return;
    }

    var filteredIds = filtered.map(function (c) { return c.id; });
    listEl.innerHTML = filtered
      .map(function (c) {
        var rank = timed.indexOf(c) + 1;
        var sec = c.nurburgring.lapSeconds;
        var delta = sec - fastestSec;
        var pct = Math.max(16, 100 - ((sec - fastestSec) / spanSec) * 76);
        var fillCls = c.powertrainType === 'ev' ? ' is-ev' : c.powertrainType === 'hybrid' ? ' is-hybrid' : '';
        var isA = c.id === state.ringCarA;
        var isB = c.id === state.ringCarB;
        var avgSpd = u.formatSpeed(formatRingSpeedKmh(sec));

        return (
          '<article class="ring-row' + (isA ? ' is-selected-a' : '') + (isB ? ' is-selected-b' : '') + '">' +
          '<span class="ring-rank tabular-nums' + (rank <= 3 ? ' is-podium' : '') + '">' + String(rank).padStart(2, '0') + '</span>' +
          '<div class="ring-car-main">' +
          '<img class="ring-car-thumb" src="' + escapeHtml(c.image) + '" alt="' + escapeHtml(c.brand + ' ' + c.model) + '" loading="lazy" referrerpolicy="no-referrer" />' +
          '<div class="ring-car-info">' +
          '<strong class="ring-car-title">' + escapeHtml(c.brand + ' ' + c.model) + '</strong>' +
          '<span class="ring-car-meta">' + escapeHtml(c.country + ' · ' + c.year + ' · ' + c.powertrainLabel + ' · ' + (c.driveGroupLabel || c.drivetrain)) + '</span>' +
          '</div>' +
          '</div>' +
          '<div class="ring-bar-col">' +
          '<div class="ring-bar-track"><div class="ring-bar-fill' + fillCls + '" style="width:' + pct.toFixed(1) + '%"></div></div>' +
          '<span class="ring-bar-cfg">' + escapeHtml((c.nurburgring.driver || '原廠車手') + ' · ' + (c.nurburgring.trackConfig || '北環')) + '</span>' +
          '</div>' +
          '<div class="ring-time-col">' +
          '<strong class="ring-time-val tabular-nums">' + escapeHtml(c.nurburgring.lapDisplay) + '</strong>' +
          '<span class="ring-time-speed tabular-nums">均速 ' + escapeHtml(avgSpd) + '</span>' +
          '</div>' +
          '<div class="ring-delta-col tabular-nums">' + (rank === 1 ? '基準最快' : formatRingDelta(delta)) + '</div>' +
          '<div class="ring-row-actions">' +
          '<button type="button" class="ring-mini-btn' + (isA ? ' is-active-a' : '') + '" data-ring-set-a="' + escapeHtml(c.id) + '">基準 A</button>' +
          '<button type="button" class="ring-mini-btn' + (isB ? ' is-active-b' : '') + '" data-ring-set-b="' + escapeHtml(c.id) + '">挑戰 B</button>' +
          '<button type="button" class="ring-mini-btn" data-ring-inspect="' + escapeHtml(c.id) + '">規格</button>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    listEl.querySelectorAll('[data-ring-set-a]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.ringCarA = btn.getAttribute('data-ring-set-a');
        renderNurburgringSection();
      });
    });
    listEl.querySelectorAll('[data-ring-set-b]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.ringCarB = btn.getAttribute('data-ring-set-b');
        renderNurburgringSection();
      });
    });
    listEl.querySelectorAll('[data-ring-inspect]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openCarModal(btn.getAttribute('data-ring-inspect'), btn, 'ring', filteredIds, '北環圈速排行');
      });
    });
    revealCardsInContainer(listEl, '.ring-row');
  }

  function renderNurburgringSection() {
    var timed = getTimedRingCars();
    if (!timed.length) return;
    renderRingKpis(timed);
    populateRingSelects(timed);
    renderRingGapResult(timed);
    renderRingBoard(timed);
    revealCardsInContainer(document.getElementById('ring-kpi-grid'), '.ring-kpi-card');
  }

  function bindNurburgringEvents() {
    var selA = document.getElementById('ring-car-a');
    var selB = document.getElementById('ring-car-b');
    var swapBtn = document.getElementById('ring-swap-btn');
    var sendDuelBtn = document.getElementById('ring-send-duel-btn');
    var searchEl = document.getElementById('ring-search');

    if (selA) {
      selA.addEventListener('change', function () {
        state.ringCarA = selA.value;
        renderNurburgringSection();
      });
    }
    if (selB) {
      selB.addEventListener('change', function () {
        state.ringCarB = selB.value;
        renderNurburgringSection();
      });
    }
    if (swapBtn) {
      swapBtn.addEventListener('click', function () {
        var tmp = state.ringCarA;
        state.ringCarA = state.ringCarB;
        state.ringCarB = tmp;
        renderNurburgringSection();
      });
    }
    if (sendDuelBtn) {
      sendDuelBtn.addEventListener('click', function () {
        var pair = [state.ringCarA, state.ringCarB].filter(function (id, idx, arr) {
          return id && arr.indexOf(id) === idx;
        });
        if (pair.length) {
          state.compareIds = pair;
          saveCompareIds();
          updateDuelCountUI();
          renderCompareDashboard();
          scrollToSection('compare');
          showToast('已將兩輛北環代表車款帶入性能對決儀表');
        }
      });
    }
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        state.ringSearch = searchEl.value;
        renderRingBoard(getTimedRingCars());
      });
    }

    document.querySelectorAll('#ring-pt-filters [data-ring-pt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.ringPt = btn.getAttribute('data-ring-pt');
        syncSegmentedButtons('#ring-pt-filters', 'data-ring-pt', state.ringPt);
        renderRingBoard(getTimedRingCars());
      });
    });

    document.querySelectorAll('#ring-drive-filters [data-ring-drive]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.ringDrive = btn.getAttribute('data-ring-drive');
        syncSegmentedButtons('#ring-drive-filters', 'data-ring-drive', state.ringDrive);
        renderRingBoard(getTimedRingCars());
      });
    });

    document.querySelectorAll('[data-ring-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var timed = getTimedRingCars();
        if (timed.length < 2) return;
        var preset = btn.getAttribute('data-ring-preset');
        if (preset === 'top2') {
          state.ringCarA = timed[0].id;
          state.ringCarB = timed[1].id;
        } else if (preset === 'gt3-gtd') {
          var gt3 = timed.find(function (c) { return c.model.indexOf('GT3 RS') !== -1; }) || timed[0];
          var gtd = timed.find(function (c) { return c.model.indexOf('GTD') !== -1; }) || timed[1];
          state.ringCarA = gt3.id;
          state.ringCarB = gtd.id;
        } else if (preset === 'ice-ev') {
          var topIce = timed.find(function (c) { return c.powertrainType === 'ice'; }) || timed[0];
          var topEv = timed.find(function (c) { return c.powertrainType === 'ev'; }) || timed[1];
          state.ringCarA = topIce.id;
          state.ringCarB = topEv.id;
        } else if (preset === 'era') {
          state.ringCarA = timed[0].id;
          var classic = timed.slice().reverse().find(function (c) { return c.year <= 2005; }) || timed[timed.length - 1];
          state.ringCarB = classic.id;
        }
        renderNurburgringSection();
      });
    });
  }

  /* ========================================================================
     跨世代性能進化時間軸
     ======================================================================== */

  var TIMELINE_ERAS = [
    {
      key: 'pre1990',
      period: '1919–1989',
      title: '經典啟蒙時代',
      desc: '機械化純粹駕馭與早期渦輪／中置引擎佈局奠基，確立近代超跑與拉力賽車的經典比例。'
    },
    {
      key: '1990s',
      period: '1990–1999',
      title: '黃金機械世代',
      desc: '手排、自然進氣高轉紅線與日系四大天王／歐系傳奇同場爭鳴，寫下至今仍受推崇的操控神話。'
    },
    {
      key: '2000s',
      period: '2000–2009',
      title: 'V10・千匹崛起',
      desc: '大排量自然進氣 V10/V12 與四渦輪 W16 同步登場，量產車極速首度叩關並突破 400 km/h。'
    },
    {
      key: '2010s',
      period: '2010–2019',
      title: '油電與主動空力',
      desc: '油電三神獸與雙離合器變速箱全面普及，主動尾翼與碳纖維單體座艙將單圈推進 6 分台。'
    },
    {
      key: '2020s',
      period: '2020–2025',
      title: '純電千匹新紀元',
      desc: '四馬達扭力分導、極端賽道 DRS 空力與 2,000 PS 等級 Megacar 把 0–100 km/h 壓進 2 秒門檻。'
    }
  ];

  function getTimelineEraStats() {
    return TIMELINE_ERAS.map(function (era) {
      var list = cars.filter(function (c) { return c.eraDecade === era.key; });
      var n = list.length || 1;
      var avgHp = list.reduce(function (s, c) { return s + (c.horsepower || 0); }, 0) / n;
      var maxHp = list.reduce(function (m, c) { return Math.max(m, c.horsepower || 0); }, 0);
      var avgAccel = list.reduce(function (s, c) { return s + (c.accelZeroToHundred || 0); }, 0) / n;
      var maxSpeed = list.reduce(function (m, c) { return Math.max(m, c.topSpeed || 0); }, 0);
      var avgPtw = list.reduce(function (s, c) { return s + (c.powerToWeight || 0); }, 0) / n;
      var iceCount = list.filter(function (c) { return c.powertrainType === 'ice'; }).length;
      var hybridCount = list.filter(function (c) { return c.powertrainType === 'hybrid'; }).length;
      var evCount = list.filter(function (c) { return c.powertrainType === 'ev'; }).length;
      var milestones = list
        .slice()
        .sort(function (a, b) {
          var scoreA = (a.horsepower || 0) * 0.65 + (a.topSpeed || 0) * 1.15 - (a.accelZeroToHundred || 5) * 35;
          var scoreB = (b.horsepower || 0) * 0.65 + (b.topSpeed || 0) * 1.15 - (b.accelZeroToHundred || 5) * 35;
          return scoreB - scoreA;
        })
        .slice(0, 8);
      return {
        key: era.key,
        period: era.period,
        title: era.title,
        desc: era.desc,
        count: list.length,
        avgHp: avgHp,
        maxHp: maxHp,
        avgAccel: avgAccel,
        maxSpeed: maxSpeed,
        avgPtw: avgPtw,
        iceCount: iceCount,
        hybridCount: hybridCount,
        evCount: evCount,
        milestones: milestones
      };
    });
  }

  function formatTimelineMetricValue(stat, metric) {
    var u = U();
    if (metric === 'avgHp') return u.formatPower(stat.avgHp);
    if (metric === 'maxHp') return u.formatPower(stat.maxHp);
    if (metric === 'avgAccel') return stat.avgAccel.toFixed(2) + ' 秒';
    if (metric === 'maxSpeed') return u.formatSpeed(stat.maxSpeed);
    return Math.round(stat.avgPtw) + ' PS/t';
  }

  function getTimelineRawValue(stat, metric) {
    var u = U();
    if (metric === 'avgHp') return u.convertPower ? u.convertPower(stat.avgHp) : stat.avgHp;
    if (metric === 'maxHp') return u.convertPower ? u.convertPower(stat.maxHp) : stat.maxHp;
    if (metric === 'avgAccel') return stat.avgAccel;
    if (metric === 'maxSpeed') return u.convertSpeed ? u.convertSpeed(stat.maxSpeed) : stat.maxSpeed;
    return stat.avgPtw;
  }

  function renderTimelineSvgChart(stats) {
    var wrap = document.getElementById('timeline-svg-wrap');
    if (!wrap) return;
    var metric = state.timelineMetric;
    var isLowerBetter = metric === 'avgAccel';
    var vals = stats.map(function (st) { return getTimelineRawValue(st, metric); });
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    var padV = Math.max(1, (maxV - minV) * 0.22);
    var lo = isLowerBetter ? Math.max(0, minV - padV * 0.7) : Math.max(0, minV - padV * 0.6);
    var hi = maxV + padV;

    var W = 900;
    var H = 250;
    var padL = 56;
    var padR = 56;
    var padT = 36;
    var padB = 50;
    var innerW = W - padL - padR;
    var innerH = H - padT - padB;

    var pts = stats.map(function (st, idx) {
      var x = padL + (idx / Math.max(1, stats.length - 1)) * innerW;
      var norm = (vals[idx] - lo) / Math.max(1e-6, hi - lo);
      // 讓 0–100 加速數值越快（越小）越往上方呈現，視覺直覺「越高代表越強」
      var y = isLowerBetter ? padT + norm * innerH : padT + (1 - norm) * innerH;
      return { x: x, y: y, st: st, val: vals[idx] };
    });

    var linePath = pts
      .map(function (p, i) { return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1); })
      .join(' ');
    var areaPath =
      linePath +
      ' L' + pts[pts.length - 1].x.toFixed(1) + ',' + (padT + innerH) +
      ' L' + pts[0].x.toFixed(1) + ',' + (padT + innerH) + ' Z';

    var gridSvg = [0, 0.33, 0.66, 1]
      .map(function (f) {
        var gy = (padT + f * innerH).toFixed(1);
        return '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="var(--border-hairline)" stroke-dasharray="4 4" />';
      })
      .join('');

    var nodesSvg = pts
      .map(function (p) {
        var active = p.st.key === state.timelineEra;
        return (
          '<g class="tl-node" data-tl-pick="' + escapeHtml(p.st.key) + '" style="cursor:pointer;">' +
          '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (active ? 14 : 9) + '" fill="var(--accent-primary)" opacity="' + (active ? 0.22 : 0.08) + '" />' +
          '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (active ? 7 : 5) + '" fill="' + (active ? 'var(--accent-primary)' : 'var(--bg-surface)') + '" stroke="var(--accent-primary)" stroke-width="2.5" />' +
          '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 16).toFixed(1) + '" text-anchor="middle" fill="' + (active ? 'var(--accent-primary)' : 'var(--text-primary)') + '" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">' + escapeHtml(formatTimelineMetricValue(p.st, metric)) + '</text>' +
          '<text x="' + p.x.toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle" fill="' + (active ? 'var(--text-primary)' : 'var(--text-muted)') + '" font-family="JetBrains Mono, monospace" font-size="12" font-weight="' + (active ? 700 : 500) + '">' + escapeHtml(p.st.period) + '</text>' +
          '<text x="' + p.x.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" fill="var(--text-secondary)" font-size="11">' + escapeHtml(p.st.title) + '</text>' +
          '</g>'
        );
      })
      .join('');

    wrap.innerHTML =
      '<svg class="timeline-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="各世代性能演進曲線圖">' +
      '<defs><linearGradient id="tlAreaGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="var(--accent-primary)" stop-opacity="0.28" />' +
      '<stop offset="100%" stop-color="var(--accent-primary)" stop-opacity="0.01" />' +
      '</linearGradient></defs>' +
      gridSvg +
      '<path d="' + areaPath + '" fill="url(#tlAreaGrad)" />' +
      '<path d="' + linePath + '" fill="none" stroke="var(--accent-primary)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />' +
      nodesSvg +
      '</svg>';

    wrap.querySelectorAll('[data-tl-pick]').forEach(function (g) {
      g.addEventListener('click', function () {
        state.timelineEra = g.getAttribute('data-tl-pick');
        renderTimelineSection();
      });
    });

    var subEl = document.getElementById('timeline-chart-sub');
    if (subEl) {
      subEl.textContent = isLowerBetter
        ? '數值越靠上方代表 0–100 km/h 加速越快，點擊任一時代節點切換下方里程碑車款'
        : '點擊任一時代節點即可切換下方該時期的代表里程碑車款總覽';
    }
  }

  function renderTimelineSection() {
    var railEl = document.getElementById('timeline-era-rail');
    var detailEl = document.getElementById('timeline-era-detail');
    var cardsEl = document.getElementById('timeline-era-cards');
    if (!railEl || !detailEl || !cardsEl) return;

    var u = U();
    var stats = getTimelineEraStats();
    var active = stats.find(function (s) { return s.key === state.timelineEra; }) || stats[stats.length - 1];
    state.timelineEra = active.key;

    railEl.innerHTML = stats
      .map(function (st) {
        var isAct = st.key === active.key;
        return (
          '<button type="button" class="timeline-era-node' + (isAct ? ' is-active' : '') + '" role="tab" aria-selected="' + (isAct ? 'true' : 'false') + '" data-tl-era="' + escapeHtml(st.key) + '">' +
          '<span class="timeline-era-period">' + escapeHtml(st.period) + '</span>' +
          '<strong class="timeline-era-title">' + escapeHtml(st.title) + '</strong>' +
          '<span class="timeline-era-stat tabular-nums">' + st.count + ' 輛 · 均 ' + escapeHtml(u.formatPower(st.avgHp)) + '</span>' +
          '</button>'
        );
      })
      .join('');

    railEl.querySelectorAll('[data-tl-era]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.timelineEra = btn.getAttribute('data-tl-era');
        renderTimelineSection();
      });
    });

    renderTimelineSvgChart(stats);

    var totalEra = Math.max(1, active.count);
    var icePct = (active.iceCount / totalEra) * 100;
    var hybPct = (active.hybridCount / totalEra) * 100;
    var evPct = (active.evCount / totalEra) * 100;

    detailEl.innerHTML =
      '<div class="timeline-detail-head">' +
      '<div>' +
      '<h3 class="timeline-detail-title">' + escapeHtml(active.period + ' · ' + active.title) + '</h3>' +
      '<p class="timeline-detail-desc">' + escapeHtml(active.desc) + '</p>' +
      '</div>' +
      '<span class="garage-status tabular-nums">收錄 ' + active.count + ' 輛代表車款</span>' +
      '</div>' +
      '<div class="timeline-detail-kpis">' +
      '<div class="timeline-kpi-box"><span>世代平均馬力</span><strong class="tabular-nums">' + escapeHtml(u.formatPower(active.avgHp)) + '</strong></div>' +
      '<div class="timeline-kpi-box"><span>世代巔峰馬力</span><strong class="tabular-nums">' + escapeHtml(u.formatPower(active.maxHp)) + '</strong></div>' +
      '<div class="timeline-kpi-box"><span>0–100 km/h 均值</span><strong class="tabular-nums">' + active.avgAccel.toFixed(2) + ' 秒</strong></div>' +
      '<div class="timeline-kpi-box"><span>世代最高極速</span><strong class="tabular-nums">' + escapeHtml(u.formatSpeed(active.maxSpeed)) + '</strong></div>' +
      '</div>' +
      '<div class="timeline-pt-bar" role="img" aria-label="本世代動力架構占比">' +
      '<div class="timeline-pt-seg is-ice" style="width:' + icePct.toFixed(1) + '%"></div>' +
      '<div class="timeline-pt-seg is-hybrid" style="width:' + hybPct.toFixed(1) + '%"></div>' +
      '<div class="timeline-pt-seg is-ev" style="width:' + evPct.toFixed(1) + '%"></div>' +
      '</div>' +
      '<div class="timeline-pt-legend tabular-nums">' +
      '<span><i style="background:var(--slot-a)"></i>燃油 ' + active.iceCount + ' 輛 (' + Math.round(icePct) + '%)</span>' +
      '<span><i style="background:var(--slot-d)"></i>油電 ' + active.hybridCount + ' 輛 (' + Math.round(hybPct) + '%)</span>' +
      '<span><i style="background:var(--slot-b)"></i>純電 ' + active.evCount + ' 輛 (' + Math.round(evPct) + '%)</span>' +
      '</div>';

    var milestoneIds = active.milestones.map(function (c) { return c.id; });
    cardsEl.innerHTML = active.milestones
      .map(function (c) {
        var inDuel = state.compareIds.indexOf(c.id) !== -1;
        return (
          '<article class="timeline-car-card">' +
          '<div class="timeline-car-media">' +
          '<img src="' + escapeHtml(c.image) + '" alt="' + escapeHtml(c.brand + ' ' + c.model) + '" loading="lazy" referrerpolicy="no-referrer" />' +
          '<span class="timeline-car-year tabular-nums">' + c.year + '</span>' +
          '</div>' +
          '<div class="timeline-car-body">' +
          '<span class="timeline-car-meta">' + escapeHtml(c.country + ' · ' + c.powertrainLabel) + '</span>' +
          '<h4 class="timeline-car-name">' + escapeHtml(c.brand + ' ' + c.model) + '</h4>' +
          '<span class="timeline-car-specs tabular-nums">' + escapeHtml(u.formatPower(c.horsepower) + ' · ' + c.accelZeroToHundred.toFixed(2) + 's · ' + u.formatSpeed(c.topSpeed)) + '</span>' +
          '<div class="timeline-car-actions">' +
          '<button type="button" class="btn btn-subtle" data-tl-inspect="' + escapeHtml(c.id) + '">規格</button>' +
          '<button type="button" class="btn ' + (inDuel ? 'btn-primary' : 'btn-secondary') + '" data-tl-duel="' + escapeHtml(c.id) + '">' + (inDuel ? '對決中' : '+ 對決') + '</button>' +
          '</div>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    cardsEl.querySelectorAll('[data-tl-inspect]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openCarModal(btn.getAttribute('data-tl-inspect'), btn, 'specs', milestoneIds, active.title + ' 里程碑');
      });
    });
    cardsEl.querySelectorAll('[data-tl-duel]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toggleCompareCar(btn.getAttribute('data-tl-duel'));
        renderTimelineSection();
      });
    });
    revealCardsInContainer(cardsEl, '.timeline-car-card');
  }

  function bindTimelineEvents() {
    document.querySelectorAll('#timeline-metric-controls [data-tl-metric]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.timelineMetric = btn.getAttribute('data-tl-metric');
        syncSegmentedButtons('#timeline-metric-controls', 'data-tl-metric', state.timelineMetric);
        renderTimelineSection();
      });
    });
  }

  /* ========================================================================
     預算制夢幻車庫組隊挑戰 (#dream-garage)
     ======================================================================== */

  var DREAM_GARAGE_STORAGE_KEY = 'global_car_dream_garage_v1';

  var DREAM_GARAGE_TIERS = [
    {
      key: 'starter',
      title: '入門性能組',
      budgetK: 300,
      slots: 3,
      desc: '精打細算挑戰高性價比三車組合'
    },
    {
      key: 'balanced',
      title: '平衡車庫',
      budgetK: 600,
      slots: 3,
      desc: '日常、賽道與長途兼顧的經典配置'
    },
    {
      key: 'trinity',
      title: '終極四神獸',
      budgetK: 1200,
      slots: 4,
      desc: '跨動力與跨洲別的四輛旗艦陣容'
    },
    {
      key: 'museum',
      title: '傳奇博物館',
      budgetK: 3000,
      slots: 5,
      desc: '跨越時代與產地的五車殿堂收藏'
    }
  ];

  function getDreamTier(key) {
    return DREAM_GARAGE_TIERS.find(function (t) { return t.key === key; }) || DREAM_GARAGE_TIERS[1];
  }

  function loadDreamGarageStore() {
    try {
      var raw = window.localStorage.getItem(DREAM_GARAGE_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (typeof parsed.tier === 'string' && DREAM_GARAGE_TIERS.some(function (t) { return t.key === parsed.tier; })) {
            state.dgTier = parsed.tier;
          }
          if (Array.isArray(parsed.selectedIds)) {
            var tier = getDreamTier(state.dgTier);
            state.dgSelectedIds = parsed.selectedIds
              .filter(function (id) { return cars.some(function (c) { return c.id === id; }); })
              .slice(0, tier.slots);
          }
          if (Array.isArray(parsed.savedLineups)) {
            state.dgSavedLineups = parsed.savedLineups
              .filter(function (x) { return x && Array.isArray(x.ids) && x.ids.length > 0; })
              .slice(0, 12);
          }
        }
      }
    } catch (_err) {
      // 忽略本機儲存限制
    }
  }

  function saveDreamGarageStore() {
    try {
      window.localStorage.setItem(
        DREAM_GARAGE_STORAGE_KEY,
        JSON.stringify({
          tier: state.dgTier,
          selectedIds: state.dgSelectedIds,
          savedLineups: state.dgSavedLineups
        })
      );
    } catch (_err) {
      // 忽略本機儲存限制
    }
  }

  function getDreamSelectedCars() {
    return state.dgSelectedIds
      .map(function (id) { return cars.find(function (c) { return c.id === id; }); })
      .filter(Boolean);
  }

  function calcDreamSquadStats(selectedCars, tier) {
    var count = selectedCars.length;
    var spentK = selectedCars.reduce(function (s, c) { return s + (Number(c.priceUsdK) || 0); }, 0);
    var remainingK = tier.budgetK - spentK;
    var totalHp = selectedCars.reduce(function (s, c) { return s + (Number(c.horsepower) || 0); }, 0);
    var avgAccel = count
      ? selectedCars.reduce(function (s, c) { return s + (Number(c.accelZeroToHundred) || 5); }, 0) / count
      : 0;
    var maxSpeedCar = selectedCars.reduce(function (best, c) {
      return !best || (c.topSpeed || 0) > (best.topSpeed || 0) ? c : best;
    }, null);

    var regionSet = {};
    var ptSet = {};
    selectedCars.forEach(function (c) {
      regionSet[c.region] = true;
      ptSet[c.powertrainType] = true;
    });
    var regionCount = Object.keys(regionSet).length;
    var ptCount = Object.keys(ptSet).length;

    // 綜合評分（滿分 100）：完整度(25) + 實力(35) + 預算掌控(15) + 跨區與動力多元(25)
    var slotScore = (count / tier.slots) * 25;
    var hpTarget = tier.budgetK <= 300 ? 1500 : tier.budgetK <= 600 ? 2200 : tier.budgetK <= 1200 ? 3600 : 5200;
    var hpRatio = Math.min(1, totalHp / hpTarget);
    var accelBonus = count ? Math.max(0, Math.min(1, (5.2 - avgAccel) / 2.7)) : 0;
    var perfScore = hpRatio * 22 + accelBonus * 13;

    var spendRatio = spentK / Math.max(1, tier.budgetK);
    var budgetScore = 0;
    if (count > 0 && remainingK >= 0) {
      budgetScore = spendRatio >= 0.72 ? 15 : (spendRatio / 0.72) * 15;
    }

    var regionScore = Math.min(12.5, (regionCount / Math.min(3, tier.slots)) * 12.5);
    var ptScore = Math.min(12.5, (ptCount / Math.min(3, tier.slots)) * 12.5);
    var diversityScore = regionScore + ptScore;

    var rawTotal = Math.round(slotScore + perfScore + budgetScore + diversityScore);
    var score = Math.max(0, Math.min(100, count ? rawTotal : 0));
    var grade = !count ? '—' : score >= 88 ? 'S' : score >= 76 ? 'A' : score >= 62 ? 'B' : 'C';

    return {
      count: count,
      spentK: spentK,
      remainingK: remainingK,
      overBudget: remainingK < 0,
      totalHp: totalHp,
      avgAccel: avgAccel,
      maxSpeedCar: maxSpeedCar,
      regionCount: regionCount,
      ptCount: ptCount,
      score: score,
      grade: grade,
      breakdown: {
        slot: Math.round(slotScore),
        perf: Math.round(perfScore),
        budget: Math.round(budgetScore),
        diversity: Math.round(diversityScore)
      }
    };
  }

  function pickRecommendedDreamSquad(tier) {
    var avgCap = tier.budgetK / tier.slots;
    var pool = cars.filter(function (c) { return c.priceUsdK <= tier.budgetK * 0.65 && c.priceUsdK >= avgCap * 0.25; });
    if (pool.length < tier.slots) {
      pool = cars.filter(function (c) { return c.priceUsdK <= tier.budgetK; });
    }
    var bestSquad = [];
    var bestScore = -1;

    for (var trial = 0; trial < 180; trial++) {
      var pick = [];
      var usedIds = {};
      var usedRegions = {};
      var usedPts = {};
      var rem = tier.budgetK;

      for (var s = 0; s < tier.slots; s++) {
        var slotsLeft = tier.slots - s;
        var affordable = pool.filter(function (c) {
          return !usedIds[c.id] && c.priceUsdK <= rem - (slotsLeft - 1) * 18;
        });
        if (!affordable.length) break;

        // 偏好還沒覆蓋的動力與區域，加上隨機擾動讓每次推薦都有驚喜
        affordable.sort(function (a, b) {
          var bonusA = (usedPts[a.powertrainType] ? 0 : 1.4) + (usedRegions[a.region] ? 0 : 1.1) + Math.random() * 1.8;
          var bonusB = (usedPts[b.powertrainType] ? 0 : 1.4) + (usedRegions[b.region] ? 0 : 1.1) + Math.random() * 1.8;
          var valA = (a.horsepower / Math.max(15, a.priceUsdK)) * 0.35 + (a.horsepower / 1200) + bonusA;
          var valB = (b.horsepower / Math.max(15, b.priceUsdK)) * 0.35 + (b.horsepower / 1200) + bonusB;
          return valB - valA;
        });

        var topSlice = affordable.slice(0, Math.min(8, affordable.length));
        var chosen = topSlice[Math.floor(Math.random() * topSlice.length)];
        pick.push(chosen);
        usedIds[chosen.id] = true;
        usedRegions[chosen.region] = true;
        usedPts[chosen.powertrainType] = true;
        rem -= chosen.priceUsdK;
      }

      if (pick.length === tier.slots) {
        var st = calcDreamSquadStats(pick, tier);
        if (!st.overBudget && st.score > bestScore) {
          bestScore = st.score;
          bestSquad = pick;
        }
      }
    }

    if (bestSquad.length) {
      state.dgSelectedIds = bestSquad.map(function (c) { return c.id; });
      saveDreamGarageStore();
      renderDreamGarageSection();
      showToast('已推薦 ' + tier.title + ' 陣容（評分 ' + bestScore + ' 分）');
    } else {
      showToast('目前預算條件無法組成推薦陣容，請稍後再試');
    }
  }

  function renderDreamGarageTiers() {
    var wrap = document.getElementById('dg-tier-controls');
    if (!wrap) return;
    var u = U();
    wrap.innerHTML = DREAM_GARAGE_TIERS.map(function (t) {
      var active = t.key === state.dgTier;
      return (
        '<button type="button" class="dg-tier-card' + (active ? ' is-active' : '') + '" data-dg-tier="' + escapeHtml(t.key) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        '<div class="dg-tier-top">' +
        '<span class="dg-tier-name">' + escapeHtml(t.title) + '</span>' +
        '<span class="dg-tier-slots tabular-nums">' + t.slots + ' 輛上限</span>' +
        '</div>' +
        '<strong class="dg-tier-budget tabular-nums">' + escapeHtml(u.formatPrice(t.budgetK)) + '</strong>' +
        '<span class="dg-tier-desc">' + escapeHtml(t.desc) + '</span>' +
        '</button>'
      );
    }).join('');

    wrap.querySelectorAll('[data-dg-tier]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextKey = btn.getAttribute('data-dg-tier');
        if (nextKey === state.dgTier) return;
        state.dgTier = nextKey;
        var nextTier = getDreamTier(nextKey);
        if (state.dgSelectedIds.length > nextTier.slots) {
          state.dgSelectedIds = state.dgSelectedIds.slice(0, nextTier.slots);
        }
        state.dgLimit = 12;
        saveDreamGarageStore();
        renderDreamGarageSection();
      });
    });
  }

  function renderDreamGarageDashboard(tier, selectedCars, stats) {
    var u = U();
    var titleEl = document.getElementById('dg-tier-title');
    var spentEl = document.getElementById('dg-spent-value');
    var capEl = document.getElementById('dg-budget-cap');
    var remEl = document.getElementById('dg-remaining-pill');
    var barWrap = document.getElementById('dg-progress-bar-wrap');
    var fillEl = document.getElementById('dg-progress-fill');
    var badgeEl = document.getElementById('dg-grade-badge');
    var scoreEl = document.getElementById('dg-score-value');
    var hpEl = document.getElementById('dg-total-hp');
    var accEl = document.getElementById('dg-avg-accel');
    var spdEl = document.getElementById('dg-max-speed');
    var divEl = document.getElementById('dg-diversity-val');
    var breakdownEl = document.getElementById('dg-score-breakdown');
    var slotsEl = document.getElementById('dg-slots-grid');

    if (titleEl) titleEl.textContent = tier.title + ' · ' + stats.count + ' / ' + tier.slots + ' 車位已配置';
    if (spentEl) spentEl.textContent = u.formatPrice(stats.spentK);
    if (capEl) capEl.textContent = '/ ' + u.formatPrice(tier.budgetK);
    if (remEl) {
      remEl.classList.toggle('is-over', stats.overBudget);
      remEl.textContent = stats.overBudget
        ? '超出 ' + u.formatPrice(Math.abs(stats.remainingK))
        : '尚餘 ' + u.formatPrice(stats.remainingK);
    }

    var pct = Math.min(100, Math.round((stats.spentK / Math.max(1, tier.budgetK)) * 100));
    if (barWrap) barWrap.setAttribute('aria-valuenow', String(pct));
    if (fillEl) {
      fillEl.style.width = pct + '%';
      fillEl.classList.toggle('is-over', stats.overBudget);
    }

    if (badgeEl) {
      badgeEl.textContent = stats.grade;
      badgeEl.className = 'dg-grade-badge' + (stats.grade !== '—' ? ' grade-' + stats.grade.toLowerCase() : '');
    }
    if (scoreEl) scoreEl.textContent = stats.score + ' / 100';
    if (hpEl) hpEl.textContent = stats.count ? u.formatPower(stats.totalHp) : '—';
    if (accEl) accEl.textContent = stats.count ? stats.avgAccel.toFixed(2) + ' 秒' : '—';
    if (spdEl) spdEl.textContent = stats.maxSpeedCar ? u.formatSpeed(stats.maxSpeedCar.topSpeed) : '—';
    if (divEl) divEl.textContent = stats.count ? stats.regionCount + ' 洲 · ' + stats.ptCount + ' 種動力' : '—';

    if (breakdownEl) {
      breakdownEl.innerHTML =
        '<span class="dg-bd-item">車位完整度 <strong class="tabular-nums">' + stats.breakdown.slot + '/25</strong></span>' +
        '<span class="dg-bd-item">性能實力 <strong class="tabular-nums">' + stats.breakdown.perf + '/35</strong></span>' +
        '<span class="dg-bd-item">預算掌控 <strong class="tabular-nums">' + stats.breakdown.budget + '/15</strong></span>' +
        '<span class="dg-bd-item">跨區與動力多元 <strong class="tabular-nums">' + stats.breakdown.diversity + '/25</strong></span>';
    }

    if (slotsEl) {
      var slotHtml = '';
      var selectedIds = selectedCars.map(function (c) { return c.id; });
      for (var i = 0; i < tier.slots; i++) {
        var c = selectedCars[i];
        if (c) {
          slotHtml +=
            '<article class="dg-slot-card is-filled">' +
            '<div class="dg-slot-media">' +
            '<img src="' + escapeHtml(c.image) + '" alt="' + escapeHtml(c.brand + ' ' + c.model) + '" loading="lazy" referrerpolicy="no-referrer" />' +
            '<span class="dg-slot-price tabular-nums">' + escapeHtml(u.formatPrice(c.priceUsdK)) + '</span>' +
            '</div>' +
            '<div class="dg-slot-body">' +
            '<span class="dg-slot-meta">' + escapeHtml(c.country + ' · ' + c.year + ' · ' + c.powertrainLabel) + '</span>' +
            '<strong class="dg-slot-name">' + escapeHtml(c.brand + ' ' + c.model) + '</strong>' +
            '<span class="dg-slot-specs tabular-nums">' + escapeHtml(u.formatPower(c.horsepower) + ' · ' + c.accelZeroToHundred.toFixed(2) + 's') + '</span>' +
            '<div class="dg-slot-actions">' +
            '<button type="button" class="ring-mini-btn" data-dg-inspect="' + escapeHtml(c.id) + '">規格</button>' +
            '<button type="button" class="ring-mini-btn is-danger" data-dg-remove="' + escapeHtml(c.id) + '">移出</button>' +
            '</div>' +
            '</div>' +
            '</article>';
        } else {
          slotHtml +=
            '<div class="dg-slot-card is-empty">' +
            '<span class="dg-empty-num tabular-nums">BAY 0' + (i + 1) + '</span>' +
            '<span class="dg-empty-hint">從下方清單挑選愛車入庫</span>' +
            '</div>';
        }
      }
      slotsEl.innerHTML = slotHtml;

      slotsEl.querySelectorAll('[data-dg-remove]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-dg-remove');
          state.dgSelectedIds = state.dgSelectedIds.filter(function (x) { return x !== id; });
          saveDreamGarageStore();
          renderDreamGarageSection();
        });
      });
      slotsEl.querySelectorAll('[data-dg-inspect]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          openCarModal(btn.getAttribute('data-dg-inspect'), btn, 'specs', selectedIds, '夢幻車庫陣容');
        });
      });
    }

    var savedListEl = document.getElementById('dg-saved-list');
    var bestEl = document.getElementById('dg-best-label');
    if (bestEl) {
      var best = state.dgSavedLineups.reduce(function (m, x) { return Math.max(m, Number(x.score) || 0); }, 0);
      bestEl.textContent = state.dgSavedLineups.length ? '歷史最高：' + best + ' 分' : '歷史最高：—';
    }
    if (savedListEl) {
      if (!state.dgSavedLineups.length) {
        savedListEl.innerHTML = '<span class="dg-saved-empty">尚未儲存任何陣容，配置完成後點選「儲存這組陣容」即可保留在本機瀏覽器。</span>';
      } else {
        savedListEl.innerHTML = state.dgSavedLineups
          .map(function (item) {
            var t = getDreamTier(item.tier);
            return (
              '<div class="dg-saved-chip">' +
              '<button type="button" class="dg-saved-load" data-dg-load="' + escapeHtml(item.id) + '">' +
              '<span class="dg-saved-grade">' + escapeHtml(item.grade || 'B') + '</span>' +
              '<span><strong>' + escapeHtml(item.name || t.title) + '</strong> · <em class="tabular-nums">' + (item.score || 0) + '分 / ' + escapeHtml(u.formatPrice(item.spentK || 0)) + '</em></span>' +
              '</button>' +
              '<button type="button" class="dg-saved-del" data-dg-del="' + escapeHtml(item.id) + '" aria-label="刪除此紀錄">×</button>' +
              '</div>'
            );
          })
          .join('');

        savedListEl.querySelectorAll('[data-dg-load]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var rec = state.dgSavedLineups.find(function (x) { return x.id === btn.getAttribute('data-dg-load'); });
            if (!rec) return;
            state.dgTier = rec.tier;
            var recTier = getDreamTier(rec.tier);
            state.dgSelectedIds = rec.ids.filter(function (id) { return cars.some(function (c) { return c.id === id; }); }).slice(0, recTier.slots);
            saveDreamGarageStore();
            renderDreamGarageSection();
            showToast('已載入車庫紀錄：' + (rec.name || recTier.title));
          });
        });
        savedListEl.querySelectorAll('[data-dg-del]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var delId = btn.getAttribute('data-dg-del');
            state.dgSavedLineups = state.dgSavedLineups.filter(function (x) { return x.id !== delId; });
            saveDreamGarageStore();
            renderDreamGarageSection();
          });
        });
      }
    }
  }

  function renderDreamGarageCandidates(tier, stats) {
    var gridEl = document.getElementById('dg-candidates-grid');
    var statusEl = document.getElementById('dg-picker-status');
    var moreBtn = document.getElementById('dg-load-more-btn');
    if (!gridEl) return;

    var u = U();
    var q = (state.dgSearch || '').trim().toLowerCase();
    var remaining = Math.max(0, stats.remainingK);

    var filtered = cars.filter(function (c) {
      if (state.dgPt !== 'all' && c.powertrainType !== state.dgPt) return false;
      var inSquad = state.dgSelectedIds.indexOf(c.id) !== -1;
      if (state.dgAffordOnly && !inSquad && c.priceUsdK > remaining) return false;
      if (q) {
        var hay = (c.brand + ' ' + c.model + ' ' + c.country + ' ' + c.powertrainLabel).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      if (state.dgSort === 'price-asc') return a.priceUsdK - b.priceUsdK;
      if (state.dgSort === 'hp-desc') return b.horsepower - a.horsepower;
      if (state.dgSort === 'accel-asc') return a.accelZeroToHundred - b.accelZeroToHundred;
      return (b.horsepower / Math.max(10, b.priceUsdK)) - (a.horsepower / Math.max(10, a.priceUsdK));
    });

    if (statusEl) {
      statusEl.textContent = '符合條件候選車款 ' + filtered.length + ' / ' + cars.length + ' 輛' + (state.dgAffordOnly ? '（依剩餘預算過濾）' : '');
    }

    var shown = filtered.slice(0, state.dgLimit);
    var shownIds = shown.map(function (c) { return c.id; });
    var isFull = state.dgSelectedIds.length >= tier.slots;

    if (!shown.length) {
      gridEl.innerHTML = '<div class="dg-empty-filter">目前剩餘預算或篩選條件下沒有可加入的車款，可取消勾選「僅顯示剩餘預算可負擔」或先移出部分車輛。</div>';
      if (moreBtn) moreBtn.hidden = true;
      return;
    }

    gridEl.innerHTML = shown
      .map(function (c) {
        var inSquad = state.dgSelectedIds.indexOf(c.id) !== -1;
        var cantAfford = !inSquad && c.priceUsdK > stats.remainingK;
        var disabled = !inSquad && (isFull || cantAfford);
        var btnLabel = inSquad ? '✓ 已入庫' : isFull ? '車位已滿' : cantAfford ? '超出預算' : '+ 入庫';
        return (
          '<article class="dg-cand-card' + (inSquad ? ' is-picked' : '') + '">' +
          '<div class="dg-cand-media">' +
          '<img src="' + escapeHtml(c.image) + '" alt="' + escapeHtml(c.brand + ' ' + c.model) + '" loading="lazy" referrerpolicy="no-referrer" />' +
          '<span class="dg-cand-price tabular-nums">' + escapeHtml(u.formatPrice(c.priceUsdK)) + '</span>' +
          '</div>' +
          '<div class="dg-cand-body">' +
          '<span class="dg-cand-meta">' + escapeHtml(c.country + ' · ' + c.year + ' · ' + c.powertrainLabel) + '</span>' +
          '<strong class="dg-cand-title">' + escapeHtml(c.brand + ' ' + c.model) + '</strong>' +
          '<span class="dg-cand-specs tabular-nums">' + escapeHtml(u.formatPower(c.horsepower) + ' · ' + c.accelZeroToHundred.toFixed(2) + 's · ' + u.formatSpeed(c.topSpeed)) + '</span>' +
          '<div class="dg-cand-actions">' +
          '<button type="button" class="btn btn-subtle" data-dg-cand-inspect="' + escapeHtml(c.id) + '">規格</button>' +
          '<button type="button" class="btn ' + (inSquad ? 'btn-primary' : 'btn-secondary') + '" data-dg-toggle="' + escapeHtml(c.id) + '"' + (disabled ? ' disabled' : '') + '>' + btnLabel + '</button>' +
          '</div>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    if (moreBtn) {
      var remainCount = filtered.length - shown.length;
      moreBtn.hidden = remainCount <= 0;
      moreBtn.textContent = '顯示更多候選車款（還有 ' + remainCount + ' 輛）';
    }

    gridEl.querySelectorAll('[data-dg-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-dg-toggle');
        var idx = state.dgSelectedIds.indexOf(id);
        if (idx !== -1) {
          state.dgSelectedIds.splice(idx, 1);
          saveDreamGarageStore();
          renderDreamGarageSection();
          return;
        }
        var targetCar = cars.find(function (c) { return c.id === id; });
        if (!targetCar) return;
        if (state.dgSelectedIds.length >= tier.slots) {
          showToast('車位已滿，請先移出一輛車再入庫');
          return;
        }
        if (targetCar.priceUsdK > stats.remainingK) {
          showToast('剩餘預算不足，無法加入 ' + targetCar.brand + ' ' + targetCar.model);
          return;
        }
        state.dgSelectedIds.push(id);
        saveDreamGarageStore();
        renderDreamGarageSection();
      });
    });

    gridEl.querySelectorAll('[data-dg-cand-inspect]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openCarModal(btn.getAttribute('data-dg-cand-inspect'), btn, 'specs', shownIds, '夢幻車庫候選');
      });
    });
    revealCardsInContainer(gridEl, '.dg-cand-card');
  }

  function renderDreamGarageSection() {
    var tier = getDreamTier(state.dgTier);
    if (!document.getElementById('dg-tier-controls')) return;
    var selectedCars = getDreamSelectedCars();
    var stats = calcDreamSquadStats(selectedCars, tier);
    renderDreamGarageTiers();
    renderDreamGarageDashboard(tier, selectedCars, stats);
    renderDreamGarageCandidates(tier, stats);
  }

  function buildDreamGarageShareUrl() {
    var base = window.location.href.split('#')[0].split('?')[0];
    var params = new URLSearchParams();
    params.set('dgTier', state.dgTier);
    params.set('dg', state.dgSelectedIds.join(','));
    return base + '?' + params.toString() + '#dream-garage';
  }

  function hydrateDreamGarageFromUrl() {
    if (!window.location.search) return;
    try {
      var params = new URLSearchParams(window.location.search);
      var dgParam = params.get('dg');
      if (!dgParam) return;
      var tierParam = params.get('dgTier');
      if (tierParam && DREAM_GARAGE_TIERS.some(function (t) { return t.key === tierParam; })) {
        state.dgTier = tierParam;
      }
      var tier = getDreamTier(state.dgTier);
      var ids = dgParam
        .split(',')
        .map(function (s) { return s.trim(); })
        .filter(function (id) { return cars.some(function (c) { return c.id === id; }); })
        .filter(function (id, idx, arr) { return arr.indexOf(id) === idx; })
        .slice(0, tier.slots);
      if (ids.length) {
        state.dgSelectedIds = ids;
        window.setTimeout(function () {
          showToast('已從分享連結載入夢幻車庫（' + ids.length + ' 輛）');
          if (window.location.hash === '#dream-garage') {
            scrollToSection('dream-garage');
          }
        }, 180);
      }
    } catch (_err) {
      // 忽略無效網址參數
    }
  }

  function bindDreamGarageEvents() {
    var autoBtn = document.getElementById('dg-autofill-btn');
    var shareBtn = document.getElementById('dg-share-btn');
    var exportBtn = document.getElementById('dg-export-btn');
    var saveBtn = document.getElementById('dg-save-btn');
    var clearBtn = document.getElementById('dg-clear-btn');
    var affordEl = document.getElementById('dg-afford-only');
    var searchEl = document.getElementById('dg-search');
    var sortEl = document.getElementById('dg-sort');
    var moreBtn = document.getElementById('dg-load-more-btn');

    if (autoBtn) {
      autoBtn.addEventListener('click', function () {
        pickRecommendedDreamSquad(getDreamTier(state.dgTier));
      });
    }
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        if (!state.dgSelectedIds.length) {
          showToast('請先挑選至少一輛車再產生分享連結');
          return;
        }
        copyTextToClipboard(
          buildDreamGarageShareUrl(),
          '已複製夢幻車庫分享連結'
        );
      });
    }
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var tier = getDreamTier(state.dgTier);
        var selectedCars = getDreamSelectedCars();
        if (!selectedCars.length) {
          showToast('請先挑選至少一輛車再匯出圖卡');
          return;
        }
        if (!window.CarExport || typeof window.CarExport.exportDreamGarageCard !== 'function') {
          showToast('圖卡匯出模組尚未就緒');
          return;
        }
        var stats = calcDreamSquadStats(selectedCars, tier);
        exportBtn.disabled = true;
        var prevLabel = exportBtn.textContent;
        exportBtn.textContent = '產生中...';
        window.CarExport.exportDreamGarageCard(tier, selectedCars, stats)
          .then(function () {
            showToast('已下載「' + tier.title + '」夢幻車庫圖卡');
          })
          .catch(function () {
            showToast('圖卡匯出失敗，請稍後再試');
          })
          .then(function () {
            exportBtn.disabled = false;
            exportBtn.textContent = prevLabel;
          });
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        state.dgSelectedIds = [];
        saveDreamGarageStore();
        renderDreamGarageSection();
        showToast('已清空目前夢幻車庫車位');
      });
    }
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        var tier = getDreamTier(state.dgTier);
        var selectedCars = getDreamSelectedCars();
        if (!selectedCars.length) {
          showToast('請先挑選至少一輛車再儲存陣容');
          return;
        }
        var stats = calcDreamSquadStats(selectedCars, tier);
        var idKey = 'dg-' + Date.now();
        var record = {
          id: idKey,
          tier: tier.key,
          name: tier.title + ' #' + (state.dgSavedLineups.length + 1),
          ids: selectedCars.map(function (c) { return c.id; }),
          spentK: stats.spentK,
          score: stats.score,
          grade: stats.grade,
          savedAt: Date.now()
        };
        state.dgSavedLineups.unshift(record);
        state.dgSavedLineups = state.dgSavedLineups.slice(0, 12);
        saveDreamGarageStore();
        renderDreamGarageSection();
        showToast('已儲存「' + record.name + '」（' + record.score + ' 分 · ' + record.grade + ' 級）');
      });
    }
    if (affordEl) {
      affordEl.addEventListener('change', function () {
        state.dgAffordOnly = Boolean(affordEl.checked);
        state.dgLimit = 12;
        renderDreamGarageSection();
      });
    }
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        state.dgSearch = searchEl.value;
        state.dgLimit = 12;
        var tier = getDreamTier(state.dgTier);
        var stats = calcDreamSquadStats(getDreamSelectedCars(), tier);
        renderDreamGarageCandidates(tier, stats);
      });
    }
    if (sortEl) {
      sortEl.addEventListener('change', function () {
        state.dgSort = sortEl.value;
        state.dgLimit = 12;
        var tier = getDreamTier(state.dgTier);
        var stats = calcDreamSquadStats(getDreamSelectedCars(), tier);
        renderDreamGarageCandidates(tier, stats);
      });
    }
    if (moreBtn) {
      moreBtn.addEventListener('click', function () {
        state.dgLimit += 12;
        var tier = getDreamTier(state.dgTier);
        var stats = calcDreamSquadStats(getDreamSelectedCars(), tier);
        renderDreamGarageCandidates(tier, stats);
      });
    }
    document.querySelectorAll('#dg-pt-filters [data-dg-pt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.dgPt = btn.getAttribute('data-dg-pt');
        state.dgLimit = 12;
        syncSegmentedButtons('#dg-pt-filters', 'data-dg-pt', state.dgPt);
        var tier = getDreamTier(state.dgTier);
        var stats = calcDreamSquadStats(getDreamSelectedCars(), tier);
        renderDreamGarageCandidates(tier, stats);
      });
    });
  }

  /* ========================================================================
     車款彈窗直通夢幻車庫 + PWA 安裝／離線提示 + 性能盲測挑戰彈窗
     ======================================================================== */

  function syncModalDreamGarageButton(carId) {
    var btn = document.getElementById('modal-dg-toggle');
    if (!btn) return;
    var inSquad = state.dgSelectedIds.indexOf(carId) !== -1;
    btn.classList.toggle('is-in-dg', inSquad);
    btn.setAttribute('aria-pressed', inSquad ? 'true' : 'false');
    btn.textContent = inSquad ? '已在夢幻車庫（移出）' : '加入夢幻車庫';
  }

  function toggleDreamGarageFromModal(carId) {
    var targetCar = getCarById(carId);
    if (!targetCar) return;
    var tier = getDreamTier(state.dgTier);
    var idx = state.dgSelectedIds.indexOf(carId);

    if (idx !== -1) {
      state.dgSelectedIds.splice(idx, 1);
      saveDreamGarageStore();
      renderDreamGarageSection();
      syncModalDreamGarageButton(carId);
      showToast('已將 ' + targetCar.brand + ' ' + targetCar.model + ' 移出夢幻車庫');
      return;
    }

    var stats = calcDreamSquadStats(getDreamSelectedCars(), tier);
    if (state.dgSelectedIds.length >= tier.slots) {
      showToast('「' + tier.title + '」車位已滿（' + tier.slots + ' 輛），請先移出一輛再入庫');
      return;
    }
    if (targetCar.priceUsdK > stats.remainingK) {
      showToast(
        '「' +
          tier.title +
          '」剩餘預算不足（尚餘 ' +
          formatPriceUsd(Math.max(0, stats.remainingK)) +
          '）'
      );
      return;
    }

    state.dgSelectedIds.push(carId);
    saveDreamGarageStore();
    renderDreamGarageSection();
    syncModalDreamGarageButton(carId);
    showToast(
      '已將 ' +
        targetCar.brand +
        ' ' +
        targetCar.model +
        ' 加入「' +
        tier.title +
        '」（' +
        state.dgSelectedIds.length +
        '/' +
        tier.slots +
        '）'
    );
  }

  var deferredInstallPrompt = null;
  var iosInstallLastFocus = null;

  function isStandaloneDisplayMode() {
    var mq = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    return Boolean(mq || window.navigator.standalone === true);
  }

  function isIosSafariBrowser() {
    var ua = window.navigator.userAgent || '';
    var isIos = /iPad|iPhone|iPod/.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    var isWebkit = /WebKit/.test(ua);
    var isOtherIosBrowser = /CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
    return isIos && isWebkit && !isOtherIosBrowser;
  }

  function openIosInstallModal() {
    var modal = document.getElementById('ios-install-modal');
    if (!modal) return;
    iosInstallLastFocus = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    var closeBtn = document.getElementById('ios-install-close-btn');
    if (closeBtn) closeBtn.focus();
  }

  function closeIosInstallModal() {
    var modal = document.getElementById('ios-install-modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    var anyOpen = Array.prototype.some.call(document.querySelectorAll('.modal-backdrop'), function (m) {
      return !m.hidden;
    });
    if (!anyOpen) document.body.style.overflow = '';
    if (iosInstallLastFocus && typeof iosInstallLastFocus.focus === 'function') {
      iosInstallLastFocus.focus();
    }
    iosInstallLastFocus = null;
  }

  function syncPwaInstallButtons() {
    var desktopBtn = document.getElementById('pwa-install-btn');
    var mobileBtn = document.getElementById('mobile-pwa-install-btn');
    var standalone = isStandaloneDisplayMode();
    var showInstall = !standalone && (Boolean(deferredInstallPrompt) || isIosSafariBrowser());
    if (desktopBtn) desktopBtn.hidden = !showInstall;
    if (mobileBtn) mobileBtn.hidden = !showInstall;
  }

  function triggerPwaInstall() {
    closeMobileDrawer();
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice
        .then(function (choice) {
          if (choice && choice.outcome === 'accepted') {
            showToast('感謝安裝！日後可離線開啟全球汽車性能圖鑑');
          }
          deferredInstallPrompt = null;
          syncPwaInstallButtons();
        })
        .catch(function () {
          deferredInstallPrompt = null;
          syncPwaInstallButtons();
        });
      return;
    }
    if (isIosSafariBrowser() && !isStandaloneDisplayMode()) {
      openIosInstallModal();
    }
  }

  function setupPwaFeatures() {
    var offlineBanner = document.getElementById('offline-indicator');
    function syncOfflineStatus() {
      if (!offlineBanner) return;
      offlineBanner.hidden = window.navigator.onLine !== false;
    }
    syncOfflineStatus();
    window.addEventListener('online', function () {
      syncOfflineStatus();
      showToast('網路連線已恢復，圖鑑已切換至即時模式');
    });
    window.addEventListener('offline', function () {
      syncOfflineStatus();
    });

    var desktopBtn = document.getElementById('pwa-install-btn');
    var mobileBtn = document.getElementById('mobile-pwa-install-btn');
    if (desktopBtn) desktopBtn.addEventListener('click', triggerPwaInstall);
    if (mobileBtn) mobileBtn.addEventListener('click', triggerPwaInstall);

    var iosModal = document.getElementById('ios-install-modal');
    var iosCloseBtn = document.getElementById('ios-install-close-btn');
    var iosDoneBtn = document.getElementById('ios-install-done-btn');
    if (iosCloseBtn) iosCloseBtn.addEventListener('click', closeIosInstallModal);
    if (iosDoneBtn) iosDoneBtn.addEventListener('click', closeIosInstallModal);
    if (iosModal) {
      iosModal.addEventListener('click', function (e) {
        if (e.target === iosModal) closeIosInstallModal();
      });
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      syncPwaInstallButtons();
    });
    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      syncPwaInstallButtons();
      showToast('已成功安裝「全球汽車性能圖鑑」至主畫面');
    });

    syncPwaInstallButtons();
  }

  var QUIZ_STORAGE_KEY = 'global_car_quiz_v1';
  var QUIZ_SPRINT_ROUNDS = 10;
  var quizState = {
    playMode: 'endless', // 'endless' | 'sprint'
    mode: 'mixed',
    streak: 0,
    bestStreak: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    sprintBestScore: 0,
    sprintBestTimeSec: 0,
    sprintIndex: 0,
    sprintScore: 0,
    sprintStartedAt: 0,
    sprintElapsedSec: 0,
    sprintTimerId: null,
    sprintFinished: false,
    answered: false,
    pair: [],
    category: 'accel',
    winnerId: null,
    lastFocus: null
  };

  var QUIZ_CATEGORIES = [
    {
      key: 'accel',
      tag: '加速盲測',
      getQuestion: function () { return '哪一輛車的 ' + U().getZeroToHundredLabel() + ' 加速更快？'; },
      getValue: function (c) { return typeof c.accelZeroToHundred === 'number' ? c.accelZeroToHundred : null; },
      format: function (c) { return U().formatAccel(c.accelZeroToHundred); },
      lowerIsBetter: true,
      minGap: 0.25,
      maxGap: 1.8
    },
    {
      key: 'hp',
      tag: '馬力盲測',
      getQuestion: function () { return '哪一輛車的最大馬力輸出更高？'; },
      getValue: function (c) { return typeof c.horsepower === 'number' ? c.horsepower : null; },
      format: function (c) { return U().formatPower(c.horsepower); },
      lowerIsBetter: false,
      minGap: 45,
      maxGap: 450
    },
    {
      key: 'topSpeed',
      tag: '極速盲測',
      getQuestion: function () { return '哪一輛車的官方極速表現更高？'; },
      getValue: function (c) { return typeof c.topSpeed === 'number' ? c.topSpeed : null; },
      format: function (c) { return U().formatSpeed(c.topSpeed); },
      lowerIsBetter: false,
      minGap: 12,
      maxGap: 95
    },
    {
      key: 'price',
      tag: '身價盲測',
      getQuestion: function () { return '哪一輛車的參考售價（換算貨幣）更高？'; },
      getValue: function (c) { return typeof c.priceUsdK === 'number' && c.priceUsdK > 0 ? c.priceUsdK : null; },
      format: function (c) { return formatPriceUsd(c.priceUsdK); },
      lowerIsBetter: false,
      minGap: 25,
      maxGap: 900
    },
    {
      key: 'ring',
      tag: '北環盲測',
      getQuestion: function () { return '哪一輛車的紐柏林北環單圈成績更快？'; },
      getValue: function (c) {
        return c.nurburgring && typeof c.nurburgring.lapSeconds === 'number' && c.nurburgring.lapSeconds > 0
          ? c.nurburgring.lapSeconds
          : null;
      },
      format: function (c) { return c.nurburgring ? c.nurburgring.lapDisplay : '—'; },
      lowerIsBetter: true,
      minGap: 1.5,
      maxGap: 40
    }
  ];

  function loadQuizStats() {
    try {
      var raw = window.localStorage.getItem(QUIZ_STORAGE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        quizState.bestStreak = Math.max(0, Number(parsed.bestStreak) || 0);
        quizState.totalAnswered = Math.max(0, Number(parsed.totalAnswered) || 0);
        quizState.totalCorrect = Math.max(0, Number(parsed.totalCorrect) || 0);
        quizState.sprintBestScore = Math.max(0, Math.min(QUIZ_SPRINT_ROUNDS, Number(parsed.sprintBestScore) || 0));
        quizState.sprintBestTimeSec = Math.max(0, Number(parsed.sprintBestTimeSec) || 0);
      }
    } catch (_err) {
      // 忽略本機儲存限制
    }
  }

  function saveQuizStats() {
    try {
      window.localStorage.setItem(
        QUIZ_STORAGE_KEY,
        JSON.stringify({
          bestStreak: quizState.bestStreak,
          totalAnswered: quizState.totalAnswered,
          totalCorrect: quizState.totalCorrect,
          sprintBestScore: quizState.sprintBestScore,
          sprintBestTimeSec: quizState.sprintBestTimeSec
        })
      );
    } catch (_err) {
      // 忽略本機儲存限制
    }
  }

  function getQuizCategory(key) {
    return QUIZ_CATEGORIES.find(function (cat) { return cat.key === key; }) || QUIZ_CATEGORIES[0];
  }

  function stopQuizSprintTimer() {
    if (quizState.sprintTimerId) {
      clearInterval(quizState.sprintTimerId);
      quizState.sprintTimerId = null;
    }
  }

  function startQuizSprintTimer() {
    stopQuizSprintTimer();
    quizState.sprintStartedAt = Date.now();
    quizState.sprintElapsedSec = 0;
    var timerEl = document.getElementById('quiz-sprint-timer');
    if (timerEl) timerEl.textContent = '0.0s';
    quizState.sprintTimerId = setInterval(function () {
      quizState.sprintElapsedSec = (Date.now() - quizState.sprintStartedAt) / 1000;
      var el = document.getElementById('quiz-sprint-timer');
      if (el) el.textContent = quizState.sprintElapsedSec.toFixed(1) + 's';
    }, 100);
  }

  function syncQuizSprintUI() {
    var sprintBar = document.getElementById('quiz-sprint-bar');
    var bestEl = document.getElementById('quiz-sprint-best');
    var progEl = document.getElementById('quiz-sprint-progress-label');
    var scoreEl = document.getElementById('quiz-sprint-score-label');
    var fillEl = document.getElementById('quiz-sprint-fill');
    var timerEl = document.getElementById('quiz-sprint-timer');

    if (bestEl) {
      bestEl.textContent = quizState.sprintBestScore > 0
        ? '最佳競速：' + quizState.sprintBestScore + '/' + QUIZ_SPRINT_ROUNDS +
          (quizState.sprintBestTimeSec > 0 ? ' · ' + quizState.sprintBestTimeSec.toFixed(1) + 's' : '')
        : '最佳競速：尚未完成';
    }
    if (sprintBar) sprintBar.hidden = quizState.playMode !== 'sprint';
    if (progEl) progEl.textContent = '第 ' + Math.min(QUIZ_SPRINT_ROUNDS, quizState.sprintIndex + 1) + ' / ' + QUIZ_SPRINT_ROUNDS + ' 題';
    if (scoreEl) scoreEl.textContent = '得分 ' + quizState.sprintScore;
    if (fillEl) {
      var doneCount = quizState.sprintFinished ? QUIZ_SPRINT_ROUNDS : quizState.sprintIndex + (quizState.answered ? 1 : 0);
      fillEl.style.width = Math.round((doneCount / QUIZ_SPRINT_ROUNDS) * 100) + '%';
    }
    if (timerEl && quizState.sprintFinished) {
      timerEl.textContent = quizState.sprintElapsedSec.toFixed(1) + 's';
    }
  }

  function getQuizCategoryLabel() {
    if (quizState.mode === 'mixed') return '綜合隨機';
    return getQuizCategory(quizState.mode).tag.replace('盲測', '');
  }

  function getQuizGradeAndVerdict(isSprint, val, elapsed) {
    if (isSprint) {
      if (val >= 9) return { grade: 'S', verdict: '賽道級知識庫！十題僅用 ' + elapsed + ' 秒拿下 ' + val + ' 分，堪稱性能活字典。' };
      if (val >= 7) return { grade: 'A', verdict: '判斷俐落精準，對各國旗艦的性能級距掌握相當到位。' };
      if (val >= 5) return { grade: 'B', verdict: '基礎紮實，再多比對幾輪紐柏林與推重比就能衝上 A 級！' };
      return { grade: 'C', verdict: '暖身完畢！善用「對決儀表」與「數據排行」熟悉對手數據再來挑戰。' };
    }
    if (val >= 10) return { grade: 'S', verdict: '連續猜中 ' + val + ' 題！對跨世代車款實力差距瞭若指掌。' };
    if (val >= 6) return { grade: 'A', verdict: '最高連勝 ' + val + ' 題，具備紮實的車壇數據直覺。' };
    if (val >= 3) return { grade: 'B', verdict: '穩定起步，試著挑戰十題競速賽檢驗整體實力！' };
    return { grade: 'C', verdict: '持續挑戰累積連勝紀錄，每局實測數值都能強化記憶。' };
  }

  function buildQuizExportSummary() {
    var isSprint = quizState.playMode === 'sprint' && quizState.sprintFinished;
    var acc = isSprint
      ? Math.round((quizState.sprintScore / QUIZ_SPRINT_ROUNDS) * 100)
      : (quizState.totalAnswered > 0 ? Math.round((quizState.totalCorrect / quizState.totalAnswered) * 100) : 0);
    var elapsed = Number(quizState.sprintElapsedSec.toFixed(1));
    var gv = getQuizGradeAndVerdict(isSprint, isSprint ? quizState.sprintScore : quizState.bestStreak, elapsed);
    return {
      playMode: isSprint ? 'sprint' : 'endless',
      categoryLabel: getQuizCategoryLabel(),
      grade: gv.grade,
      verdict: gv.verdict,
      score: quizState.sprintScore,
      totalRounds: QUIZ_SPRINT_ROUNDS,
      accuracy: acc,
      elapsedSec: elapsed,
      bestSprintScore: quizState.sprintBestScore,
      bestStreak: quizState.bestStreak,
      streak: quizState.streak,
      totalAnswered: quizState.totalAnswered
    };
  }

  function triggerQuizCardExport() {
    if (!window.CarExport || typeof window.CarExport.exportQuizResultCard !== 'function') {
      showToast('圖卡匯出模組尚未載入');
      return;
    }
    var summary = buildQuizExportSummary();
    window.CarExport.exportQuizResultCard(summary)
      .then(function () {
        showToast('已匯出性能盲測戰績圖卡 PNG');
      })
      .catch(function () {
        showToast('匯出戰績圖卡失敗，請稍後再試');
      });
  }

  function syncQuizStatsUI() {
    var streakEl = document.getElementById('quiz-streak-val');
    var bestEl = document.getElementById('quiz-best-val');
    var accEl = document.getElementById('quiz-accuracy-val');
    if (streakEl) streakEl.textContent = String(quizState.streak);
    if (bestEl) bestEl.textContent = String(quizState.bestStreak);
    if (accEl) {
      accEl.textContent = quizState.totalAnswered > 0
        ? Math.round((quizState.totalCorrect / quizState.totalAnswered) * 100) + '%'
        : '—';
    }
    syncQuizSprintUI();
  }

  function pickQuizRound() {
    var catKey = quizState.mode === 'mixed'
      ? QUIZ_CATEGORIES[Math.floor(Math.random() * QUIZ_CATEGORIES.length)].key
      : quizState.mode;
    var cat = getQuizCategory(catKey);
    var pool = cars.filter(function (c) { return cat.getValue(c) !== null; });
    if (pool.length < 2) {
      cat = QUIZ_CATEGORIES[0];
      pool = cars.filter(function (c) { return cat.getValue(c) !== null; });
    }

    var carA = null;
    var carB = null;
    // 優先抽選差距具挑戰性且無平手的對手組合
    for (var attempt = 0; attempt < 80; attempt++) {
      var a = pool[Math.floor(Math.random() * pool.length)];
      var b = pool[Math.floor(Math.random() * pool.length)];
      if (!a || !b || a.id === b.id) continue;
      var diff = Math.abs(cat.getValue(a) - cat.getValue(b));
      if (diff >= cat.minGap && diff <= cat.maxGap) {
        carA = a;
        carB = b;
        break;
      }
    }
    if (!carA || !carB) {
      for (var fallback = 0; fallback < 60; fallback++) {
        var fa = pool[Math.floor(Math.random() * pool.length)];
        var fb = pool[Math.floor(Math.random() * pool.length)];
        if (fa && fb && fa.id !== fb.id && cat.getValue(fa) !== cat.getValue(fb)) {
          carA = fa;
          carB = fb;
          break;
        }
      }
    }
    if (!carA || !carB) return;

    var valA = cat.getValue(carA);
    var valB = cat.getValue(carB);
    var winner = cat.lowerIsBetter ? (valA < valB ? carA : carB) : (valA > valB ? carA : carB);

    quizState.category = cat.key;
    quizState.pair = [carA, carB];
    quizState.winnerId = winner.id;
    quizState.answered = false;
    renderQuizRound();
  }

  function renderQuizRound() {
    var cat = getQuizCategory(quizState.category);
    var tagEl = document.getElementById('quiz-category-tag');
    var qEl = document.getElementById('quiz-question-text');
    var gridEl = document.getElementById('quiz-versus-grid');
    var fbEl = document.getElementById('quiz-feedback');
    var nextBtn = document.getElementById('quiz-next-btn');

    if (tagEl) tagEl.textContent = cat.tag;
    if (qEl) qEl.textContent = cat.getQuestion();
    if (fbEl) {
      fbEl.hidden = true;
      fbEl.className = 'quiz-feedback';
      fbEl.textContent = '';
    }
    if (nextBtn) nextBtn.disabled = true;
    if (!gridEl) return;

    gridEl.innerHTML = quizState.pair
      .map(function (c, idx) {
        return (
          '<button type="button" class="quiz-car-card" data-quiz-pick="' +
          escapeHtml(c.id) +
          '">' +
          '<div class="quiz-car-media">' +
          '<img src="' +
          escapeHtml(c.image) +
          '" alt="' +
          escapeHtml(c.brand + ' ' + c.model) +
          '" referrerpolicy="no-referrer" />' +
          '<span class="quiz-card-slot">' +
          (idx === 0 ? 'A' : 'B') +
          '</span>' +
          '</div>' +
          '<div class="quiz-car-body">' +
          '<span class="quiz-car-meta">' +
          escapeHtml(c.country + ' · ' + c.year + ' · ' + c.powertrainLabel) +
          '</span>' +
          '<strong class="quiz-car-name">' +
          escapeHtml(c.brand + ' ' + c.model) +
          '</strong>' +
          '<span class="quiz-car-sub">' +
          escapeHtml(c.engine) +
          '</span>' +
          '<div class="quiz-reveal-box" hidden>' +
          '<span class="quiz-reveal-label">' +
          escapeHtml(cat.tag.replace('盲測', '實測')) +
          '</span>' +
          '<strong class="quiz-reveal-val tabular-nums">' +
          escapeHtml(cat.format(c)) +
          '</strong>' +
          '</div>' +
          '</div>' +
          '</button>'
        );
      })
      .join('');

    gridEl.querySelectorAll('.quiz-car-media img').forEach(function (img, idx) {
      if (quizState.pair[idx]) bindImageFallback(img, quizState.pair[idx]);
    });

    gridEl.querySelectorAll('[data-quiz-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (quizState.answered) return;
        handleQuizAnswer(btn.getAttribute('data-quiz-pick'));
      });
    });

    syncQuizStatsUI();
  }

  function handleQuizAnswer(pickedId) {
    if (quizState.answered || quizState.pair.length < 2) return;
    quizState.answered = true;
    var isCorrect = pickedId === quizState.winnerId;
    quizState.totalAnswered += 1;
    if (isCorrect) {
      quizState.totalCorrect += 1;
      quizState.streak += 1;
      if (quizState.streak > quizState.bestStreak) {
        quizState.bestStreak = quizState.streak;
      }
    } else {
      quizState.streak = 0;
    }
    saveQuizStats();
    syncQuizStatsUI();

    var gridEl = document.getElementById('quiz-versus-grid');
    if (gridEl) {
      gridEl.querySelectorAll('[data-quiz-pick]').forEach(function (card) {
        var cid = card.getAttribute('data-quiz-pick');
        card.disabled = true;
        var reveal = card.querySelector('.quiz-reveal-box');
        if (reveal) reveal.hidden = false;
        if (cid === quizState.winnerId) {
          card.classList.add('is-correct');
        } else if (cid === pickedId && !isCorrect) {
          card.classList.add('is-wrong');
        } else {
          card.classList.add('is-dimmed');
        }
      });
    }

    var cat = getQuizCategory(quizState.category);
    var winner = quizState.pair.find(function (c) { return c.id === quizState.winnerId; });
    var loser = quizState.pair.find(function (c) { return c.id !== quizState.winnerId; });
    var fbEl = document.getElementById('quiz-feedback');
    if (fbEl && winner && loser) {
      var diffText = '';
      if (cat.key === 'accel') {
        diffText = '快了 ' + Math.abs(cat.getValue(winner) - cat.getValue(loser)).toFixed(2).replace(/\.?0+$/, '') + ' 秒';
      } else if (cat.key === 'hp') {
        diffText = '多出 ' + U().formatPower(Math.abs(cat.getValue(winner) - cat.getValue(loser)));
      } else if (cat.key === 'topSpeed') {
        diffText = '高出 ' + U().formatSpeed(Math.abs(cat.getValue(winner) - cat.getValue(loser)));
      } else if (cat.key === 'price') {
        diffText = '差距約 ' + formatPriceUsd(Math.abs(cat.getValue(winner) - cat.getValue(loser)));
      } else if (cat.key === 'ring') {
        diffText = '快了 ' + Math.abs(cat.getValue(winner) - cat.getValue(loser)).toFixed(2) + ' 秒';
      }
      fbEl.hidden = false;
      fbEl.className = 'quiz-feedback ' + (isCorrect ? 'is-correct' : 'is-wrong');
      fbEl.innerHTML =
        '<strong>' +
        (isCorrect ? '判斷精準！' : '差一點！') +
        '</strong> ' +
        escapeHtml(winner.brand + ' ' + winner.model) +
        '（' +
        escapeHtml(cat.format(winner)) +
        '）勝過 ' +
        escapeHtml(loser.brand + ' ' + loser.model) +
        '（' +
        escapeHtml(cat.format(loser)) +
        '），' +
        escapeHtml(diffText) +
        '。';
    }

    if (quizState.playMode === 'sprint' && isCorrect) {
      quizState.sprintScore += 1;
    }
    syncQuizSprintUI();

    var nextBtn = document.getElementById('quiz-next-btn');
    if (nextBtn) {
      nextBtn.disabled = false;
      if (quizState.playMode === 'sprint' && quizState.sprintIndex + 1 >= QUIZ_SPRINT_ROUNDS) {
        nextBtn.textContent = '查看結算戰績 ›';
      } else {
        nextBtn.textContent = '下一題 ›';
      }
      nextBtn.focus();
    }
  }

  function renderQuizSprintSummary() {
    stopQuizSprintTimer();
    quizState.sprintFinished = true;
    quizState.sprintElapsedSec = Math.max(0.1, (Date.now() - quizState.sprintStartedAt) / 1000);
    var isNewRecord =
      quizState.sprintScore > quizState.sprintBestScore ||
      (quizState.sprintScore === quizState.sprintBestScore &&
        quizState.sprintBestScore > 0 &&
        (quizState.sprintBestTimeSec === 0 || quizState.sprintElapsedSec < quizState.sprintBestTimeSec));
    if (isNewRecord) {
      quizState.sprintBestScore = quizState.sprintScore;
      quizState.sprintBestTimeSec = Number(quizState.sprintElapsedSec.toFixed(1));
      saveQuizStats();
    }
    syncQuizStatsUI();

    var playArea = document.getElementById('quiz-play-area');
    var summaryEl = document.getElementById('quiz-summary-card');
    var nextBtn = document.getElementById('quiz-next-btn');
    if (playArea) playArea.hidden = true;
    if (nextBtn) {
      nextBtn.disabled = false;
      nextBtn.textContent = '再挑戰一局';
    }
    if (!summaryEl) return;
    summaryEl.hidden = false;

    var acc = Math.round((quizState.sprintScore / QUIZ_SPRINT_ROUNDS) * 100);
    var gv = getQuizGradeAndVerdict(true, quizState.sprintScore, quizState.sprintElapsedSec.toFixed(1));
    summaryEl.innerHTML =
      '<div class="quiz-summary-head">' +
        '<div class="quiz-summary-grade' + (gv.grade === 'S' ? ' is-s' : '') + '">' + gv.grade + '</div>' +
        '<div>' +
          '<h3 class="quiz-summary-title">十題競速賽完成' + (isNewRecord ? ' · 新紀錄' : '') + '</h3>' +
          '<p class="quiz-summary-verdict">' + escapeHtml(gv.verdict) + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="quiz-summary-stats tabular-nums">' +
        '<div><span>得分</span><strong>' + quizState.sprintScore + ' / ' + QUIZ_SPRINT_ROUNDS + '</strong></div>' +
        '<div><span>答對率</span><strong>' + acc + '%</strong></div>' +
        '<div><span>耗時</span><strong>' + quizState.sprintElapsedSec.toFixed(1) + 's</strong></div>' +
        '<div><span>最佳紀錄</span><strong>' + quizState.sprintBestScore + '/10</strong></div>' +
      '</div>' +
      '<div class="quiz-summary-actions">' +
        '<button type="button" id="quiz-summary-export-btn" class="btn btn-secondary">匯出戰績圖卡 PNG</button>' +
        '<button type="button" id="quiz-summary-retry-btn" class="btn btn-primary">再挑戰十題競速</button>' +
      '</div>';

    var expBtn = document.getElementById('quiz-summary-export-btn');
    var retryBtn = document.getElementById('quiz-summary-retry-btn');
    if (expBtn) expBtn.addEventListener('click', triggerQuizCardExport);
    if (retryBtn) retryBtn.addEventListener('click', startQuizSprint);
  }

  function startQuizSprint() {
    quizState.sprintIndex = 0;
    quizState.sprintScore = 0;
    quizState.sprintFinished = false;
    var playArea = document.getElementById('quiz-play-area');
    var summaryEl = document.getElementById('quiz-summary-card');
    var nextBtn = document.getElementById('quiz-next-btn');
    if (playArea) playArea.hidden = false;
    if (summaryEl) {
      summaryEl.hidden = true;
      summaryEl.innerHTML = '';
    }
    if (nextBtn) nextBtn.textContent = '下一題 ›';
    startQuizSprintTimer();
    syncQuizSprintUI();
    pickQuizRound();
  }

  function advanceQuizNext() {
    if (quizState.playMode === 'sprint') {
      if (quizState.sprintFinished) {
        startQuizSprint();
        return;
      }
      if (quizState.sprintIndex + 1 >= QUIZ_SPRINT_ROUNDS) {
        renderQuizSprintSummary();
        return;
      }
      quizState.sprintIndex += 1;
      syncQuizSprintUI();
      pickQuizRound();
      return;
    }
    pickQuizRound();
  }

  function openQuizModal(triggerEl) {
    var modal = document.getElementById('quiz-modal');
    if (!modal) return;
    closeAllNavDropdowns();
    closeMobileDrawer();
    quizState.lastFocus = triggerEl || document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (quizState.playMode === 'sprint') {
      startQuizSprint();
    } else {
      var playArea = document.getElementById('quiz-play-area');
      var summaryEl = document.getElementById('quiz-summary-card');
      if (playArea) playArea.hidden = false;
      if (summaryEl) summaryEl.hidden = true;
      syncQuizSprintUI();
      pickQuizRound();
    }
    var closeBtn = document.getElementById('quiz-modal-close-btn');
    if (closeBtn) closeBtn.focus();
  }

  function closeQuizModal() {
    var modal = document.getElementById('quiz-modal');
    if (!modal || modal.hidden) return;
    stopQuizSprintTimer();
    modal.hidden = true;
    var anyOpen = Array.prototype.some.call(document.querySelectorAll('.modal-backdrop'), function (m) {
      return !m.hidden;
    });
    if (!anyOpen) document.body.style.overflow = '';
    if (quizState.lastFocus && typeof quizState.lastFocus.focus === 'function') {
      quizState.lastFocus.focus();
    }
    quizState.lastFocus = null;
  }

  function setupQuizModal() {
    loadQuizStats();
    syncQuizStatsUI();

    var openDesktop = document.getElementById('nav-quiz-open-btn');
    var openMobile = document.getElementById('mobile-quiz-open-btn');
    if (openDesktop) openDesktop.addEventListener('click', function () { openQuizModal(openDesktop); });
    if (openMobile) openMobile.addEventListener('click', function () { openQuizModal(openMobile); });

    var modal = document.getElementById('quiz-modal');
    var closeBtn = document.getElementById('quiz-modal-close-btn');
    var nextBtn = document.getElementById('quiz-next-btn');
    var resetBtn = document.getElementById('quiz-reset-stats-btn');
    var exportBtn = document.getElementById('quiz-export-png-btn');

    if (closeBtn) closeBtn.addEventListener('click', closeQuizModal);
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeQuizModal();
      });
    }
    if (nextBtn) nextBtn.addEventListener('click', advanceQuizNext);
    if (exportBtn) exportBtn.addEventListener('click', triggerQuizCardExport);
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        quizState.streak = 0;
        quizState.bestStreak = 0;
        quizState.totalAnswered = 0;
        quizState.totalCorrect = 0;
        quizState.sprintBestScore = 0;
        quizState.sprintBestTimeSec = 0;
        saveQuizStats();
        syncQuizStatsUI();
        showToast('已重置性能盲測本機戰績');
      });
    }

    document.querySelectorAll('#quiz-format-bar [data-quiz-format]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var fmt = btn.getAttribute('data-quiz-format') === 'sprint' ? 'sprint' : 'endless';
        quizState.playMode = fmt;
        document.querySelectorAll('#quiz-format-bar [data-quiz-format]').forEach(function (b) {
          var active = b.getAttribute('data-quiz-format') === fmt;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        if (fmt === 'sprint') {
          startQuizSprint();
        } else {
          stopQuizSprintTimer();
          quizState.sprintFinished = false;
          var playArea = document.getElementById('quiz-play-area');
          var summaryEl = document.getElementById('quiz-summary-card');
          if (playArea) playArea.hidden = false;
          if (summaryEl) summaryEl.hidden = true;
          if (nextBtn) nextBtn.textContent = '下一題 ›';
          syncQuizSprintUI();
          pickQuizRound();
        }
      });
    });

    document.querySelectorAll('#quiz-mode-bar [data-quiz-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-quiz-mode') || 'mixed';
        quizState.mode = mode;
        document.querySelectorAll('#quiz-mode-bar [data-quiz-mode]').forEach(function (b) {
          var active = b.getAttribute('data-quiz-mode') === mode;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        if (quizState.playMode === 'sprint') startQuizSprint();
        else pickQuizRound();
      });
    });
  }

  /* ========================================================================
     個人車迷護照與本機資料備份管理彈窗 (#passport-modal)
     ======================================================================== */

  var UNITS_STORAGE_KEY = 'global_car_units_v1';
  var BACKUP_FORMAT_ID = 'global-car-atlas-backup';
  var BACKUP_SCHEMA_VERSION = 1;

  var passportState = {
    activeTab: 'stats',
    lastFocus: null,
    pendingBackup: null,
    resetConfirmArmed: false
  };

  function getManagedStorageSpecs() {
    return [
      {
        key: FAVORITES_STORAGE_KEY,
        label: '收藏清單',
        describe: function () { return state.favoriteIds.length + ' 輛車款'; }
      },
      {
        key: CAR_NOTES_STORAGE_KEY,
        label: '個人單車筆記與標籤',
        describe: function () { return countCarNoteRecords() + ' 輛車含筆記或標籤'; }
      },
      {
        key: DREAM_GARAGE_STORAGE_KEY,
        label: '夢幻車庫挑戰與存檔',
        describe: function () {
          return '目前 ' + state.dgSelectedIds.length + ' 輛 · 已存 ' + state.dgSavedLineups.length + ' 組陣容';
        }
      },
      {
        key: QUIZ_STORAGE_KEY,
        label: '性能盲測挑戰戰績',
        describe: function () {
          return '作答 ' + quizState.totalAnswered + ' 題 · 最高連勝 ' + quizState.bestStreak;
        }
      },
      {
        key: SAVED_BUILDS_STORAGE_KEY,
        label: '已儲存自訂改裝車',
        describe: function () { return state.savedBuilds.length + ' 輛車款'; }
      },
      {
        key: CUSTOM_SIM_STORAGE_KEY,
        label: '自訂性能模擬器設定',
        describe: function () { return state.customSim ? state.customSim.name : '預設配置'; }
      },
      {
        key: STORAGE_KEY,
        label: '雙車對決席位',
        describe: function () { return state.compareIds.length + ' 個席位'; }
      },
      {
        key: RECENT_STORAGE_KEY,
        label: '近期瀏覽車款',
        describe: function () { return state.recentIds.length + ' 輛紀錄'; }
      },
      {
        key: UNITS_STORAGE_KEY,
        label: '顯示單位與貨幣偏好',
        describe: function () { return U().getSummaryBadgeText(); }
      },
      {
        key: THEME_STORAGE_KEY,
        label: '介面深淺主題',
        describe: function () { return state.theme === 'light' ? '淺色主題' : '深色主題'; }
      }
    ];
  }

  function getLocalStorageItemBytes(key) {
    try {
      var val = window.localStorage.getItem(key);
      if (!val) return 0;
      return new Blob([val]).size;
    } catch (_err) {
      return 0;
    }
  }

  function formatByteLabel(bytes) {
    if (bytes <= 0) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    return (bytes / 1024).toFixed(bytes >= 10240 ? 0 : 1) + ' KB';
  }

  function collectPassportSampleCars() {
    var seen = {};
    var pool = [];
    function pushId(id) {
      if (seen[id]) return;
      var c = getCarById(id);
      if (c) {
        seen[id] = true;
        pool.push(c);
      }
    }
    state.favoriteIds.forEach(pushId);
    state.recentIds.forEach(pushId);
    state.dgSelectedIds.forEach(pushId);
    state.dgSavedLineups.forEach(function (rec) {
      if (rec && Array.isArray(rec.ids)) rec.ids.forEach(pushId);
    });
    return pool;
  }

  function renderPassportStorageBadge() {
    var pill = document.getElementById('passport-storage-total');
    if (!pill) return;
    var totalBytes = getManagedStorageSpecs().reduce(function (sum, spec) {
      return sum + getLocalStorageItemBytes(spec.key);
    }, 0);
    pill.textContent = '本機使用 ' + formatByteLabel(totalBytes);
  }

  function renderPassportStats() {
    renderPassportStorageBadge();
    var kpiGrid = document.getElementById('passport-kpi-grid');
    var ptBars = document.getElementById('passport-pt-bars');
    var ptSampleEl = document.getElementById('passport-pt-sample');
    var countryList = document.getElementById('passport-country-list');
    var badgeGrid = document.getElementById('passport-badge-grid');
    var badgeCountEl = document.getElementById('passport-badge-count');

    var sampleCars = collectPassportSampleCars();
    var totalAcc = quizState.totalAnswered > 0
      ? Math.round((quizState.totalCorrect / quizState.totalAnswered) * 100) + '%'
      : '—';

    if (kpiGrid) {
      kpiGrid.innerHTML =
        '<div class="passport-kpi-cell">' +
          '<span class="passport-kpi-label">已收藏車款</span>' +
          '<strong class="passport-kpi-val tabular-nums">' + state.favoriteIds.length + '</strong>' +
          '<span class="passport-kpi-sub">占全館 ' + Math.round((state.favoriteIds.length / Math.max(1, cars.length)) * 100) + '%</span>' +
        '</div>' +
        '<div class="passport-kpi-cell">' +
          '<span class="passport-kpi-label">夢幻車庫紀錄</span>' +
          '<strong class="passport-kpi-val tabular-nums">' + state.dgSavedLineups.length + ' 組</strong>' +
          '<span class="passport-kpi-sub">目前編制 ' + state.dgSelectedIds.length + ' 輛 · 自訂車 ' + state.savedBuilds.length + ' 輛</span>' +
        '</div>' +
        '<div class="passport-kpi-cell">' +
          '<span class="passport-kpi-label">盲測最高連勝</span>' +
          '<strong class="passport-kpi-val tabular-nums">' + quizState.bestStreak + '</strong>' +
          '<span class="passport-kpi-sub">累積答對率 ' + totalAcc + '（' + quizState.totalAnswered + ' 題）</span>' +
        '</div>' +
        '<div class="passport-kpi-cell">' +
          '<span class="passport-kpi-label">關注車款樣本</span>' +
          '<strong class="passport-kpi-val tabular-nums">' + sampleCars.length + '</strong>' +
          '<span class="passport-kpi-sub">收藏 / 夢幻車庫 / 近期瀏覽聯集</span>' +
        '</div>';
    }

    if (ptSampleEl) ptSampleEl.textContent = sampleCars.length + ' 輛樣本';
    if (ptBars) {
      if (!sampleCars.length) {
        ptBars.innerHTML = '<p class="passport-empty">尚未累積收藏或瀏覽紀錄，開始探索車款後這裡會自動分析動力偏好。</p>';
      } else {
        var ptDefs = [
          { key: 'ice', label: '內燃機', cls: 'is-ice' },
          { key: 'hybrid', label: '油電混動', cls: 'is-hybrid' },
          { key: 'ev', label: '純電驅動', cls: 'is-ev' }
        ];
        ptBars.innerHTML = ptDefs.map(function (def) {
          var cnt = sampleCars.filter(function (c) { return c.powertrainType === def.key; }).length;
          var pct = Math.round((cnt / sampleCars.length) * 100);
          return (
            '<div class="passport-bar-row">' +
              '<div class="passport-bar-meta">' +
                '<span>' + def.label + '</span>' +
                '<strong class="tabular-nums">' + cnt + ' 輛 (' + pct + '%)</strong>' +
              '</div>' +
              '<div class="passport-bar-track">' +
                '<div class="passport-bar-fill ' + def.cls + '" style="width:' + pct + '%"></div>' +
              '</div>' +
            '</div>'
          );
        }).join('');
      }
    }

    if (countryList) {
      var counts = {};
      function addWeight(carId, weight) {
        var c = getCarById(carId);
        if (!c || !c.country) return;
        counts[c.country] = (counts[c.country] || 0) + weight;
      }
      state.favoriteIds.forEach(function (id) { addWeight(id, 3); });
      state.dgSelectedIds.forEach(function (id) { addWeight(id, 2); });
      state.recentIds.forEach(function (id) { addWeight(id, 1); });

      var ranked = Object.keys(counts)
        .map(function (name) { return { name: name, score: counts[name] }; })
        .sort(function (a, b) { return b.score - a.score; })
        .slice(0, 5);

      if (!ranked.length) {
        countryList.innerHTML = '<p class="passport-empty">加入收藏、編組夢幻車庫或檢視車款後，會統計你最常關注的汽車產地。</p>';
      } else {
        countryList.innerHTML = ranked.map(function (item, idx) {
          return (
            '<button type="button" class="passport-country-item" data-passport-country="' + escapeHtml(item.name) + '">' +
              '<span class="passport-country-rank tabular-nums">#' + (idx + 1) + '</span>' +
              '<span class="passport-country-name">' + escapeHtml(item.name) + '</span>' +
              '<span class="passport-country-score tabular-nums">熱度 ' + item.score + '</span>' +
              '<span class="passport-country-go" aria-hidden="true">›</span>' +
            '</button>'
          );
        }).join('');
        countryList.querySelectorAll('[data-passport-country]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var cname = btn.getAttribute('data-passport-country');
            if (!cname) return;
            closePassportModal();
            state.garageView = 'all';
            state.region = 'all';
            state.powertrain = 'all';
            state.brandCategory = 'all';
            state.brandName = 'all';
            state.search = cname;
            state.garageLimit = getInitialGarageLimit();
            var searchEl = document.getElementById('car-search');
            if (searchEl) searchEl.value = cname;
            setGarageView('all');
            renderGarage();
            scrollToSection('garage');
            showToast('已篩選「' + cname + '」相關車款');
          });
        });
      }
    }

    // 計算六大圖鑑里程碑徽章
    var regionMap = {};
    var ringCount = 0;
    sampleCars.forEach(function (c) {
      if (c.region) regionMap[c.region] = true;
      if (c.nurburgring && typeof c.nurburgring.lapSeconds === 'number') ringCount += 1;
    });
    var distinctRegions = Object.keys(regionMap).length;
    var badges = [
      {
        title: '初識名駒',
        desc: '收藏或瀏覽第 1 輛車款',
        current: sampleCars.length,
        target: 1
      },
      {
        title: '十車典藏',
        desc: '收藏夾達 10 輛性能車',
        current: state.favoriteIds.length,
        target: 10
      },
      {
        title: '跨洲視野',
        desc: '關注車款橫跨 3 個大洲',
        current: distinctRegions,
        target: 3
      },
      {
        title: '北環常客',
        desc: '關注 3 輛有官方北環計時的車',
        current: ringCount,
        target: 3
      },
      {
        title: '夢幻策展人',
        desc: '儲存至少 1 組夢幻車庫陣容',
        current: state.dgSavedLineups.length,
        target: 1
      },
      {
        title: '盲測神手',
        desc: '性能盲測最高連勝達 5 題',
        current: quizState.bestStreak,
        target: 5
      }
    ];
    var unlockedCount = badges.filter(function (b) { return b.current >= b.target; }).length;
    if (badgeCountEl) badgeCountEl.textContent = '已解鎖 ' + unlockedCount + ' / ' + badges.length;
    if (badgeGrid) {
      badgeGrid.innerHTML = badges.map(function (b) {
        var unlocked = b.current >= b.target;
        var pct = Math.min(100, Math.round((b.current / b.target) * 100));
        return (
          '<article class="passport-badge-card' + (unlocked ? ' is-unlocked' : '') + '">' +
            '<div class="passport-badge-top">' +
              '<strong class="passport-badge-title">' + escapeHtml(b.title) + '</strong>' +
              '<span class="passport-badge-status">' + (unlocked ? '已解鎖' : '進行中') + '</span>' +
            '</div>' +
            '<p class="passport-badge-desc">' + escapeHtml(b.desc) + '</p>' +
            '<div class="passport-badge-prog-row">' +
              '<div class="passport-bar-track"><div class="passport-bar-fill' + (unlocked ? ' is-unlocked' : '') + '" style="width:' + pct + '%"></div></div>' +
              '<span class="passport-badge-ratio tabular-nums">' + Math.min(b.current, b.target) + '/' + b.target + '</span>' +
            '</div>' +
          '</article>'
        );
      }).join('');
    }
  }

  function renderPassportStorageList() {
    renderPassportStorageBadge();
    var listEl = document.getElementById('passport-storage-list');
    if (!listEl) return;
    listEl.innerHTML = getManagedStorageSpecs().map(function (spec) {
      var bytes = getLocalStorageItemBytes(spec.key);
      return (
        '<div class="passport-storage-row">' +
          '<div class="passport-storage-info">' +
            '<strong class="passport-storage-label">' + escapeHtml(spec.label) + '</strong>' +
            '<span class="passport-storage-desc">' + escapeHtml(spec.describe()) + '</span>' +
          '</div>' +
          '<span class="passport-storage-size tabular-nums">' + formatByteLabel(bytes) + '</span>' +
        '</div>'
      );
    }).join('');
  }

  function buildFullBackupPayload() {
    var data = {};
    getManagedStorageSpecs().forEach(function (spec) {
      try {
        var raw = window.localStorage.getItem(spec.key);
        if (raw !== null) {
          if (spec.key === THEME_STORAGE_KEY) {
            data[spec.key] = raw;
          } else {
            data[spec.key] = JSON.parse(raw);
          }
        }
      } catch (_err) {
        // 單鍵解析失敗時跳過
      }
    });
    return {
      format: BACKUP_FORMAT_ID,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      appTitle: '全球汽車性能圖鑑',
      data: data
    };
  }

  function exportBackupJsonFile() {
    try {
      var payload = buildFullBackupPayload();
      var jsonStr = JSON.stringify(payload, null, 2);
      var blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var dateTag = new Date().toISOString().slice(0, 10);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'global-car-atlas-backup-' + dateTag + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast('已匯出本機紀錄備份檔（' + formatByteLabel(blob.size) + '）');
    } catch (_err) {
      showToast('匯出備份失敗，請確認瀏覽器支援檔案下載');
    }
  }

  function clearImportPreview() {
    passportState.pendingBackup = null;
    var previewEl = document.getElementById('passport-import-preview');
    if (previewEl) {
      previewEl.hidden = true;
      previewEl.innerHTML = '';
    }
    var inputEl = document.getElementById('passport-import-input');
    if (inputEl) inputEl.value = '';
  }

  function renderImportPreview(payload) {
    var previewEl = document.getElementById('passport-import-preview');
    if (!previewEl) return;
    var d = payload.data || {};
    var favCount = Array.isArray(d[FAVORITES_STORAGE_KEY]) ? d[FAVORITES_STORAGE_KEY].length : 0;
    var noteCount = d[CAR_NOTES_STORAGE_KEY] && typeof d[CAR_NOTES_STORAGE_KEY] === 'object'
      ? Object.keys(d[CAR_NOTES_STORAGE_KEY]).length
      : 0;
    var dgSavedCount = d[DREAM_GARAGE_STORAGE_KEY] && Array.isArray(d[DREAM_GARAGE_STORAGE_KEY].savedLineups)
      ? d[DREAM_GARAGE_STORAGE_KEY].savedLineups.length
      : 0;
    var buildCount = Array.isArray(d[SAVED_BUILDS_STORAGE_KEY]) ? d[SAVED_BUILDS_STORAGE_KEY].length : 0;
    var quizBest = d[QUIZ_STORAGE_KEY] && typeof d[QUIZ_STORAGE_KEY].bestStreak === 'number'
      ? d[QUIZ_STORAGE_KEY].bestStreak
      : 0;
    var keyCount = Object.keys(d).length;
    var exportedLabel = payload.exportedAt
      ? new Date(payload.exportedAt).toLocaleString('zh-TW', { hour12: false })
      : '未知時間';

    passportState.pendingBackup = payload;
    previewEl.hidden = false;
    previewEl.innerHTML =
      '<div class="passport-preview-head">' +
        '<div>' +
          '<strong class="passport-preview-title">備份檔驗證通過</strong>' +
          '<span class="passport-preview-meta">匯出時間：' + escapeHtml(exportedLabel) + ' · 共 ' + keyCount + ' 項紀錄</span>' +
        '</div>' +
      '</div>' +
      '<div class="passport-preview-stats tabular-nums">' +
        '<span>收藏 ' + favCount + ' 輛</span>' +
        '<span>筆記標籤 ' + noteCount + ' 筆</span>' +
        '<span>夢幻車庫存檔 ' + dgSavedCount + ' 組</span>' +
        '<span>改裝車 ' + buildCount + ' 輛</span>' +
        '<span>盲測連勝 ' + quizBest + '</span>' +
      '</div>' +
      '<div class="passport-preview-actions">' +
        '<button type="button" id="passport-import-cancel-btn" class="btn btn-subtle">取消</button>' +
        '<button type="button" id="passport-import-apply-btn" class="btn btn-primary">確認套用還原</button>' +
      '</div>';

    var cancelBtn = document.getElementById('passport-import-cancel-btn');
    var applyBtn = document.getElementById('passport-import-apply-btn');
    if (cancelBtn) cancelBtn.addEventListener('click', clearImportPreview);
    if (applyBtn) applyBtn.addEventListener('click', applyPendingBackup);
  }

  function handleBackupFileChange(e) {
    var file = e.target && e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('備份檔超過 2 MB 上限，請確認檔案正確');
      clearImportPreview();
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || parsed.format !== BACKUP_FORMAT_ID || !parsed.data || typeof parsed.data !== 'object') {
          showToast('無法辨識此檔案，請選擇本圖鑑匯出的 JSON 備份檔');
          clearImportPreview();
          return;
        }
        renderImportPreview(parsed);
      } catch (_err) {
        showToast('JSON 格式解析失敗，請確認檔案未損毀');
        clearImportPreview();
      }
    };
    reader.onerror = function () {
      showToast('讀取檔案時發生錯誤');
      clearImportPreview();
    };
    reader.readAsText(file, 'utf-8');
  }

  function refreshAppAfterStorageChange() {
    state.compareIds = loadSavedCompareIds();
    state.favoriteIds = loadSavedFavoriteIds();
    state.favTagFilter = 'all';
    state.carNotes = loadCarNotes();
    state.recentIds = loadRecentCarIds();
    state.customSim = loadSavedCustomSim();
    state.savedBuilds = loadSavedBuilds();
    state.dgTier = 'balanced';
    state.dgSelectedIds = [];
    state.dgSavedLineups = [];
    loadDreamGarageStore();
    quizState.streak = 0;
    quizState.bestStreak = 0;
    quizState.totalAnswered = 0;
    quizState.totalCorrect = 0;
    quizState.sprintBestScore = 0;
    quizState.sprintBestTimeSec = 0;
    loadQuizStats();
    syncQuizStatsUI();

    var storedTheme = 'dark';
    try {
      if (window.localStorage.getItem(THEME_STORAGE_KEY) === 'light') storedTheme = 'light';
    } catch (_err) {}
    if (window.CarUnits && typeof window.CarUnits.reloadUnits === 'function') {
      window.CarUnits.reloadUnits();
    }
    applyTheme(storedTheme, false);
    updateDuelCountUI();
    rerenderAllForUnitChange();
    renderRecentViewedBar();
    renderPassportStats();
    renderPassportStorageList();
  }

  function applyPendingBackup() {
    var payload = passportState.pendingBackup;
    if (!payload || !payload.data) return;
    var validKeys = getManagedStorageSpecs().map(function (s) { return s.key; });
    var restoredCount = 0;

    validKeys.forEach(function (key) {
      if (!Object.prototype.hasOwnProperty.call(payload.data, key)) return;
      var val = payload.data[key];
      try {
        if (key === THEME_STORAGE_KEY) {
          var t = val === 'light' ? 'light' : 'dark';
          window.localStorage.setItem(key, t);
        } else {
          window.localStorage.setItem(key, JSON.stringify(val));
        }
        restoredCount += 1;
      } catch (_err) {
        // 忽略單鍵寫入限制
      }
    });

    clearImportPreview();
    refreshAppAfterStorageChange();
    showToast('已成功還原 ' + restoredCount + ' 項本機紀錄');
  }

  function disarmPassportReset() {
    passportState.resetConfirmArmed = false;
    var resetBtn = document.getElementById('passport-reset-btn');
    var cancelBtn = document.getElementById('passport-reset-cancel-btn');
    if (resetBtn) resetBtn.textContent = '清除全部紀錄';
    if (cancelBtn) cancelBtn.hidden = true;
  }

  function handlePassportResetClick() {
    var resetBtn = document.getElementById('passport-reset-btn');
    var cancelBtn = document.getElementById('passport-reset-cancel-btn');
    if (!passportState.resetConfirmArmed) {
      passportState.resetConfirmArmed = true;
      if (resetBtn) resetBtn.textContent = '再次確認清除';
      if (cancelBtn) cancelBtn.hidden = false;
      return;
    }

    getManagedStorageSpecs().forEach(function (spec) {
      try {
        window.localStorage.removeItem(spec.key);
      } catch (_err) {}
    });
    disarmPassportReset();
    clearImportPreview();
    refreshAppAfterStorageChange();
    showToast('已清除全部本機紀錄並恢復初始預設值');
  }

  function activatePassportTab(tabId) {
    var nextTab = tabId === 'data' ? 'data' : 'stats';
    passportState.activeTab = nextTab;
    document.querySelectorAll('[data-passport-tab]').forEach(function (btn) {
      var active = btn.getAttribute('data-passport-tab') === nextTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    var statsPanel = document.getElementById('passport-panel-stats');
    var dataPanel = document.getElementById('passport-panel-data');
    if (statsPanel) statsPanel.hidden = nextTab !== 'stats';
    if (dataPanel) dataPanel.hidden = nextTab !== 'data';
    if (nextTab === 'stats') {
      renderPassportStats();
    } else {
      renderPassportStorageList();
    }
  }

  function openPassportModal(triggerEl, initialTab) {
    var modal = document.getElementById('passport-modal');
    if (!modal) return;
    closeAllNavDropdowns();
    closeMobileDrawer();
    passportState.lastFocus = triggerEl || document.activeElement;
    disarmPassportReset();
    clearImportPreview();
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    activatePassportTab(initialTab || 'stats');
    var closeBtn = document.getElementById('passport-modal-close-btn');
    if (closeBtn) closeBtn.focus();
  }

  function closePassportModal() {
    var modal = document.getElementById('passport-modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    disarmPassportReset();
    var anyOpen = Array.prototype.some.call(document.querySelectorAll('.modal-backdrop'), function (m) {
      return !m.hidden;
    });
    if (!anyOpen) document.body.style.overflow = '';
    if (passportState.lastFocus && typeof passportState.lastFocus.focus === 'function') {
      passportState.lastFocus.focus();
    }
    passportState.lastFocus = null;
  }

  function buildPassportExportData() {
    var sampleCars = collectPassportSampleCars();
    var totalAcc = quizState.totalAnswered > 0
      ? Math.round((quizState.totalCorrect / quizState.totalAnswered) * 100) + '%'
      : '—';

    var ptDefs = [
      { key: 'ice', label: '內燃機' },
      { key: 'hybrid', label: '油電混動' },
      { key: 'ev', label: '純電驅動' }
    ];
    var ptBreakdown = ptDefs.map(function (def) {
      var cnt = sampleCars.filter(function (c) { return c.powertrainType === def.key; }).length;
      return {
        label: def.label,
        count: cnt,
        pct: sampleCars.length ? Math.round((cnt / sampleCars.length) * 100) : 0
      };
    });

    var counts = {};
    function addWeight(carId, weight) {
      var c = getCarById(carId);
      if (!c || !c.country) return;
      counts[c.country] = (counts[c.country] || 0) + weight;
    }
    state.favoriteIds.forEach(function (id) { addWeight(id, 3); });
    state.dgSelectedIds.forEach(function (id) { addWeight(id, 2); });
    state.recentIds.forEach(function (id) { addWeight(id, 1); });

    var topCountries = Object.keys(counts)
      .map(function (name) { return { name: name, score: counts[name] }; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, 3);

    var regionMap = {};
    var ringCount = 0;
    sampleCars.forEach(function (c) {
      if (c.region) regionMap[c.region] = true;
      if (c.nurburgring && typeof c.nurburgring.lapSeconds === 'number') ringCount += 1;
    });
    var distinctRegions = Object.keys(regionMap).length;
    var badgeDefs = [
      { title: '初識名駒', unlocked: sampleCars.length >= 1 },
      { title: '十車典藏', unlocked: state.favoriteIds.length >= 10 },
      { title: '跨洲視野', unlocked: distinctRegions >= 3 },
      { title: '北環常客', unlocked: ringCount >= 3 },
      { title: '夢幻策展人', unlocked: state.dgSavedLineups.length >= 1 },
      { title: '盲測神手', unlocked: quizState.bestStreak >= 5 }
    ];
    var unlockedNames = badgeDefs.filter(function (b) { return b.unlocked; }).map(function (b) { return b.title; });

    return {
      sampleCount: sampleCars.length,
      favoriteCount: state.favoriteIds.length,
      dgSavedCount: state.dgSavedLineups.length,
      quizBestStreak: quizState.bestStreak,
      quizAccuracy: totalAcc,
      noteCount: countCarNoteRecords(),
      savedBuildCount: state.savedBuilds.length,
      powertrainBreakdown: ptBreakdown,
      topCountries: topCountries,
      unlockedCount: unlockedNames.length,
      totalBadges: badgeDefs.length,
      unlockedBadgeNames: unlockedNames
    };
  }

  function triggerPassportCardExport() {
    if (!window.CarExport || typeof window.CarExport.exportPassportCard !== 'function') {
      showToast('圖卡匯出模組尚未載入');
      return;
    }
    var payload = buildPassportExportData();
    window.CarExport.exportPassportCard(payload)
      .then(function () {
        showToast('已匯出個人車迷統計護照圖卡 PNG');
      })
      .catch(function () {
        showToast('匯出護照圖卡失敗，請稍後再試');
      });
  }

  function setupPassportModal() {
    var triggers = [
      document.getElementById('nav-passport-open-btn'),
      document.getElementById('mobile-passport-open-btn'),
      document.getElementById('footer-passport-btn')
    ];
    triggers.forEach(function (btn) {
      if (btn) btn.addEventListener('click', function () { openPassportModal(btn, 'stats'); });
    });

    var modal = document.getElementById('passport-modal');
    var closeBtn = document.getElementById('passport-modal-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closePassportModal);
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closePassportModal();
      });
    }

    var tabBtns = Array.prototype.slice.call(document.querySelectorAll('[data-passport-tab]'));
    tabBtns.forEach(function (btn, idx) {
      btn.addEventListener('click', function () {
        activatePassportTab(btn.getAttribute('data-passport-tab'));
      });
      btn.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          var dir = e.key === 'ArrowRight' ? 1 : -1;
          var nextBtn = tabBtns[(idx + dir + tabBtns.length) % tabBtns.length];
          nextBtn.focus();
          activatePassportTab(nextBtn.getAttribute('data-passport-tab'));
        }
      });
    });

    var exportPngBtn = document.getElementById('passport-export-png-btn');
    var exportBtn = document.getElementById('passport-export-btn');
    var importInput = document.getElementById('passport-import-input');
    var resetBtn = document.getElementById('passport-reset-btn');
    var resetCancelBtn = document.getElementById('passport-reset-cancel-btn');

    if (exportPngBtn) exportPngBtn.addEventListener('click', triggerPassportCardExport);
    if (exportBtn) exportBtn.addEventListener('click', exportBackupJsonFile);
    if (importInput) importInput.addEventListener('change', handleBackupFileChange);
    if (resetBtn) resetBtn.addEventListener('click', handlePassportResetClick);
    if (resetCancelBtn) resetCancelBtn.addEventListener('click', disarmPassportReset);
  }

  function init() {
    syncThemeButtonsUI();
    var initThemeMeta = document.querySelector('meta[name="theme-color"]');
    if (initThemeMeta) {
      initThemeMeta.setAttribute('content', state.theme === 'light' ? '#f4f6f9' : '#0b0e14');
    }
    syncUnitControlsUI();
    hydrateCustomSimFromUrl();
    hydrateDuelFromUrl();
    hydrateFavoritesFromUrl();
    loadDreamGarageStore();
    hydrateDreamGarageFromUrl();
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
    renderNurburgringSection();
    renderInsightsSection();
    renderValueAnalysis();
    renderTimelineSection();
    renderDreamGarageSection();
    renderBrandDirectory();
    renderScatterSection();
    renderLeaderboard();
    bindEvents();
    bindNurburgringEvents();
    bindTimelineEvents();
    bindDreamGarageEvents();
    setupPwaFeatures();
    setupQuizModal();
    setupPassportModal();
    setupNavigationObserver();
    setupScrollUtilities();
    setupCarModalSwipe();
    hydrateCarModalFromUrl();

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
