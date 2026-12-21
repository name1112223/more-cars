/* 純 JavaScript 全站單位換算與格式化引擎 */
(function (globalScope) {
  'use strict';

  var STORAGE_KEY = 'global_car_units_v1';

  var DEFAULT_UNITS = {
    power: 'ps',   // 'ps' | 'hp' | 'kw'
    speed: 'kmh',  // 'kmh' | 'mph'
    weight: 'kg'   // 'kg' | 'lb'
  };

  var POWER_META = {
    ps: { label: 'PS', factor: 1 },
    hp: { label: 'hp', factor: 0.9863201 },
    kw: { label: 'kW', factor: 0.7354988 }
  };

  var SPEED_META = {
    kmh: { label: 'km/h', factor: 1 },
    mph: { label: 'mph', factor: 0.6213712 }
  };

  var WEIGHT_META = {
    kg: { label: 'kg', factor: 1, torqueLabel: 'Nm', torqueFactor: 1, pwrUnitSuffix: '/t' },
    lb: { label: 'lb', factor: 2.2046226, torqueLabel: 'lb-ft', torqueFactor: 0.7375621, pwrUnitSuffix: '/klb' }
  };

  var currentUnits = loadUnits();

  function loadUnits() {
    try {
      var raw = globalScope.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            power: POWER_META[parsed.power] ? parsed.power : DEFAULT_UNITS.power,
            speed: SPEED_META[parsed.speed] ? parsed.speed : DEFAULT_UNITS.speed,
            weight: WEIGHT_META[parsed.weight] ? parsed.weight : DEFAULT_UNITS.weight
          };
        }
      }
    } catch (_err) {
      // 忽略無痕模式或儲存限制
    }
    return {
      power: DEFAULT_UNITS.power,
      speed: DEFAULT_UNITS.speed,
      weight: DEFAULT_UNITS.weight
    };
  }

  function saveUnits() {
    try {
      globalScope.localStorage.setItem(STORAGE_KEY, JSON.stringify(currentUnits));
    } catch (_err) {
      // 忽略儲存例外
    }
  }

  function getUnits() {
    return {
      power: currentUnits.power,
      speed: currentUnits.speed,
      weight: currentUnits.weight
    };
  }

  function setUnit(kind, value) {
    if (kind === 'power' && POWER_META[value]) {
      currentUnits.power = value;
    } else if (kind === 'speed' && SPEED_META[value]) {
      currentUnits.speed = value;
    } else if (kind === 'weight' && WEIGHT_META[value]) {
      currentUnits.weight = value;
    }
    saveUnits();
    return getUnits();
  }

  function applyPreset(presetName) {
    if (presetName === 'imperial') {
      currentUnits = { power: 'hp', speed: 'mph', weight: 'lb' };
    } else {
      currentUnits = { power: 'ps', speed: 'kmh', weight: 'kg' };
    }
    saveUnits();
    return getUnits();
  }

  function getPowerUnitLabel() {
    return POWER_META[currentUnits.power].label;
  }

  function getSpeedUnitLabel() {
    return SPEED_META[currentUnits.speed].label;
  }

  function getWeightUnitLabel() {
    return WEIGHT_META[currentUnits.weight].label;
  }

  function getTorqueUnitLabel() {
    return WEIGHT_META[currentUnits.weight].torqueLabel;
  }

  function getPowerToWeightUnitLabel() {
    return getPowerUnitLabel() + WEIGHT_META[currentUnits.weight].pwrUnitSuffix;
  }

  function getZeroToHundredLabel() {
    return currentUnits.speed === 'mph' ? '0–62 mph' : '0–100 km/h';
  }

  function getZeroToTwoHundredLabel() {
    return currentUnits.speed === 'mph' ? '0–124 mph' : '0–200 km/h';
  }

  function getSummaryBadgeText() {
    return getPowerUnitLabel() + ' · ' + getSpeedUnitLabel() + ' · ' + getWeightUnitLabel();
  }

  function convertPower(ps) {
    return Math.round(Number(ps || 0) * POWER_META[currentUnits.power].factor);
  }

  function convertPowerFromInput(val) {
    return Math.round(Number(val || 0) / POWER_META[currentUnits.power].factor);
  }

  function convertSpeed(kmh) {
    return Math.round(Number(kmh || 0) * SPEED_META[currentUnits.speed].factor);
  }

  function convertWeight(kg) {
    return Math.round(Number(kg || 0) * WEIGHT_META[currentUnits.weight].factor);
  }

  function convertWeightFromInput(val) {
    return Math.round(Number(val || 0) / WEIGHT_META[currentUnits.weight].factor);
  }

  function convertTorque(nm) {
    return Math.round(Number(nm || 0) * WEIGHT_META[currentUnits.weight].torqueFactor);
  }

  function convertPowerToWeight(psPerTon) {
    // 基準為 PS / 1,000 kg
    var powerVal = Number(psPerTon || 0) * POWER_META[currentUnits.power].factor;
    if (currentUnits.weight === 'lb') {
      // 1,000 kg = 2,204.6226 lb => 每 1,000 lb 數值需除以 2.2046226
      return Math.round(powerVal / 2.2046226);
    }
    return Math.round(powerVal);
  }

  function formatPower(ps) {
    return convertPower(ps).toLocaleString('zh-TW') + ' ' + getPowerUnitLabel();
  }

  function formatPowerDelta(deltaPs) {
    var val = convertPower(deltaPs);
    return (val > 0 ? '+' : '') + val.toLocaleString('zh-TW') + ' ' + getPowerUnitLabel();
  }

  function formatSpeed(kmh) {
    return convertSpeed(kmh).toLocaleString('zh-TW') + ' ' + getSpeedUnitLabel();
  }

  function formatWeight(kg) {
    return convertWeight(kg).toLocaleString('zh-TW') + ' ' + getWeightUnitLabel();
  }

  function formatTorque(nm) {
    return convertTorque(nm).toLocaleString('zh-TW') + ' ' + getTorqueUnitLabel();
  }

  function formatPowerToWeight(psPerTon) {
    return convertPowerToWeight(psPerTon).toLocaleString('zh-TW') + ' ' + getPowerToWeightUnitLabel();
  }

  function formatAccel(seconds) {
    return Number(seconds || 0).toFixed(2).replace(/0$/, '') + ' 秒';
  }

  globalScope.CarUnits = {
    getUnits: getUnits,
    setUnit: setUnit,
    applyPreset: applyPreset,
    getPowerUnitLabel: getPowerUnitLabel,
    getSpeedUnitLabel: getSpeedUnitLabel,
    getWeightUnitLabel: getWeightUnitLabel,
    getTorqueUnitLabel: getTorqueUnitLabel,
    getPowerToWeightUnitLabel: getPowerToWeightUnitLabel,
    getZeroToHundredLabel: getZeroToHundredLabel,
    getZeroToTwoHundredLabel: getZeroToTwoHundredLabel,
    getSummaryBadgeText: getSummaryBadgeText,
    convertPower: convertPower,
    convertPowerFromInput: convertPowerFromInput,
    convertSpeed: convertSpeed,
    convertWeight: convertWeight,
    convertWeightFromInput: convertWeightFromInput,
    convertTorque: convertTorque,
    convertPowerToWeight: convertPowerToWeight,
    formatPower: formatPower,
    formatPowerDelta: formatPowerDelta,
    formatSpeed: formatSpeed,
    formatWeight: formatWeight,
    formatTorque: formatTorque,
    formatPowerToWeight: formatPowerToWeight,
    formatAccel: formatAccel
  };
})(window);
