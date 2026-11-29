/* Movimiento y perfiles de nubes sobre el domo procedural existente. */
(function (root) {
  const T = AFRAME.THREE;
  const shadow = new T.Color();
  const mixedShadow = new T.Color(0, 0, 0);
  const stateNames = ['SOLEADO', 'SEMINUBLADO', 'NUBLADO', 'LLUVIOSO'];
  const qualityOctaves = { low: 2, medium: 3, high: 4 };
  const profiles = {
    SOLEADO: { coverage: 0.24, opacity: 0.32, density: 0.7, shadow: '#dce5ec' },
    SEMINUBLADO: { coverage: 0.72, opacity: 0.82, density: 0.88, shadow: '#87939f' },
    NUBLADO: { coverage: 1, opacity: 0.88, density: 1, shadow: '#87939f' },
    LLUVIOSO: { coverage: 1, opacity: 1, density: 1, shadow: '#465360' }
  };
  let windX = 0;
  let windZ = 0;
  let targetWindX = 0;
  let targetWindZ = 0;

  function applyBlend(weights) {
    let total = 0;
    for (let i = 0; i < stateNames.length; i++) total += weights[stateNames[i]] || 0;
    if (!Number.isFinite(total) || total <= 0) throw new TypeError('Se requiere una mezcla climática válida.');
    mixedShadow.setRGB(0, 0, 0);
    let coverage = 0, opacity = 0, density = 0;
    for (let i = 0; i < stateNames.length; i++) {
      const name = stateNames[i];
      const weight = (weights[name] || 0) / total;
      const profile = profiles[name];
      coverage += profile.coverage * weight;
      opacity += profile.opacity * weight;
      density += profile.density * weight;
      mixedShadow.add(shadow.set(profile.shadow).multiplyScalar(weight));
    }
    CIELO_SH.uWeatherCoverage.value = coverage;
    CIELO_SH.uWeatherCloudOpacity.value = opacity;
    CIELO_SH.uWeatherCloudDensity.value = density;
    CIELO_SH.uWeatherCloudShadow.value.copy(mixedShadow);
  }

  function applyProfile(state) {
    if (!profiles[state]) throw new Error('Estado climático no reconocido: ' + state);
    const weights = { SOLEADO: 0, SEMINUBLADO: 0, NUBLADO: 0, LLUVIOSO: 0 };
    weights[state] = 1;
    applyBlend(weights);
  }

  function setWind(directionDegrees, speed) {
    if (!Number.isFinite(directionDegrees) || !Number.isFinite(speed)) {
      throw new TypeError('La dirección y velocidad del viento deben ser numéricas.');
    }
    const radians = (directionDegrees * Math.PI) / 180;
    const strength = Math.min(1, Math.max(0, speed / 40));
    targetWindX = -Math.sin(radians) * strength * 0.12;
    targetWindZ = -Math.cos(radians) * strength * 0.12;
  }

  function setQuality(level) {
    const octaves = qualityOctaves[level];
    if (!octaves) throw new Error('Calidad de nubes no reconocida: ' + level);
    CIELO_SH.uWeatherCloudOctaves.value = octaves;
  }

  AFRAME.registerComponent('weather-cloud-motion', {
    tick(time, delta) {
      const blend = Math.min(1, (delta || 16) / 1400);
      windX += (targetWindX - windX) * blend;
      windZ += (targetWindZ - windZ) * blend;
      CIELO_SH.uWeatherWind.value.set(windX, windZ);
      CIELO_SH.uWeatherCloudTime.value = time * 0.000012;
    }
  });

  root.MuseoWeatherClouds = Object.freeze({
    applyProfile,
    applyBlend,
    setWind,
    setQuality,
    profiles: Object.freeze(profiles)
  });
  E('a-entity', { 'weather-cloud-motion': '' });
})(window);
