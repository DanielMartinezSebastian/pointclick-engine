// Shader del clima de pantalla (ADR-0023): un quad a pantalla completa, sin texturas ni buffers.
// Bruma (ruido fractal que deriva), lluvia (trazos por celdas inclinados por el viento), nieve y
// ceniza (motas por celdas que se mecen), haces de luz y relampago. Las capas se componen en
// alfa premultiplicado: la bruma y la precipitacion tapan, los haces y el relampago suman luz.

export const WEATHER_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export const WEATHER_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform float uAspect;
uniform float uWind;
uniform int uOctaves;
uniform int uLayers;
uniform vec4 uMist;        // rgb, densidad
uniform vec3 uMistParams;  // escala, altura, 0
uniform vec3 uPrecip;      // lluvia, nieve, ceniza
uniform float uPrecipSpeed;
uniform vec3 uPrecipColor;
uniform vec4 uShafts;      // rgb, fuerza
uniform float uShaftAngle; // radianes
uniform vec4 uLightning;   // rgb, brillo (ya con fuerza)
uniform vec4 uGloom;       // rgb, opacidad

float hash11(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p) {
  float sum = 0.0, amp = 0.5, norm = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= uOctaves) break;
    sum += amp * vnoise(p);
    norm += amp;
    p = p * 2.03 + vec2(17.1, 9.3);
    amp *= 0.5;
  }
  return sum / norm;
}

// Banco de bruma: dos capas a distinta escala y velocidad (paralaje), empujadas por el viento.
float mistField(vec2 uv) {
  float scale = uMistParams.x;
  float drift = 0.012 + uWind * 0.07;
  vec2 p = vec2(uv.x * uAspect, uv.y);
  float nearN = fbm(p * 1.6 / scale + vec2(-uTime * drift * 1.6, uTime * 0.004));
  float farN = fbm(p * 0.9 / scale + vec2(31.7 - uTime * drift, 5.2 - uTime * 0.003));
  float n = mix(farN, nearN, 0.55);
  float body = smoothstep(0.32, 0.78, n);
  float h = uMistParams.y;
  float mask = h >= 0.999 ? 1.0 : 1.0 - smoothstep(h * 0.3, h, uv.y);
  return body * mask;
}

// Lluvia: columnas de celdas sheared por el viento; cada celda puede llevar un trazo que cae.
float rainLayer(vec2 uv, float layer, float amount) {
  float depth = layer / max(1.0, float(uLayers) - 1.0);       // 0 cerca, 1 lejos
  float cols = mix(46.0, 110.0, depth);
  float rows = mix(5.0, 10.0, depth);
  float slant = 0.08 + uWind * 0.45;
  vec2 p = vec2(uv.x * uAspect + uv.y * slant, uv.y);
  p.x += layer * 13.7;
  float cx = floor(p.x * cols);
  float fx = fract(p.x * cols);
  float speed = mix(2.6, 1.7, depth) * uPrecipSpeed;
  float yy = p.y * rows + uTime * speed * (0.85 + 0.3 * hash11(cx + layer * 7.0)) + hash11(cx * 1.7) * 20.0;
  float cy = floor(yy);
  float fy = fract(yy);
  float present = step(hash21(vec2(cx, cy + layer * 31.0)), amount * mix(0.34, 0.2, depth));
  float offset = (hash21(vec2(cx + 5.0, cy)) - 0.5) * 0.4;
  float w = mix(0.1, 0.07, depth);
  float across = 1.0 - smoothstep(w * 0.5, w, abs(fx - 0.5 - offset));
  float along = smoothstep(0.0, 0.08, fy) * (1.0 - smoothstep(0.55, 0.9, fy));
  return present * across * along * mix(0.5, 0.28, depth);
}

