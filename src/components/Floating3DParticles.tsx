import { useEffect, useRef } from 'react';

interface Floating3DParticlesProps {
  /** Particle color (hex format like #ffffff or #000000). */
  color?: string;
  /** Number of pseudo-3D particles to render. */
  particleCount?: number;
  /** Rotation and buoyant drift speed multiplier. */
  speed?: number;
  /** Base peak opacity multiplier (0 - 1). */
  opacity?: number;
  /** Optional wrapper/canvas className. */
  className?: string;
}

interface Particle3D {
  x: number;
  y: number;
  z: number;
  radius: number;
  phase: number;
  driftSpeed: number;
  driftAmp: number;
  swayAmp: number;
  alpha: number;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned[0] + cleaned[0], 16),
      g: parseInt(cleaned[1] + cleaned[1], 16),
      b: parseInt(cleaned[2] + cleaned[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned.slice(0, 2), 16),
      g: parseInt(cleaned.slice(2, 4), 16),
      b: parseInt(cleaned.slice(4, 6), 16),
    };
  }
  return { r: 255, g: 255, b: 255 };
}

export function Floating3DParticles({
  color = '#ffffff',
  particleCount = 90,
  speed = 1,
  opacity = 0.72,
  className = '',
}: Floating3DParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rgb = hexToRgb(color);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    // Seed pseudo-3D volumetric particle cloud
    const particles: Particle3D[] = Array.from({ length: particleCount }, () => {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const dist = 0.25 + Math.pow(Math.random(), 0.7) * 0.85;
      return {
        x: Math.sin(phi) * Math.cos(theta) * dist,
        y: Math.cos(phi) * dist * 0.8,
        z: Math.sin(phi) * Math.sin(theta) * dist,
        radius: 1.1 + Math.random() * 2.5,
        phase: Math.random() * Math.PI * 2,
        driftSpeed: 0.35 + Math.random() * 0.65,
        driftAmp: 0.03 + Math.random() * 0.06,
        swayAmp: 0.015 + Math.random() * 0.035,
        alpha: 0.35 + Math.random() * 0.65,
      };
    });

    let angleY = 0;
    let angleX = 0.14;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!reducedMotion) {
        elapsed += dt * speed;
        angleY += dt * 0.14 * speed;
        angleX = 0.14 + Math.sin(elapsed * 0.18) * 0.12;
      }

      ctx.clearRect(0, 0, width, height);

      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);
      const cosX = Math.cos(angleX);
      const sinX = Math.sin(angleX);

      const spreadX = Math.max(width * 0.6, 360);
      const spreadY = Math.max(height * 0.6, 300);
      const spreadZ = Math.min(Math.max(width, height) * 0.45, 520);
      const fov = 560;
      const centerX = width * 0.5;
      const centerY = height * 0.5;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // Buoyant vertical drift + gentle lateral sway
        const driftY = Math.sin(elapsed * p.driftSpeed + p.phase) * p.driftAmp;
        const swayX = Math.cos(elapsed * p.driftSpeed * 0.7 + p.phase) * p.swayAmp;

        const px = (p.x + swayX) * spreadX;
        const py = (p.y + driftY) * spreadY;
        const pz = p.z * spreadZ;

        // Rotate around Y axis
        const x1 = px * cosY - pz * sinY;
        const z1 = pz * cosY + px * sinY;

        // Rotate around X axis
        const y2 = py * cosX - z1 * sinX;
        const z2 = z1 * cosX + py * sinX;

        const depth = z2 + fov;
        if (depth <= 10) continue;

        const scale = fov / depth;
        const screenX = centerX + x1 * scale;
        const screenY = centerY + y2 * scale;

        if (screenX < -24 || screenX > width + 24 || screenY < -24 || screenY > height + 24) {
          continue;
        }

        const size = Math.max(0.65, p.radius * scale);
        // Normalize depth factor (closer particles brighter, distant softer)
        const depthFade = Math.max(0.12, Math.min(1, (fov - z2) / (fov * 1.45)));
        const alpha = p.alpha * depthFade * opacity;

        // Outer soft halo for depth feel
        if (size > 1.35) {
          ctx.beginPath();
          ctx.arc(screenX, screenY, size * 2.2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(alpha * 0.2).toFixed(3)})`;
          ctx.fill();
        }

        // Crisp core particle
        ctx.beginPath();
        ctx.arc(screenX, screenY, size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);

    const observer = new ResizeObserver(() => {
      resize();
      if (reducedMotion) {
        renderFrame(performance.now());
      }
    });
    observer.observe(canvas);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [color, particleCount, speed, opacity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none block w-full h-full ${className}`}
    />
  );
}
