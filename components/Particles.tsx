"use client";
import { motion, MotionValue, useTransform } from "motion/react";

// Deterministic pseudo-random so server and client render identically
const rand = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const dots = Array.from({ length: 70 }, (_, i) => ({
  left: rand(i + 1) * 100, top: rand(i + 99) * 100,
  size: 1 + rand(i + 7) * 2.2, depth: 0.2 + rand(i + 33) * 1.2,
  delay: rand(i + 5) * 4, dur: 3 + rand(i + 11) * 4,
  gold: rand(i + 21) > 0.7,
}));

export default function Particles({ progress }: { progress: MotionValue<number> }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {dots.map((d, i) => <Dot key={i} d={d} progress={progress} />)}
    </div>
  );
}

function Dot({ d, progress }: { d: (typeof dots)[number]; progress: MotionValue<number> }) {
  const y = useTransform(progress, [0, 1], [0, -d.depth * 500]);
  return (
    <motion.span
      className="star absolute rounded-full"
      style={{
        left: `${d.left}%`, top: `${d.top}%`, width: d.size, height: d.size, y,
        background: d.gold ? "#f5b83d" : "#ffffff",
        ["--d" as string]: `${d.dur}s`, animationDelay: `${d.delay}s`,
      }}
    />
  );
}
