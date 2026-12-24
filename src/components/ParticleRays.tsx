import { useEffect, useRef, type CSSProperties, type HTMLAttributes } from 'react';

export interface ParticleRaysProps extends HTMLAttributes<HTMLDivElement> {
  color?: string;
  particleColor?: string;
  angle?: number;
  spread?: number;
  particleCount?: number;
  sparkle?: number;
  rippleStrength?: number;
  intro?: boolean;
  intensity?: number;
  length?: number;
  originX?: number;
  originY?: number;
  rippleSpeed?: number;
}

const MAX_RIPPLES = 4;
const INTRO_DURATION = 1.4;

const RAY_VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const RAY_FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uColor;
uniform float uAngle;
uniform float uSpread;
uniform float uIntensity;
uniform float uLength;
uniform vec2 uOrigin;
uniform float uRippleStrength;
uniform float uRippleSpeed;
uniform float uIntro;
uniform vec4 uRipples[4];

in vec2 vUv;
out vec4 outColor;

float hash(float n) {
  return fract(sin(n) * 43758.5453123);
}

float noise1(float x) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(hash(i), hash(i + 1.0), u);
}

float hash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  // Flip Y so originY=0 is top edge
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 rel = (uv - uOrigin) * vec2(aspect, 1.0);

  // Rotate beam frame (0 deg casts straight down)
  float c = cos(uAngle);
  float s = sin(uAngle);
  vec2 beam = mat2(c, -s, s, c) * rel;

  float dist = length(rel);
  float forward = max(beam.y, 0.0);
  float theta = atan(beam.x, beam.y + 0.0001);

  float halfSpread = max(0.18, uSpread * 0.58);
  float angleNorm = abs(theta) / halfSpread;
  float cone = exp(-pow(angleNorm, 1.85) * 1.45);
  float dirMask = smoothstep(-0.18, 0.18, beam.y + 0.04);
  cone *= dirMask;

  // Reach attenuation
  float reach = max(0.35, uLength * 1.15);
  float distFade = exp(-pow(dist / reach, 1.35) * 1.6);
  float softStart = smoothstep(0.0, 0.08, dist + 0.03);

  // Multi-layered animated volumetric ray shafts
  float t = uTime;
  float rayCoord1 = theta * 8.5 + sin(t * 0.18) * 0.25;
  float rayCoord2 = theta * 19.0 - t * 0.08;
  float rayCoord3 = theta * 34.0 + t * 0.04;

  float shaft1 = pow(noise1(rayCoord1 + t * 0.06), 1.5);
  float shaft2 = pow(noise1(rayCoord2 + 12.7), 2.1);
  float shaft3 = pow(noise1(rayCoord3 - 5.3 + sin(t * 0.12)), 2.5);

  float shafts = 0.22 + shaft1 * 0.58 + shaft2 * 0.42 + shaft3 * 0.25;

  // Subtle volumetric dust mist along rays
  float mist = noise2(vec2(theta * 3.5 + t * 0.05, dist * 2.2 - t * 0.14));
  shafts *= 0.8 + mist * 0.4;

  // Ambient continuous origin ripple waves
  float ripplePhase = dist * 9.5 - t * uRippleSpeed * 2.2;
  float baseWave = 0.5 + 0.5 * sin(ripplePhase);
  float sharpWave = pow(baseWave, 4.0) * exp(-dist * 0.85);
  float rippleBoost = sharpWave * 0.38 * uRippleStrength;

  // Pointer click ripples
  for (int i = 0; i < 4; i++) {
    vec4 rp = uRipples[i];
    if (rp.w <= 0.0) continue;
    vec2 rpRel = (uv - rp.xy) * vec2(aspect, 1.0);
    float d = length(rpRel);
    float radius = rp.z * 0.85 * max(0.3, uRippleSpeed);
    float ring = exp(-pow((d - radius) / 0.065, 2.0));
    rippleBoost += ring * rp.w * 0.85 * uRippleStrength;
  }

  // Combine core glow + volumetric shafts + ripple highlights
  float coreGlow = exp(-dist * 2.4) * (0.45 + 0.55 * cone);
  float reveal = smoothstep(0.0, 1.0, uIntro * 1.45 - dist / (reach * 1.15) * 0.55);

  float rayEnergy = (cone * distFade * softStart * shafts * 1.15 + coreGlow * 0.65);
  rayEnergy += cone * distFade * rippleBoost;
  rayEnergy *= uIntensity * reveal;

  // Deep obsidian-midnight base with subtle blue haze near the origin
  vec3 bg = vec3(0.012, 0.02, 0.045) + uColor * 0.03 * exp(-dist * 1.1) * reveal;

  // Color ramp from rich ray hue toward incandescent white core
  vec3 beamColor = mix(uColor, vec3(0.88, 0.96, 1.0), clamp(rayEnergy * 0.48 + coreGlow * 0.52, 0.0, 0.9));
  vec3 col = bg + beamColor * rayEnergy * 0.92;

  // Gentle vignette keeping edges moody and cinematic
  vec2 vg = vUv - 0.5;
  col *= 1.0 - dot(vg, vg) * 0.42;

  // Subtle dither to eliminate banding
  float dither = (hash2(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) / 255.0;
  col = clamp(col + dither, 0.0, 1.0);

  // Soft tone map
  col = col / (1.0 + col * 0.12);

  outColor = vec4(col, 1.0);
}`;

const PARTICLE_VERTEX = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aSeedA; // x: angleNorm(-1..1), y: dist(0..1), z: speed(0.3..1.4), w: phase(0..1)
layout(location = 1) in vec3 aSeedB; // x: size(0.6..2.6), y: drift(0..1), z: twinkleFreq(0.5..3.0)

uniform vec2 uResolution;
uniform float uTime;
uniform float uAngle;
uniform float uSpread;
uniform float uLength;
uniform vec2 uOrigin;
uniform float uRippleStrength;
uniform float uRippleSpeed;
uniform float uSparkle;
uniform float uIntensity;
uniform float uIntro;
uniform float uDpr;
uniform vec4 uRipples[4];

out float vAlpha;
out float vSparkle;

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float t = uTime;

  // Flow gently outward along the ray fan
  float cycle = fract(aSeedA.y + t * 0.032 * aSeedA.z);
  float reach = max(0.35, uLength * 1.18);
  float dist = cycle * reach;

  // Slight organic angular sway
  float halfSpread = max(0.18, uSpread * 0.62);
  float sway = sin(t * 0.45 * (0.4 + aSeedB.y) + aSeedA.w * 6.2831853) * 0.065;
  float theta = aSeedA.x * halfSpread * (0.85 + 0.35 * aSeedA.y) + sway;

  // Radial ripple push synchronized with background rays
  float wave = sin(dist * 9.5 - t * uRippleSpeed * 2.2);
  float wavePush = pow(max(wave, 0.0), 3.0) * 0.032 * uRippleStrength;
  dist += wavePush;

  // Convert polar beam coordinates back to aspect-corrected space
  vec2 beam = vec2(sin(theta), cos(theta)) * dist;
  float c = cos(-uAngle);
  float s = sin(-uAngle);
  vec2 rel = mat2(c, -s, s, c) * beam;

  vec2 uv = uOrigin + vec2(rel.x / aspect, rel.y);

  // Subtle interactive click ripple displacement on particles
  for (int i = 0; i < 4; i++) {
    vec4 rp = uRipples[i];
    if (rp.w <= 0.0) continue;
    vec2 rpRel = (uv - rp.xy) * vec2(aspect, 1.0);
    float d = length(rpRel);
    float radius = rp.z * 0.85 * max(0.3, uRippleSpeed);
    float ring = exp(-pow((d - radius) / 0.075, 2.0));
    vec2 pushDir = rpRel / max(d, 0.001);
    uv += vec2(pushDir.x / aspect, pushDir.y) * ring * rp.w * 0.03 * uRippleStrength;
  }

  // Flip Y back to WebGL NDC
  vec2 clip = vec2(uv.x * 2.0 - 1.0, (1.0 - uv.y) * 2.0 - 1.0);
  gl_Position = vec4(clip, 0.0, 1.0);

  // Sharp twinkling sparkle
  float tw = sin(t * (1.8 + aSeedB.z * 2.6) + aSeedA.w * 47.0);
  float tw2 = sin(t * (4.1 + aSeedB.z * 3.4) + aSeedA.x * 31.0);
  float glint = pow(max(0.0, 0.5 + 0.5 * tw), 2.2 + uSparkle * 1.4);
  float burst = pow(max(0.0, 0.5 + 0.5 * tw2), 5.0) * uSparkle * 0.9;
  float twinkle = 0.25 + glint * (0.65 + uSparkle * 0.5) + burst;

  // Fade in near origin, fade out at edge of reach and angle spread
  float coneFade = exp(-pow(abs(aSeedA.x), 1.7) * 1.15);
  float lifeFade = smoothstep(0.0, 0.09, cycle) * (1.0 - smoothstep(0.72, 1.0, cycle));
  float reveal = smoothstep(0.0, 1.0, uIntro * 1.5 - cycle * 0.65);

  float alpha = coneFade * lifeFade * twinkle * reveal * clamp(uIntensity, 0.1, 1.6);
  // Subtle boost when continuous ripple wave sweeps over particle
  alpha *= 0.8 + pow(max(wave, 0.0), 4.0) * 0.55 * uRippleStrength;

  vAlpha = clamp(alpha * 0.55, 0.0, 1.0);
  vSparkle = clamp(glint + burst, 0.0, 1.0);

  float sizeBoost = 1.0 + vSparkle * 0.55 * clamp(uSparkle, 0.0, 2.0);
  float ptSize = (0.75 + aSeedB.x * 1.15) * sizeBoost * uDpr;
  gl_PointSize = clamp(ptSize, 1.0, 7.0 * uDpr);
}`;

