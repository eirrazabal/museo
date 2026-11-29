/* Lluvia espacial: una geometría Points, con movimiento de gotas en GPU. */
(function (root) {
  const T = AFRAME.THREE;
  const MAX_DROPS = 4800;
  const QUALITY_COUNTS = { low: 900, medium: 2500, high: MAX_DROPS };
  const AREA_HEIGHT = 24;
  const AREA_X = 19;
  const AREA_Z = 15;
  const random = R(87123);

  function makeRainGeometry() {
    const positions = new Float32Array(MAX_DROPS * 3);
    const sizes = new Float32Array(MAX_DROPS);
    const speeds = new Float32Array(MAX_DROPS);
    const phases = new Float32Array(MAX_DROPS);
    const visibility = new Float32Array(MAX_DROPS);
    const opacity = new Float32Array(MAX_DROPS);

    for (let i = 0; i < MAX_DROPS; i++) {
      const zone = i % 4;
      let x, z;
      if (zone === 0) {
        x = (random() * 2 - 1) * AREA_X;
        z = -6.5 - random() * (AREA_Z - 6.5);
      } else if (zone === 1) {
        x = (random() * 2 - 1) * AREA_X;
        z = 6.5 + random() * (AREA_Z - 6.5);
      } else if (zone === 2) {
        x = 11.5 + random() * (AREA_X - 11.5);
        z = (random() * 2 - 1) * 6.5;
      } else {
        x = -11.5 - random() * (AREA_X - 11.5);
        z = (random() * 2 - 1) * 6.5;
      }

      const offset = i * 3;
      positions[offset] = x;
      positions[offset + 1] = random() * AREA_HEIGHT;
      positions[offset + 2] = z;
      sizes[i] = 0.55 + random() * 0.9;
      speeds[i] = 0.72 + random() * 0.72;
      phases[i] = random();
      visibility[i] = random();
      opacity[i] = 0.28 + random() * 0.72;
    }

    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
    geometry.setAttribute('aSize', new T.BufferAttribute(sizes, 1));
    geometry.setAttribute('aSpeed', new T.BufferAttribute(speeds, 1));
    geometry.setAttribute('aPhase', new T.BufferAttribute(phases, 1));
    geometry.setAttribute('aVisibility', new T.BufferAttribute(visibility, 1));
    geometry.setAttribute('aOpacity', new T.BufferAttribute(opacity, 1));
    geometry.setDrawRange(0, QUALITY_COUNTS.medium);
    return geometry;
  }

  function createRainMaterial() {
    return new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uRainTime: { value: 0 },
        uIntensity: { value: 0 },
        uDensity: { value: 0.72 },
        uDropSize: { value: 1 },
        uWind: { value: new T.Vector2(0, 0) },
        uHeight: { value: AREA_HEIGHT },
        uColor: { value: new T.Color('#dce7f0') }
      },
      vertexShader: `
        attribute float aSize;
        attribute float aSpeed;
        attribute float aPhase;
        attribute float aVisibility;
        attribute float aOpacity;
        uniform float uRainTime;
        uniform float uIntensity;
        uniform float uDensity;
        uniform float uDropSize;
        uniform float uHeight;
        uniform vec2 uWind;
        varying float vAlpha;
        varying float vSlant;
        void main() {
          vec3 p = position;
          float travel = mod(uRainTime * aSpeed + aPhase * uHeight, uHeight);
          p.y = mod(position.y - travel + uHeight, uHeight) - 1.2;
          float heightRatio = (p.y + 1.2) / uHeight;
          float fallProgress = travel / uHeight;
          p.xz += uWind * fallProgress * 5.0;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          vec3 windView = mat3(viewMatrix) * vec3(uWind.x, 0.0, uWind.y);
          float depth = max(1.0, -mvPosition.z);
          float size = aSize * uDropSize * 170.0 / depth;
          gl_PointSize = clamp(size, 1.0, 14.0);
          gl_Position = projectionMatrix * mvPosition;
          float inDensity = step(aVisibility, uDensity);
          float depthFade = 1.0 - smoothstep(75.0, 125.0, depth);
          float resetFade = smoothstep(0.0, 0.025, heightRatio) * (1.0 - smoothstep(0.9, 1.0, heightRatio));
          vAlpha = inDensity * aOpacity * uIntensity * depthFade * resetFade;
          vSlant = clamp(windView.x * 0.45, -0.5, 0.5);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vAlpha;
        varying float vSlant;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          uv.x += vSlant * uv.y;
          float line = exp(-uv.x * uv.x * 64.0);
          float ends = smoothstep(-0.5, -0.32, uv.y) * (1.0 - smoothstep(0.20, 0.5, uv.y));
          float alpha = line * ends * vAlpha * 0.7;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `
    });
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  AFRAME.registerComponent('weather-rain', {
    init() {
      this.geometry = makeRainGeometry();
      this.material = createRainMaterial();
      this.points = new T.Points(this.geometry, this.material);
      this.points.frustumCulled = false;
      this.el.setObject3D('weather-rain', this.points);
      this.current = { intensity: 0, density: 0.72, speed: 1, size: 1, windX: 0, windZ: 0 };
      this.target = Object.assign({}, this.current);
      this.blend = 0;
      this.rainTime = 0;
    },
    updateTarget(settings) {
      const value = settings || {};
      if (value.intensity !== undefined) this.target.intensity = clamp(value.intensity, 0, 1);
      if (value.density !== undefined) this.target.density = clamp(value.density, 0, 1);
      if (value.speed !== undefined) this.target.speed = clamp(value.speed, 0.1, 4);
      if (value.size !== undefined) this.target.size = clamp(value.size, 0.25, 3);
      if (value.windX !== undefined) this.target.windX = clamp(value.windX, -1, 1);
      if (value.windZ !== undefined) this.target.windZ = clamp(value.windZ, -1, 1);
    },
    setQuality(level) {
      const count = QUALITY_COUNTS[level];
      if (!count) throw new Error('Calidad de lluvia no reconocida: ' + level);
      this.geometry.setDrawRange(0, count);
    },
    tick(time, delta) {
      this.blend = Math.min(1, (delta || 16) / 650);
      this.current.intensity += (this.target.intensity - this.current.intensity) * this.blend;
      this.current.density += (this.target.density - this.current.density) * this.blend;
      this.current.speed += (this.target.speed - this.current.speed) * this.blend;
      this.current.size += (this.target.size - this.current.size) * this.blend;
      this.current.windX += (this.target.windX - this.current.windX) * this.blend;
      this.current.windZ += (this.target.windZ - this.current.windZ) * this.blend;
      const u = this.material.uniforms;
      this.rainTime += Math.min(50, Math.max(0, delta || 16)) * 0.001 * this.current.speed;
      u.uRainTime.value = this.rainTime;
      u.uIntensity.value = this.current.intensity;
      u.uDensity.value = this.current.density;
      u.uDropSize.value = this.current.size;
      u.uWind.value.set(this.current.windX, this.current.windZ);
    },
    remove() {
      this.el.removeObject3D('weather-rain');
      this.geometry.dispose();
      this.material.dispose();
    }
  });

  AFRAME.registerComponent('weather-window-rain', {
    init() {
      const width = MUSEO.ventana.semiancho * 2;
      const height = MUSEO.ventana.y1 - MUSEO.ventana.y0;
      const count = 64;
      const positions = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const speeds = new Float32Array(count);
      const phases = new Float32Array(count);
      const opacities = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const offset = i * 3;
        positions[offset] = (random() * 2 - 1) * (width * 0.5 - 0.08);
        positions[offset + 1] = random() * height;
        positions[offset + 2] = 0.015;
        sizes[i] = 0.75 + random() * 0.9;
        speeds[i] = 0.12 + random() * 0.28;
        phases[i] = random();
        opacities[i] = 0.35 + random() * 0.65;
      }

      this.geometry = new T.BufferGeometry();
      this.geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
      this.geometry.setAttribute('aSize', new T.BufferAttribute(sizes, 1));
      this.geometry.setAttribute('aSpeed', new T.BufferAttribute(speeds, 1));
      this.geometry.setAttribute('aPhase', new T.BufferAttribute(phases, 1));
      this.geometry.setAttribute('aOpacity', new T.BufferAttribute(opacities, 1));
      this.material = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0 },
          uHeight: { value: height },
          uColor: { value: new T.Color('#e8f7ff') }
        },
        vertexShader: `
          attribute float aSize;
          attribute float aSpeed;
          attribute float aPhase;
          attribute float aOpacity;
          uniform float uTime;
          uniform float uIntensity;
          uniform float uHeight;
          varying float vAlpha;
          void main() {
            vec3 p = position;
            float travel = mod(uTime * aSpeed + aPhase * uHeight, uHeight);
            p.y = mod(position.y - travel + uHeight, uHeight) - uHeight * 0.5;
            float heightRatio = (p.y + uHeight * 0.5) / uHeight;
            float edgeFade = smoothstep(0.0, 0.035, heightRatio) * (1.0 - smoothstep(0.9, 1.0, heightRatio));
            vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
            float depth = max(1.0, -mvPosition.z);
            gl_PointSize = clamp(aSize * 80.0 / depth, 2.0, 14.0);
            gl_Position = projectionMatrix * mvPosition;
            vAlpha = aOpacity * uIntensity * edgeFade;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          varying float vAlpha;
          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float radius = length(vec2(uv.x * 2.0, uv.y * 1.1));
            float bead = 1.0 - smoothstep(0.18, 0.48, radius);
            float streak = exp(-uv.x * uv.x * 220.0) * (1.0 - smoothstep(-0.35, 0.2, uv.y));
            float highlight = exp(-pow((uv.x + 0.12) * 18.0, 2.0) - pow((uv.y + 0.12) * 9.0, 2.0));
            float alpha = (bead * 0.35 + streak * 0.28 + highlight * 0.2) * vAlpha;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(uColor, alpha);
          }
        `
      });
      this.points = new T.Points(this.geometry, this.material);
      this.points.frustumCulled = false;
      this.el.setObject3D('weather-window-rain', this.points);
      this.managerEntity = null;
    },
    tick(time) {
      this.material.uniforms.uTime.value = time * 0.001;
      if (!this.managerEntity) this.managerEntity = document.querySelector('[weather-manager]');
      const manager = this.managerEntity && this.managerEntity.components['weather-manager'];
      this.material.uniforms.uIntensity.value = manager ? manager.weights.LLUVIOSO : 0;
    },
    remove() {
      this.el.removeObject3D('weather-window-rain');
      this.geometry.dispose();
      this.material.dispose();
    }
  });

  const rainEntity = E('a-entity', { 'weather-rain': '' });
  const windowPane = document.getElementById('ventanal');
  if (!windowPane) throw new Error('No se encontró el ventanal para mostrar las gotas de lluvia.');
  windowPane.setAttribute('weather-window-rain', '');
  root.MuseoWeatherRain = Object.freeze({
    setTarget(settings) {
      const component = rainEntity.components['weather-rain'];
      if (!component) throw new Error('El componente de lluvia todavía no está inicializado.');
      const value = settings || {};
      ['intensity', 'density', 'speed', 'size', 'windX', 'windZ'].forEach(key => {
        if (value[key] !== undefined && !Number.isFinite(value[key])) {
          throw new TypeError('El parámetro ' + key + ' debe ser numérico.');
        }
      });
      component.updateTarget(value);
    },
    setQuality(level) {
      const component = rainEntity.components['weather-rain'];
      if (!component) throw new Error('El componente de lluvia todavía no está inicializado.');
      component.setQuality(level);
    },
    qualityCounts: Object.freeze(Object.assign({}, QUALITY_COUNTS))
  });
})(window);
