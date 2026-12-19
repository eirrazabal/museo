/* Orquesta datos, modo manual, perfiles y transiciones del clima. */
(function (root) {
  const STATES = ['SOLEADO', 'SEMINUBLADO', 'NUBLADO', 'LLUVIOSO'];
  const TRANSITION_MS = 9000;
  const RAIN_STRENGTH = 0.9;

  function oneHot(state) {
    const weights = { SOLEADO: 0, SEMINUBLADO: 0, NUBLADO: 0, LLUVIOSO: 0 };
    weights[state] = 1;
    return weights;
  }

  function smoothstep(value) {
    return value * value * (3 - 2 * value);
  }

  function detectQuality() {
    const cores = navigator.hardwareConcurrency || 0;
    const memory = navigator.deviceMemory || 0;
    const smallViewport = Math.min(window.innerWidth, window.innerHeight) < 640;
    if (smallViewport || (cores > 0 && cores <= 4) || (memory > 0 && memory <= 4)) return 'low';
    if (cores >= 8 && memory >= 8 && window.innerWidth >= 1440) return 'high';
    return 'medium';
  }

  function detectCloudQuality(quality) {
    const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    const pixels = window.innerWidth * window.innerHeight * pixelRatio * pixelRatio;
    if (pixels > 7000000) return 'low';
    if (quality === 'high' && pixels > 4000000) return 'medium';
    return quality;
  }

  AFRAME.registerComponent('weather-manager', {
    init() {
      this.mode = 'AUTO';
      this.snapshot = root.museoWeatherService.getSnapshot();
      this.targetState = STATES.includes(this.snapshot.condition) ? this.snapshot.condition : 'NUBLADO';
      this.weights = oneHot(this.targetState);
      this.transitionFrom = Object.assign({}, this.weights);
      this.transitionTo = Object.assign({}, this.weights);
      this.transitionElapsed = TRANSITION_MS;
      this.rainTarget = { intensity: 0, density: 0.18, speed: 0.9, size: 0.85, windX: 0, windZ: 0 };

      this.modeButtons = document.getElementById('clima-ui');

      this.onModeClick = event => {
        const button = event.target.closest('button[data-clima]');
        if (button) this.setMode(button.dataset.clima);
      };
      this.onWeatherUpdate = event => this.setSnapshot(event.detail);
      this.modeButtons.addEventListener('click', this.onModeClick);
      root.addEventListener('museo-weather-update', this.onWeatherUpdate);

      this.quality = detectQuality();
      root.MuseoWeatherClouds.setQuality(detectCloudQuality(this.quality));
      root.MuseoWeatherRain.setQuality(this.quality);
      root.MuseoWeatherClouds.applyBlend(this.weights);
      root.MuseoWeatherAtmosphere.setProfile(this.targetState);
      this.setWindFromSnapshot();
      this.updateButtons();
      this.applyEffects();
    },
    setSnapshot(snapshot) {
      if (!snapshot || !snapshot.current) throw new TypeError('La actualización meteorológica no es válida.');
      this.snapshot = snapshot;
      if (this.mode === 'AUTO') this.setTargetState(snapshot.condition);
      this.setWindFromSnapshot();
    },
    updateButtons() {
      this.modeButtons.querySelectorAll('button[data-clima]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.clima === this.mode));
      });
    },
    setMode(mode) {
      if (mode !== 'AUTO' && !STATES.includes(mode)) throw new Error('Modo climático no reconocido: ' + mode);
      this.mode = mode;
      this.setTargetState(mode === 'AUTO' ? this.snapshot.condition : mode);
      this.updateButtons();
    },
    setTargetState(state) {
      if (!STATES.includes(state)) state = 'NUBLADO';
      if (state === this.targetState) return;
      this.targetState = state;
      this.transitionFrom = Object.assign({}, this.weights);
      this.transitionTo = oneHot(state);
      this.transitionElapsed = 0;
      root.MuseoWeatherAtmosphere.setProfile(state);
    },
    setWindFromSnapshot() {
      const current = this.snapshot.current;
      const direction = Number.isFinite(current.wind_direction_10m) ? current.wind_direction_10m : 0;
      const speed = Number.isFinite(current.wind_speed_10m) ? current.wind_speed_10m : 0;
      const angle = direction * Math.PI / 180;
      const strength = Math.min(1, Math.max(0, speed / 40));
      this.wind = { x: -Math.sin(angle) * strength, z: -Math.cos(angle) * strength };
      root.MuseoWeatherClouds.setWind(direction, speed);
    },
    applyEffects() {
      const rainy = this.weights.LLUVIOSO;
      root.MuseoWeatherClouds.applyBlend(this.weights);
      this.rainTarget.intensity = rainy * RAIN_STRENGTH;
      this.rainTarget.density = 0.18 + rainy * 0.82;
      this.rainTarget.speed = 0.9 + rainy * 0.7;
      this.rainTarget.size = 0.85 - rainy * 0.25;
      this.rainTarget.windX = this.wind.x;
      this.rainTarget.windZ = this.wind.z;
      root.MuseoWeatherRain.setTarget(this.rainTarget);
    },
    tick(time, delta) {
      if (this.transitionElapsed < TRANSITION_MS) {
        this.transitionElapsed = Math.min(TRANSITION_MS, this.transitionElapsed + (delta || 16));
        const progress = smoothstep(this.transitionElapsed / TRANSITION_MS);
        STATES.forEach(state => {
          this.weights[state] = this.transitionFrom[state] +
            (this.transitionTo[state] - this.transitionFrom[state]) * progress;
        });
      }
      this.applyEffects();
    },
    remove() {
      this.modeButtons.removeEventListener('click', this.onModeClick);
      root.removeEventListener('museo-weather-update', this.onWeatherUpdate);
    }
  });

  E('a-entity', { 'weather-manager': '' });
})(window);