const PARTICLE_FRAGMENT = `#version 300 es
precision highp float;

uniform vec3 uParticleColor;
uniform vec3 uColor;

in float vAlpha;
in float vSparkle;
out vec4 outColor;

void main() {
  vec2 p = gl_PointCoord - 0.5;
  float r = length(p);
  if (r > 0.5) discard;

  float core = exp(-r * r * 18.0);
  float halo = smoothstep(0.5, 0.0, r) * 0.45;
  float shape = core + halo;

  vec3 col = mix(uColor, uParticleColor, 0.68 + vSparkle * 0.32);
  outColor = vec4(col, shape * vAlpha);
}`;

function hexToRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = hex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return [r, g, b];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return [r, g, b];
  }
  return fallback;
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Unable to create WebGL shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const msg = gl.getShaderInfoLog(shader) || 'Shader compilation failed';
    gl.deleteShader(shader);
    throw new Error(msg);
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vertexSrc: string,
  fragmentSrc: string
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertexSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSrc);
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new Error('Unable to create WebGL program');
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const msg = gl.getProgramInfoLog(program) || 'Program link failed';
    gl.deleteProgram(program);
    throw new Error(msg);
  }
  return program;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function ParticleRays({
  color = '#3d9fff',
  particleColor = '#ffffff',
  angle = 0,
  spread = 1.5,
  particleCount = 23000,
  sparkle = 1.15,
  rippleStrength = 1,
  intro = true,
  intensity = 0.95,
  length = 1.25,
  originX = 0.45,
  originY = 0.0,
  rippleSpeed = 1.65,
  className = '',
  style,
  ...rest
}: ParticleRaysProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    color,
    particleColor,
    angle,
    spread,
    particleCount,
    sparkle,
    rippleStrength,
    intro,
    intensity,
    length,
    originX,
    originY,
    rippleSpeed,
  });

  useEffect(() => {
    propsRef.current = {
      color,
      particleColor,
      angle,
      spread,
      particleCount,
      sparkle,
      rippleStrength,
      intro,
      intensity,
      length,
      originX,
      originY,
      rippleSpeed,
    };
  }, [
    color,
    particleColor,
    angle,
    spread,
    particleCount,
    sparkle,
    rippleStrength,
    intro,
    intensity,
    length,
    originX,
    originY,
    rippleSpeed,
  ]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      return;
    }

    let rayProgram: WebGLProgram | null = null;
    let particleProgram: WebGLProgram | null = null;
    let emptyVao: WebGLVertexArrayObject | null = null;
    let particleVao: WebGLVertexArrayObject | null = null;
    let bufA: WebGLBuffer | null = null;
    let bufB: WebGLBuffer | null = null;
    let rafId = 0;
    let disposed = false;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    try {
      rayProgram = createProgram(gl, RAY_VERTEX, RAY_FRAGMENT);
      particleProgram = createProgram(gl, PARTICLE_VERTEX, PARTICLE_FRAGMENT);
    } catch (err) {
      console.warn('ParticleRays shader error:', err);
      return;
    }

    // Ray uniforms
    const rLoc = {
      resolution: gl.getUniformLocation(rayProgram, 'uResolution'),
      time: gl.getUniformLocation(rayProgram, 'uTime'),
      color: gl.getUniformLocation(rayProgram, 'uColor'),
      angle: gl.getUniformLocation(rayProgram, 'uAngle'),
      spread: gl.getUniformLocation(rayProgram, 'uSpread'),
      intensity: gl.getUniformLocation(rayProgram, 'uIntensity'),
      length: gl.getUniformLocation(rayProgram, 'uLength'),
      origin: gl.getUniformLocation(rayProgram, 'uOrigin'),
      rippleStrength: gl.getUniformLocation(rayProgram, 'uRippleStrength'),
      rippleSpeed: gl.getUniformLocation(rayProgram, 'uRippleSpeed'),
      intro: gl.getUniformLocation(rayProgram, 'uIntro'),
      ripples: gl.getUniformLocation(rayProgram, 'uRipples'),
    };

    // Particle uniforms
    const pLoc = {
      resolution: gl.getUniformLocation(particleProgram, 'uResolution'),
      time: gl.getUniformLocation(particleProgram, 'uTime'),
      angle: gl.getUniformLocation(particleProgram, 'uAngle'),
      spread: gl.getUniformLocation(particleProgram, 'uSpread'),
      length: gl.getUniformLocation(particleProgram, 'uLength'),
      origin: gl.getUniformLocation(particleProgram, 'uOrigin'),
      rippleStrength: gl.getUniformLocation(particleProgram, 'uRippleStrength'),
      rippleSpeed: gl.getUniformLocation(particleProgram, 'uRippleSpeed'),
      sparkle: gl.getUniformLocation(particleProgram, 'uSparkle'),
      intensity: gl.getUniformLocation(particleProgram, 'uIntensity'),
      intro: gl.getUniformLocation(particleProgram, 'uIntro'),
      dpr: gl.getUniformLocation(particleProgram, 'uDpr'),
      particleColor: gl.getUniformLocation(particleProgram, 'uParticleColor'),
      color: gl.getUniformLocation(particleProgram, 'uColor'),
      ripples: gl.getUniformLocation(particleProgram, 'uRipples'),
    };

    emptyVao = gl.createVertexArray();
    particleVao = gl.createVertexArray();
    bufA = gl.createBuffer();
    bufB = gl.createBuffer();

    let builtCount = -1;
    const uploadParticles = (requestedCount: number) => {
      const count = Math.max(500, Math.min(80000, Math.round(requestedCount)));
      if (count === builtCount) return count;
      builtCount = count;

      const rng = seededRandom(1337 + count);
      const dataA = new Float32Array(count * 4);
      const dataB = new Float32Array(count * 3);

      for (let i = 0; i < count; i++) {
        // Slightly denser toward beam center using triangle-ish distribution
        const u = rng() + rng() - 1;
        dataA[i * 4 + 0] = u; // angleNorm (-1..1)
        dataA[i * 4 + 1] = Math.pow(rng(), 0.72); // dist (0..1)
        dataA[i * 4 + 2] = 0.35 + rng() * 1.15; // speed
        dataA[i * 4 + 3] = rng(); // phase

        dataB[i * 3 + 0] = 0.15 + Math.pow(rng(), 2.8) * 2.2; // size (mostly tiny dust + crisp sparkles)
        dataB[i * 3 + 1] = rng(); // drift
        dataB[i * 3 + 2] = 0.4 + rng() * 2.8; // twinkle freq
      }

      gl.bindVertexArray(particleVao);

      gl.bindBuffer(gl.ARRAY_BUFFER, bufA);
      gl.bufferData(gl.ARRAY_BUFFER, dataA, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, bufB);
      gl.bufferData(gl.ARRAY_BUFFER, dataB, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

      gl.bindVertexArray(null);
      return count;
    };

    const ripples = new Float32Array(MAX_RIPPLES * 4);
    let rippleCursor = 0;

    const triggerRipple = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;
      const idx = rippleCursor * 4;
      ripples[idx + 0] = nx;
      ripples[idx + 1] = ny;
      ripples[idx + 2] = 0.0; // age
      ripples[idx + 3] = 1.0; // strength
      rippleCursor = (rippleCursor + 1) % MAX_RIPPLES;
    };

    const onPointerDown = (e: PointerEvent) => {
      triggerRipple(e.clientX, e.clientY);
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let width = 1;
    let height = 1;
    let dpr = 1;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.floor(rect.width * dpr));
      height = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId) cancelAnimationFrame(rafId);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    const startTime = performance.now();
    let lastTime = startTime;

    const renderFrame = (now: number) => {
      if (disposed) return;
      const p = propsRef.current;
      const dt = Math.min(0.05, (now - lastTime) * 0.001);
      lastTime = now;
      const elapsed = (now - startTime) * 0.001;
      const activeTime = prefersReducedMotion ? 2.4 : elapsed;
      const introProgress =
        !p.intro || prefersReducedMotion ? 1.0 : Math.min(1.0, elapsed / INTRO_DURATION);

      // Update click ripples
      for (let i = 0; i < MAX_RIPPLES; i++) {
        const idx = i * 4;
        if (ripples[idx + 3] > 0) {
          ripples[idx + 2] += dt;
          ripples[idx + 3] = Math.max(0, 1.0 - ripples[idx + 2] / 1.9);
        }
      }

      const rayRgb = hexToRgb(p.color, [0.24, 0.62, 1.0]);
      const partRgb = hexToRgb(p.particleColor, [1.0, 1.0, 1.0]);
      const angleRad = (p.angle * Math.PI) / 180;
      const count = uploadParticles(p.particleCount);

      // 1. Render volumetric ray field
      gl.disable(gl.BLEND);
      gl.useProgram(rayProgram);
      gl.bindVertexArray(emptyVao);
      gl.uniform2f(rLoc.resolution, width, height);
      gl.uniform1f(rLoc.time, activeTime);
      gl.uniform3f(rLoc.color, rayRgb[0], rayRgb[1], rayRgb[2]);
      gl.uniform1f(rLoc.angle, angleRad);
      gl.uniform1f(rLoc.spread, p.spread);
      gl.uniform1f(rLoc.intensity, p.intensity);
      gl.uniform1f(rLoc.length, p.length);
      gl.uniform2f(rLoc.origin, p.originX, p.originY);
      gl.uniform1f(rLoc.rippleStrength, p.rippleStrength);
      gl.uniform1f(rLoc.rippleSpeed, p.rippleSpeed);
      gl.uniform1f(rLoc.intro, introProgress);
      gl.uniform4fv(rLoc.ripples, ripples);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 2. Render additive sparkling particles
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(particleProgram);
      gl.bindVertexArray(particleVao);
      gl.uniform2f(pLoc.resolution, width, height);
      gl.uniform1f(pLoc.time, activeTime);
      gl.uniform1f(pLoc.angle, angleRad);
      gl.uniform1f(pLoc.spread, p.spread);
      gl.uniform1f(pLoc.length, p.length);
      gl.uniform2f(pLoc.origin, p.originX, p.originY);
      gl.uniform1f(pLoc.rippleStrength, p.rippleStrength);
      gl.uniform1f(pLoc.rippleSpeed, p.rippleSpeed);
      gl.uniform1f(pLoc.sparkle, p.sparkle);
      gl.uniform1f(pLoc.intensity, p.intensity);
      gl.uniform1f(pLoc.intro, introProgress);
      gl.uniform1f(pLoc.dpr, dpr);
      gl.uniform3f(pLoc.particleColor, partRgb[0], partRgb[1], partRgb[2]);
      gl.uniform3f(pLoc.color, rayRgb[0], rayRgb[1], rayRgb[2]);
      gl.uniform4fv(pLoc.ripples, ripples);
      gl.drawArrays(gl.POINTS, 0, count);

      gl.bindVertexArray(null);

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (bufA) gl.deleteBuffer(bufA);
      if (bufB) gl.deleteBuffer(bufB);
      if (particleVao) gl.deleteVertexArray(particleVao);
      if (emptyVao) gl.deleteVertexArray(emptyVao);
      if (rayProgram) gl.deleteProgram(rayProgram);
      if (particleProgram) gl.deleteProgram(particleProgram);
    };
  }, []);

  const mergedStyle: CSSProperties = {
    position: 'relative',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: '#030816',
    pointerEvents: 'none',
    ...style,
  };

  return (
    <div ref={containerRef} className={className} style={mergedStyle} aria-hidden="true" {...rest}>
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
        }}
      />
    </div>
  );
}
