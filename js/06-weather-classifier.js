/* Clasificación independiente de los datos meteorológicos de Open-Meteo. */
(function (root) {
  const RAIN_WMO_CODES = [
    [51, 67],
    [80, 82],
    [95, 99]
  ];
  const SNOW_WMO_CODES = [
    [71, 77],
    [85, 86]
  ];
  const RAIN_THRESHOLD_MM = 0.1;
  const CLOUD_THRESHOLD_PERCENT = 55;

  function inRanges(value, ranges) {
    return ranges.some(range => value >= range[0] && value <= range[1]);
  }

  function finite(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function classify(current) {
    const data = current || {};
    const code = finite(data.weather_code) ? data.weather_code : null;
    const rain = finite(data.rain) ? data.rain : 0;
    const precipitation = finite(data.precipitation) ? data.precipitation : 0;
    const cloud = finite(data.cloud_cover) ? data.cloud_cover : null;

    if (code !== null && inRanges(code, RAIN_WMO_CODES)) return 'LLUVIOSO';
    if (code === null || !inRanges(code, SNOW_WMO_CODES)) {
      if (rain >= RAIN_THRESHOLD_MM || precipitation >= RAIN_THRESHOLD_MM) return 'LLUVIOSO';
    }

    if (code === 3 || code === 45 || code === 48) return 'NUBLADO';
    if (cloud !== null && cloud >= CLOUD_THRESHOLD_PERCENT) return 'NUBLADO';
    if (code !== null && code >= 0 && code <= 2) return 'SOLEADO';
    if (code !== null && inRanges(code, SNOW_WMO_CODES)) return 'NUBLADO';

    return 'NUBLADO';
  }

  root.MuseoWeatherClassifier = Object.freeze({ classify });
})(typeof window !== 'undefined' ? window : globalThis);
