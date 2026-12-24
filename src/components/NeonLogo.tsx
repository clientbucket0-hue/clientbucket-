import { useEffect, useRef, type CSSProperties, type HTMLAttributes } from 'react';

export interface NeonLogoProps extends HTMLAttributes<HTMLDivElement> {
  text?: string;
  colors?: string[];
  baseColor?: string;
  heat?: number;
  radius?: number;
  softness?: number;
  swell?: number;
  idle?: 'drift' | 'pulse' | 'off';
  speed?: number;
  igniteOnClick?: boolean;
  autoIgnite?: boolean;
}

const MAX_COLORS = 8;
const DEFAULT_COLORS = [
  '#240459',
  '#240459',
  '#000000',
  '#ffffff',
  '#10b981',
  '#10b981',
  '#f43f5e',
  '#94a3b8',
];

const VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;

uniform sampler2D uMask;
uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uColors[8];
uniform int uColorCount;
uniform vec3 uBaseColor;
uniform float uHeat;
uniform float uRadius;
uniform float uSoftness;
uniform float uSwell;
uniform int uIdleMode;
uniform float uSpeed;
uniform vec2 uPointer;
uniform float uPointerActive;
uniform vec3 uIgnite; // xy: normalized origin, z: elapsed time since ignition (<0 = inactive)

in vec2 vUv;
out vec4 outColor;

float hash21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

