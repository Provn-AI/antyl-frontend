"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type ConfettiBurstProps = {
  colors?: string[];
  duration?: number;
  /** Density = particles per 10,000px² of container area. */
  density?: number;
  minParticles?: number;
  maxParticles?: number;
  /** Travel distance as a fraction of the container's smaller dimension. */
  minTravelRatio?: number;
  maxTravelRatio?: number;
  /** Particle size as a fraction of the container's smaller dimension. */
  minSizeRatio?: number;
  maxSizeRatio?: number;
  /** Origin, as a fraction of container width/height (0–1). */
  originX?: number;
  originY?: number;
};

// Looks for the burst. Keyframe names are prefixed so they can't clash with a page's own.
const CONFETTI_CSS = `
  .cfb { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .cfb-p { position: absolute; display: block; opacity: 0; transform: translate(-50%, -50%); will-change: transform, opacity; }
  .cfb-ring { position: absolute; display: block; border-radius: 50%; opacity: 0; transform: translate(-50%, -50%) scale(.2);
    box-shadow: inset 0 0 0 2px rgba(255,107,77,.55); animation: cfbRing var(--cfb-d) cubic-bezier(.2, .7, .3, 1) forwards; }
  @keyframes cfbPop {
    0% {
      opacity: 0;
      transform: translate(-50%, -50%) scale(0.6) rotate(0deg);
    }
    15% {
      opacity: 1;
    }
    65% {
      opacity: 0.9;
    }
    100% {
      opacity: 0;
      transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy) + var(--fall))) rotate(var(--spin));
    }
  }
  @keyframes cfbRing {
    0% { opacity: .9; transform: translate(-50%, -50%) scale(.2); }
    100% { opacity: 0; transform: translate(-50%, -50%) scale(1); }
  }
  /* People who turn off motion on their device don't get the burst. */
  @media (prefers-reduced-motion: reduce) { .cfb { display: none; } }
`;

export default function ConfettiBurst({
  colors = ["#FF6B4D", "#FFB347", "#E3B27B", "#FFD37A", "#1D9E75"],
  duration = 850,
  density = 30,
  minParticles = 12,
  maxParticles = 26,
  minTravelRatio = 0.18,
  maxTravelRatio = 0.4,
  minSizeRatio = 0.03,
  maxSizeRatio = 0.055,
  originX = 0.42,
  originY = 0.42,
}: ConfettiBurstProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      setSize({ w: rect.width, h: rect.height });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const particles = useMemo(() => {
    if (!size || size.w === 0 || size.h === 0) return [];

    const base = Math.min(size.w, size.h);
    const minTravel = base * minTravelRatio;
    const maxTravel = base * maxTravelRatio;
    const minSize = base * minSizeRatio;
    const maxSize = base * maxSizeRatio;

    const area = size.w * size.h;
    const particleCount = Math.round(
      Math.min(maxParticles, Math.max(minParticles, (area / 10000) * density))
    );

    return Array.from({ length: particleCount }, (_, index) => {
      const angle = (Math.PI * 2 * index) / particleCount + (Math.random() - 0.5) * 0.6;
      const travel = minTravel + Math.random() * (maxTravel - minTravel);
      const x = Math.cos(angle) * travel;
      const y = Math.sin(angle) * travel;
      const pSize = minSize + Math.random() * (maxSize - minSize);
      // Three shapes for a livelier mix: dots, streamers and little diamonds.
      const shape = index % 3 === 0 ? "circle" : index % 3 === 1 ? "bar" : "diamond";
      const spin = 180 + Math.random() * 360;
      const delay = Math.random() * 0.15;
      // A touch of gravity so pieces arc down a little as they fade.
      const fall = base * (0.03 + Math.random() * 0.05);

      return {
        key: index, // stable key — no randomness needed, index is unique per particle
        x,
        y,
        size: pSize,
        shape,
        color: colors[index % colors.length],
        delay,
        spin,
        fall,
      };
    });
  }, [size, density, minParticles, maxParticles, minTravelRatio, maxTravelRatio, minSizeRatio, maxSizeRatio, colors]);

  const ringSize = size ? Math.min(size.w, size.h) * maxTravelRatio * 1.6 : 0;

  return (
    <div
      ref={containerRef}
      className="cfb"
      aria-hidden="true"
    >
      <style>{CONFETTI_CSS}</style>

      {size && ringSize > 0 && (
        <span
          className="cfb-ring"
          style={{
            left: `${originX * 100}%`,
            top: `${originY * 100}%`,
            width: `${ringSize}px`,
            height: `${ringSize}px`,
            ["--cfb-d" as string]: `${Math.round(duration * 0.8)}ms`,
          }}
        />
      )}

      {particles.map((particle) => (
        <span
          key={particle.key}
          className="cfb-p"
          style={{
            left: `${originX * 100}%`,
            top: `${originY * 100}%`,
            width:
              particle.shape === "bar" ? `${particle.size * 1.7}px` : particle.shape === "diamond" ? `${particle.size * 0.85}px` : `${particle.size}px`,
            height:
              particle.shape === "bar" ? `${particle.size * 0.7}px` : particle.shape === "diamond" ? `${particle.size * 0.85}px` : `${particle.size}px`,
            background: particle.color,
            borderRadius: particle.shape === "diamond" ? "2px" : "9999px",
            boxShadow: `0 0 3px ${particle.color}`,
            animation: `cfbPop ${duration}ms cubic-bezier(0.2, 0.7, 0.3, 1) forwards`,
            animationDelay: `${particle.delay}s`,
            ["--dx" as string]: `${particle.x}px`,
            ["--dy" as string]: `${particle.y}px`,
            ["--fall" as string]: `${particle.fall}px`,
            ["--spin" as string]: `${particle.shape === "diamond" ? particle.spin + 45 : particle.spin}deg`,
          }}
        />
      ))}
    </div>
  );
}