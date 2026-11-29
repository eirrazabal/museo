/* Perfil ambiental compuesto con el ciclo solar existente. */
(function (root) {
  const profiles = {
    SOLEADO: {
      directLight: 1,
      hemisphereLight: 1,
      visibility: 1,
      fogNear: 1,
      skyBrightness: 1,
      skyTint: '#ffffff',
      fogTint: '#ffffff',
      waterTint: '#ffffff'
    },
    SEMINUBLADO: {
      directLight: 0.78,
      hemisphereLight: 0.94,
      visibility: 0.86,
      fogNear: 0.92,
      skyBrightness: 0.94,
      skyTint: '#e5ebf0',
      fogTint: '#e1e8ed',
      waterTint: '#e4e9ed'
    },
    NUBLADO: {
      directLight: 0.78,
      hemisphereLight: 0.94,
      visibility: 0.86,
      fogNear: 0.92,
      skyBrightness: 0.94,
      skyTint: '#e5ebf0',
      fogTint: '#e1e8ed',
      waterTint: '#e4e9ed'
    },
    LLUVIOSO: {
      directLight: 0.66,
      hemisphereLight: 0.84,
      visibility: 0.72,
      fogNear: 0.78,
      skyBrightness: 0.88,
      skyTint: '#c5cfd8',
      fogTint: '#c6d0d8',
      waterTint: '#cbd3d9'
    }
  };

  function setProfile(state) {
    const profile = profiles[state];
    if (!profile) throw new Error('Estado climático no reconocido: ' + state);
    const entity = document.querySelector('[ciclo-dia]');
    const cycle = entity && entity.components['ciclo-dia'];
    if (!cycle) throw new Error('El ciclo día/noche no está disponible para aplicar el clima.');
    cycle.setWeatherTarget(profile);
  }

  root.MuseoWeatherAtmosphere = Object.freeze({
    setProfile,
    profiles: Object.freeze(profiles)
  });
})(window);