// Nieve y ceniza: motas en una cuadricula que caen, derivan con el viento y se mecen.
float flakeLayer(vec2 uv, float layer, float amount, float cells, float fall, float sway, float radius) {
  float depth = layer / max(1.0, float(uLayers) - 1.0);
  float n = cells * mix(1.0, 1.9, depth);
  vec2 p = vec2(uv.x * uAspect, uv.y) * n;
  p.y += uTime * fall * mix(1.0, 0.65, depth) * uPrecipSpeed * n * 0.05;
  p.x -= uTime * uWind * 0.9 * mix(1.0, 0.6, depth) * n * 0.04;
  p += vec2(layer * 19.3, layer * 7.9);
  vec2 id = floor(p);
  vec2 f = fract(p);
  float r = hash21(id);
  // Celdas pequeñas (copos de unos 9 px a 1080p en la capa cercana): pocas ocupadas para la misma densidad.
  float present = step(hash21(id + 11.0), amount * 0.32);
  float phase = r * 6.2831 + uTime * (0.6 + r);
  vec2 centre = vec2(0.5) + (vec2(hash21(id + 3.0), hash21(id + 7.0)) - 0.5) * 0.45
              + vec2(sin(phase) * sway, cos(phase * 0.7) * sway * 0.4);
  float rad = radius * (0.55 + 0.9 * hash21(id + 5.0)) * mix(1.0, 0.7, depth);
  float d = length(f - centre);
  return present * (1.0 - smoothstep(rad * 0.45, rad, d)) * mix(0.95, 0.55, depth);
}

// Haces: bandas inclinadas que nacen arriba, con un parpadeo lento.
float shaftField(vec2 uv) {
  float a = uShaftAngle;
  float u = (uv.x * uAspect) * cos(a) + uv.y * sin(a);
  float bands = vnoise(vec2(u * 5.0, uTime * 0.05)) * 0.65 + vnoise(vec2(u * 11.0 + 4.0, uTime * 0.08)) * 0.35;
  float body = smoothstep(0.42, 0.85, bands);
  float fade = smoothstep(0.05, 1.0, uv.y);
  return body * fade * (0.8 + 0.2 * sin(uTime * 0.3 + u * 3.0));
}

void main() {
  vec2 uv = vUv;
  vec3 rgb = vec3(0.0);
  float alpha = 0.0;

  // Velo plomizo del cielo (debajo de todo).
  float gloomA = uGloom.a;
  rgb = uGloom.rgb * gloomA;
  alpha = gloomA;

  // Bruma.
  if (uMist.a > 0.002) {
    float a = clamp(mistField(uv) * uMist.a, 0.0, 1.0);
    rgb = rgb * (1.0 - a) + uMist.rgb * a;
    alpha = alpha + a * (1.0 - alpha);
  }

  // Precipitacion: por capas, de la lejana a la cercana.
  float precipA = 0.0;
  for (int i = 0; i < 3; i++) {
    if (i >= uLayers) break;
    float layer = float(uLayers - 1 - i);
    if (uPrecip.x > 0.002) precipA += rainLayer(uv, layer, uPrecip.x);
    if (uPrecip.y > 0.002) precipA += flakeLayer(uv, layer, uPrecip.y, 26.0, 1.0, 0.28, 0.13);
    if (uPrecip.z > 0.002) precipA += flakeLayer(uv, layer, uPrecip.z, 20.0, 0.55, 0.4, 0.11);
  }
  precipA = clamp(precipA, 0.0, 0.85);
  rgb = rgb * (1.0 - precipA) + uPrecipColor * precipA;
  alpha = alpha + precipA * (1.0 - alpha);

  // Luz que suma: haces y relampago (alfa intacto: aclaran sin tapar).
  if (uShafts.a > 0.002) rgb += uShafts.rgb * shaftField(uv) * uShafts.a * 0.55;
  rgb += uLightning.rgb * uLightning.a * 0.75;
  alpha = clamp(alpha, 0.0, 1.0);

  gl_FragColor = vec4(rgb, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
