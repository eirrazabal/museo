/* Servicio meteorológico Open-Meteo. Publica el estado en window y con un evento. */
(function (root) {
  const API_URL = 'https://api.open-meteo.com/v1/forecast';
  const CACHE_KEY = 'museo.open-meteo.goya.v1';
  const REFRESH_INTERVAL_MS = 15 * 60 * 1000;
  const REQUEST_TIMEOUT_MS = 12000;
  const CURRENT_FIELDS = [
    'weather_code',
    'temperature_2m',
    'relative_humidity_2m',
    'precipitation',
    'rain',
    'cloud_cover',
    'wind_speed_10m',
    'wind_direction_10m',
    'is_day'
  ];

  function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function normalizeCurrent(value) {
    if (!value || typeof value !== 'object') throw new Error('La respuesta no contiene datos meteorológicos actuales.');
    if (!Number.isInteger(value.weather_code)) throw new Error('La respuesta no contiene un weather_code válido.');
    if (value.is_day !== 0 && value.is_day !== 1) throw new Error('La respuesta no contiene un valor is_day válido.');

    const current = { weather_code: value.weather_code, is_day: value.is_day };
    CURRENT_FIELDS.forEach(field => {
      if (field === 'weather_code' || field === 'is_day') return;
      const fieldValue = value[field];
      if (fieldValue !== null && !isFiniteNumber(fieldValue)) {
        throw new Error('La respuesta contiene un valor inválido para ' + field + '.');
      }
      current[field] = fieldValue;
    });
    return current;
  }

  function fallbackCurrent() {
    return {
      weather_code: null,
      temperature_2m: null,
      relative_humidity_2m: null,
      precipitation: 0,
      rain: 0,
      cloud_cover: null,
      wind_speed_10m: null,
      wind_direction_10m: null,
      is_day: new Date().getHours() >= 6 && new Date().getHours() < 20 ? 1 : 0
    };
  }

  function readCache() {
    try {
      const raw = root.localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const cached = JSON.parse(raw);
      if (!cached || typeof cached.fetchedAt !== 'string') throw new Error('El formato de la caché meteorológica no es válido.');
      return { current: normalizeCurrent(cached.current), fetchedAt: cached.fetchedAt };
    } catch (error) {
      console.warn('[weather] No se pudo leer la caché meteorológica:', error);
      return null;
    }
  }

  function writeCache(current, fetchedAt) {
    try {
      root.localStorage.setItem(CACHE_KEY, JSON.stringify({ current, fetchedAt }));
    } catch (error) {
      console.warn('[weather] No se pudo guardar la caché meteorológica:', error);
    }
  }

  function createWeatherService(options) {
    const settings = options || {};
    const intervalMs = settings.intervalMs || REFRESH_INTERVAL_MS;
    let timer = null;
    let inFlight = null;
    let cached = readCache();
    const initialCurrent = cached ? cached.current : fallbackCurrent();
    let snapshot = {
      current: initialCurrent,
      condition: root.MuseoWeatherClassifier.classify(initialCurrent),
      source: cached ? 'cache' : 'fallback',
      fetchedAt: cached ? cached.fetchedAt : null,
      receivedAt: null,
      error: null
    };
    root.museoWeatherSnapshot = snapshot;

    function publish(next) {
      snapshot = next;
      root.museoWeatherSnapshot = snapshot;
      root.dispatchEvent(new CustomEvent('museo-weather-update', { detail: snapshot }));
      if (typeof settings.onUpdate === 'function') settings.onUpdate(snapshot);
    }

    async function fetchCurrent() {
      const query = new URLSearchParams({
        latitude: '-29.14',
        longitude: '-59.26',
        current: CURRENT_FIELDS.join(','),
        timezone: 'America/Argentina/Cordoba'
      });
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const response = await fetch(API_URL + '?' + query.toString(), {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal
        });
        if (!response.ok) throw new Error('Open-Meteo respondió HTTP ' + response.status + '.');
        const payload = await response.json();
        return normalizeCurrent(payload.current);
      } finally {
        clearTimeout(timeout);
      }
    }

    function refresh() {
      if (inFlight) return inFlight;
      inFlight = (async function () {
        try {
          const current = await fetchCurrent();
          const fetchedAt = new Date().toISOString();
          cached = { current, fetchedAt };
          writeCache(current, fetchedAt);
          publish({
            current,
            condition: root.MuseoWeatherClassifier.classify(current),
            source: 'network',
            fetchedAt,
            receivedAt: fetchedAt,
            error: null
          });
        } catch (error) {
          const message = error && error.name === 'AbortError'
            ? 'La consulta a Open-Meteo superó el tiempo de espera.'
            : (error && error.message ? error.message : 'No se pudo consultar Open-Meteo.');
          console.warn('[weather] Falló la actualización del clima:', message);
          const current = cached ? cached.current : fallbackCurrent();
          publish({
            current,
            condition: root.MuseoWeatherClassifier.classify(current),
            source: cached ? 'cache' : 'fallback',
            fetchedAt: cached ? cached.fetchedAt : null,
            receivedAt: new Date().toISOString(),
            error: message
          });
          if (typeof settings.onError === 'function') settings.onError(message, snapshot);
        } finally {
          inFlight = null;
        }
        return snapshot;
      })();
      return inFlight;
    }

    function start() {
      if (timer !== null) return;
      if (cached) publish(snapshot);
      refresh();
      timer = setInterval(refresh, intervalMs);
    }

    function stop() {
      if (timer !== null) clearInterval(timer);
      timer = null;
    }

    return Object.freeze({
      start,
      stop,
      refresh,
      getSnapshot: () => snapshot
    });
  }

  root.MuseoWeatherService = Object.freeze({ create: createWeatherService });
  root.museoWeatherService = createWeatherService();
  root.museoWeatherService.start();
})(typeof window !== 'undefined' ? window : globalThis);