vec3 sampleRamp(float t) {
  t = clamp(t, 0.0, 1.0);
  if (uColorCount <= 1) return uColors[0];
  float scaled = t * float(uColorCount - 1);
  int idx = int(min(floor(scaled), float(uColorCount - 2)));
  float f = fract(scaled);
  f = f * f * (3.0 - 2.0 * f);
  vec3 a = uColors[0];
  vec3 b = uColors[1];
  for (int i = 0; i < 7; i++) {
    if (i == idx) {
      a = uColors[i];
      b = uColors[i + 1];
    }
  }
  return mix(a, b, f);
}

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = uTime * uSpeed;

  // Subtle plasma drift distortion for organic neon glow
  float n = fbm(p * 3.8 + vec2(t * 0.25, -t * 0.18));
  float n2 = fbm(p * 7.2 - vec2(t * 0.19, t * 0.22));
  vec2 flow = (vec2(n, n2) - 0.5) * 0.008;

  // Compute interactive + idle heat energy at this pixel
  float field = 0.0;
  float rBase = max(0.18, uRadius * 0.34);
  float soft = max(0.06, uSoftness);

  // Idle drifting orbs
  if (uIdleMode == 1) {
    vec2 o1 = vec2(sin(t * 0.55) * 0.52 * aspect, sin(t * 0.91) * 0.09);
    vec2 o2 = vec2(cos(t * 0.43 + 1.4) * 0.46 * aspect, sin(t * 0.68 + 0.7) * 0.1);
    vec2 o3 = vec2(sin(t * 0.31 + 2.6) * 0.35 * aspect, cos(t * 0.52) * 0.06);
    float d1 = length(p - o1);
    float d2 = length(p - o2);
    float d3 = length(p - o3);
    field += exp(-pow(d1 / rBase, 1.75) * (1.0 / soft) * 0.45);
    field += 0.85 * exp(-pow(d2 / (rBase * 0.85), 1.75) * (1.0 / soft) * 0.45);
    field += 0.65 * exp(-pow(d3 / (rBase * 0.75), 1.75) * (1.0 / soft) * 0.45);
  } else if (uIdleMode == 2) {
    float pulse = 0.5 + 0.5 * sin(t * 1.4);
    field += pulse * exp(-dot(p, p) / (rBase * rBase * 1.4));
  }

  // Pointer heat brush
  if (uPointerActive > 0.001) {
    vec2 pp = (uPointer - 0.5) * vec2(aspect, 1.0);
    float dp = length(p - pp);
    field += 1.35 * uPointerActive * exp(-pow(dp / (rBase * 0.8), 1.65) * 1.1);
  }

  // Click / intro ignition wave
  float igniteEnergy = 0.0;
  float igniteRing = 0.0;
  if (uIgnite.z >= 0.0) {
    vec2 ip = (uIgnite.xy - 0.5) * vec2(aspect, 1.0);
    float dIgn = length(p - ip);
    float waveFront = uIgnite.z * (0.95 + 0.35 * uSpeed);
    float fade = exp(-uIgnite.z * 1.05);
    float fill = smoothstep(waveFront + 0.18, waveFront - 0.12, dIgn) * fade;
    igniteRing = exp(-pow((dIgn - waveFront) / (0.14 + uSoftness * 0.25), 2.0)) * fade;
    igniteEnergy = fill * 1.1 + igniteRing * 1.9;
  }

  float energy = clamp((field * (0.45 + uHeat * 2.1) + igniteEnergy), 0.0, 2.2);

  // Sample multi-blur text mask with swell expansion where heated
  float swellOffset = (0.001 + energy * uSwell * 0.0065);
  vec4 mCenter = texture(uMask, uv);
  vec4 mSw1 = texture(uMask, uv + vec2(swellOffset, 0.0) + flow);
  vec4 mSw2 = texture(uMask, uv - vec2(swellOffset, 0.0) + flow);
  vec4 mSw3 = texture(uMask, uv + vec2(0.0, swellOffset * aspect) + flow);
  vec4 mSw4 = texture(uMask, uv - vec2(0.0, swellOffset * aspect) + flow);

  float core = mCenter.r;
  float swollenCore = max(core, max(max(mSw1.r, mSw2.r), max(mSw3.r, mSw4.r)) * clamp(energy * uSwell * 0.85, 0.0, 1.0));
  float innerGlow = mix(mCenter.g, (mSw1.g + mSw2.g + mSw3.g + mSw4.g) * 0.25, 0.55);
  float wideGlow = (mCenter.b + (mSw1.b + mSw2.b + mSw3.b + mSw4.b) * 0.25) * 0.5;
  float aura = texture(uMask, uv + flow * 2.2).a;

  // Color sweep through user's 8-color ramp driven by position, time, and heat
  float rampCoord = fract(
    uv.x * 0.85
    + n * 0.28
    - t * 0.14
    + energy * 0.18
  );
  // Also shift warmly/brightly along the ignition wave front
  vec3 hotColor = sampleRamp(clamp(rampCoord, 0.0, 1.0));
  vec3 ignitionColor = mix(hotColor, vec3(1.0, 0.98, 1.0), clamp(igniteRing * 0.65, 0.0, 0.85));

  // Unheated neon base color tinted slightly by ramp
  vec3 tubeBase = mix(uBaseColor * 0.72, hotColor, clamp(0.28 + energy * 0.52, 0.0, 1.0));

  // Build luminous neon tube composition
  vec3 coreCol = mix(tubeBase, ignitionColor, clamp(energy * 0.75, 0.0, 1.0));
  coreCol = mix(coreCol, vec3(1.0), clamp(swollenCore * (0.28 + energy * 0.55), 0.0, 0.95));

  vec3 col = vec3(0.0);
  // Subtle ambient dark backdrop haze behind the logo
  col += uBaseColor * aura * (0.22 + energy * 0.35);
  col += hotColor * wideGlow * (0.35 + energy * 0.85 + igniteRing * 0.9);
  col += mix(uBaseColor, hotColor, 0.65) * innerGlow * (0.65 + energy * 1.15);
  col += coreCol * max(core, swollenCore * 0.92) * (1.05 + energy * 0.55);

  // Delicate electric edge shimmer when energized
  float spark = smoothstep(0.62, 0.95, n2) * innerGlow * clamp(energy - 0.35, 0.0, 1.2);
  col += vec3(0.95, 0.98, 1.0) * spark * 0.45;

  // Soft tone-mapping so bright highlights remain silky white
  col = col / (1.0 + col * 0.18);

  // Crisp alpha so NeonLogo blends cleanly over dark opening backdrop
  float alpha = clamp(
    core * 1.0
    + swollenCore * 0.95
    + innerGlow * 0.85
    + wideGlow * 0.55
    + aura * 0.35,
    0.0,
    1.0
  );

  // Subtle dither against banding
  float d = (hash21(gl_FragCoord.xy + fract(uTime) * 41.0) - 0.5) / 255.0;
  col = clamp(col + d, 0.0, 1.0);

  outColor = vec4(col, alpha);
}`;

function hexToRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = hex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16) / 255,
      parseInt(clean[1] + clean[1], 16) / 255,
      parseInt(clean[2] + clean[2], 16) / 255,
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255,
    ];
  }
  return fallback;
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Unable to create WebGL shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Shader compile error';
    gl.deleteShader(shader);
    throw new Error(info);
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
    const info = gl.getProgramInfoLog(program) || 'Program link error';
    gl.deleteProgram(program);
    throw new Error(info);
  }
  return program;
}

function buildTextMaskCanvas(text: string, width: number, height: number): HTMLCanvasElement {
  const w = Math.max(256, Math.min(2048, width));
  const h = Math.max(128, Math.min(1024, height));

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  if (!octx) return out;

  const drawLayer = (blurPx: number): ImageData => {
    const layer = document.createElement('canvas');
    layer.width = w;
    layer.height = h;
    const ctx = layer.getContext('2d');
    if (!ctx) return octx.createImageData(w, h);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const displayText = text || 'clientbucket';
    let fontSize = Math.floor(Math.min(w * 0.16, h * 0.42));
    const fontFamily =
      '"Space Grotesk", "Inter", system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.font = `800 ${fontSize}px ${fontFamily}`;

    const measured = ctx.measureText(displayText).width;
    const maxWidth = w * 0.8;
    if (measured > maxWidth && measured > 0) {
      fontSize = Math.max(20, Math.floor(fontSize * (maxWidth / measured)));
      ctx.font = `800 ${fontSize}px ${fontFamily}`;
    }

    if (blurPx > 0) {
      ctx.filter = `blur(${blurPx}px)`;
    }
    ctx.fillText(displayText, w / 2, h / 2);
    ctx.filter = 'none';

    return ctx.getImageData(0, 0, w, h);
  };

  const scale = Math.max(0.75, Math.min(1.6, h / 320));
  const coreData = drawLayer(0).data;
  const innerData = drawLayer(Math.round(5 * scale)).data;
  const wideData = drawLayer(Math.round(18 * scale)).data;
  const auraData = drawLayer(Math.round(40 * scale)).data;

  const packed = octx.createImageData(w, h);
  const pd = packed.data;
  const len = w * h * 4;
  for (let i = 0; i < len; i += 4) {
    pd[i + 0] = coreData[i + 3];
    pd[i + 1] = innerData[i + 3];
    pd[i + 2] = wideData[i + 3];
    pd[i + 3] = auraData[i + 3];
  }
  octx.putImageData(packed, 0, 0);
  return out;
}

export default function NeonLogo({
  text = 'clientbucket',
  colors = DEFAULT_COLORS,
  baseColor = '#a855f7',
  heat = 0.24,
  radius = 1.5,
  softness = 0.25,
  swell = 0.64,
  idle = 'drift',
  speed = 1.65,
  igniteOnClick = true,
  autoIgnite = true,
  className = '',
  style,
  ...rest
}: NeonLogoProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    text,
    colors,
    baseColor,
    heat,
    radius,
    softness,
    swell,
    idle,
    speed,
    igniteOnClick,
    autoIgnite,
  });

  useEffect(() => {
    propsRef.current = {
      text,
      colors,
      baseColor,
      heat,
      radius,
      softness,
      swell,
      idle,
      speed,
      igniteOnClick,
      autoIgnite,
    };
  }, [text, colors, baseColor, heat, radius, softness, swell, idle, speed, igniteOnClick, autoIgnite]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });

    if (!gl) return;

    let program: WebGLProgram | null = null;
    let vao: WebGLVertexArrayObject | null = null;
    let maskTex: WebGLTexture | null = null;
    let rafId = 0;
    let disposed = false;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    try {
      program = createProgram(gl, VERTEX, FRAGMENT);
    } catch (err) {
      console.warn('NeonLogo shader error:', err);
      return;
    }

    const loc = {
      mask: gl.getUniformLocation(program, 'uMask'),
      resolution: gl.getUniformLocation(program, 'uResolution'),
      time: gl.getUniformLocation(program, 'uTime'),
      colors: gl.getUniformLocation(program, 'uColors'),
      colorCount: gl.getUniformLocation(program, 'uColorCount'),
      baseColor: gl.getUniformLocation(program, 'uBaseColor'),
      heat: gl.getUniformLocation(program, 'uHeat'),
      radius: gl.getUniformLocation(program, 'uRadius'),
      softness: gl.getUniformLocation(program, 'uSoftness'),
      swell: gl.getUniformLocation(program, 'uSwell'),
      idleMode: gl.getUniformLocation(program, 'uIdleMode'),
      speed: gl.getUniformLocation(program, 'uSpeed'),
      pointer: gl.getUniformLocation(program, 'uPointer'),
      pointerActive: gl.getUniformLocation(program, 'uPointerActive'),
      ignite: gl.getUniformLocation(program, 'uIgnite'),
    };

    vao = gl.createVertexArray();
    maskTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, maskTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let width = 1;
    let height = 1;
    let lastMaskKey = '';

    const rebuildMask = () => {
      const p = propsRef.current;
      const key = `${p.text}|${width}|${height}`;
      if (key === lastMaskKey) return;
      lastMaskKey = key;
      const maskCanvas = buildTextMaskCanvas(p.text, width, height);
      gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.floor(rect.width * dpr));
      height = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      rebuildMask();
    };

    let pointerX = 0.5;
    let pointerY = 0.5;
    let pointerTargetActive = 0;
    let pointerActive = 0;

    let igniteX = 0.5;
    let igniteY = 0.5;
    let igniteAge = propsRef.current.autoIgnite && !prefersReducedMotion ? 0.0 : -1;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerX = (e.clientX - rect.left) / rect.width;
      pointerY = (e.clientY - rect.top) / rect.height;
      pointerTargetActive = 1;
    };

    const onPointerLeave = () => {
      pointerTargetActive = 0;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!propsRef.current.igniteOnClick) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      igniteX = (e.clientX - rect.left) / rect.width;
      igniteY = (e.clientY - rect.top) / rect.height;
      igniteAge = 0.0;
    };

    container.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave, { passive: true });
    container.addEventListener('pointerdown', onPointerDown, { passive: true });

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Re-rasterize cleanly once web fonts finish loading
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!disposed) {
          lastMaskKey = '';
          rebuildMask();
        }
      });
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId) cancelAnimationFrame(rafId);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    const packedColors = new Float32Array(MAX_COLORS * 3);
    const startTime = performance.now();
    let lastTime = startTime;

    const render = (now: number) => {
      if (disposed) return;
      const p = propsRef.current;
      const dt = Math.min(0.05, (now - lastTime) * 0.001);
      lastTime = now;
      const elapsed = (now - startTime) * 0.001;

      rebuildMask();

      pointerActive += (pointerTargetActive - pointerActive) * Math.min(1, dt * 6);
      if (igniteAge >= 0) {
        igniteAge += dt;
        if (igniteAge > 4.0) igniteAge = -1;
      }

      const list = p.colors && p.colors.length > 0 ? p.colors : DEFAULT_COLORS;
      const count = Math.min(MAX_COLORS, list.length);
      for (let i = 0; i < MAX_COLORS; i++) {
        const rgb = hexToRgb(list[Math.min(i, count - 1)], [0.66, 0.33, 0.97]);
        packedColors[i * 3 + 0] = rgb[0];
        packedColors[i * 3 + 1] = rgb[1];
        packedColors[i * 3 + 2] = rgb[2];
      }
      const baseRgb = hexToRgb(p.baseColor, [0.66, 0.33, 0.97]);
      const idleMode = p.idle === 'drift' ? 1 : p.idle === 'pulse' ? 2 : 0;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.uniform1i(loc.mask, 0);
      gl.uniform2f(loc.resolution, width, height);
      gl.uniform1f(loc.time, prefersReducedMotion ? 1.2 : elapsed);
      gl.uniform3fv(loc.colors, packedColors);
      gl.uniform1i(loc.colorCount, count);
      gl.uniform3f(loc.baseColor, baseRgb[0], baseRgb[1], baseRgb[2]);
      gl.uniform1f(loc.heat, p.heat);
      gl.uniform1f(loc.radius, p.radius);
      gl.uniform1f(loc.softness, p.softness);
      gl.uniform1f(loc.swell, p.swell);
      gl.uniform1i(loc.idleMode, idleMode);
      gl.uniform1f(loc.speed, p.speed);
      gl.uniform2f(loc.pointer, pointerX, pointerY);
      gl.uniform1f(loc.pointerActive, pointerActive);
      gl.uniform3f(loc.ignite, igniteX, igniteY, igniteAge);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      container.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (maskTex) gl.deleteTexture(maskTex);
      if (vao) gl.deleteVertexArray(vao);
      if (program) gl.deleteProgram(program);
    };
  }, []);

  const mergedStyle: CSSProperties = {
    position: 'relative',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    ...style,
  };

  return (
    <div
      ref={containerRef}
      className={className}
      style={mergedStyle}
      role="img"
      aria-label={text}
      {...rest}
    >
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
