'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';

export type MascotMood =
  | 'idle'
  | 'catch'
  | 'combo'
  | 'fever'
  | 'tier'
  | 'rush'
  | 'danger'
  | 'miss';

export interface PiggieDollMascotProps {
  mood: MascotMood;
  message: string;
  pulseKey: number;
  feverActive: boolean;
}

export function PiggieDollMascot({
  mood,
  message,
  pulseKey,
  feverActive,
}: PiggieDollMascotProps) {
  const ringClass =
    mood === 'danger'
      ? 'border-rose-500 shadow-[0_0_22px_rgba(225,29,72,0.7)]'
      : feverActive || mood === 'fever' || mood === 'tier'
      ? 'border-amber-300 shadow-[0_0_24px_rgba(242,201,125,0.85)]'
      : mood === 'combo' || mood === 'rush'
      ? 'border-piggie-400 shadow-rose-glow'
      : 'border-rosegold shadow-md';

  const bounceClass =
    mood === 'danger'
      ? 'scale-90 -rotate-6'
      : mood === 'tier' || mood === 'fever'
      ? 'scale-110 -rotate-3'
      : mood === 'combo' || mood === 'catch'
      ? 'scale-105 rotate-2'
      : mood === 'miss'
      ? 'scale-95 -rotate-2'
      : 'scale-100 rotate-0';

  return (
    <div
      aria-live="polite"
      className="pointer-events-none flex items-end justify-end gap-2 select-none"
    >
      {/* Speech Bubble */}
      <div
        key={`bubble-${pulseKey}`}
        className={`max-w-[165px] rounded-2xl rounded-br-sm border px-2.5 py-1.5 text-right shadow-md backdrop-blur-md transition-all duration-200 sm:max-w-[215px] sm:px-3 sm:py-2 ${
          mood === 'danger'
            ? 'border-rose-400 bg-rose-950/95 text-rose-100'
            : feverActive || mood === 'tier'
            ? 'border-amber-300 bg-piggie-950/95 text-rosegold-champagne'
            : 'border-piggie-200 bg-white/95 text-piggie-950'
        }`}
      >
        <p className="text-[10.5px] font-extrabold leading-tight sm:text-xs">
          {message}
        </p>
      </div>

      {/* Ornate Pretty Piggie Doll Medallion */}
      <div className="relative shrink-0">
        <div
          key={`doll-${pulseKey}`}
          className={`relative h-12 w-12 overflow-hidden rounded-full border-2 bg-piggie-50 transition-transform duration-200 sm:h-16 sm:w-16 ${ringClass} ${bounceClass}`}
        >
          <img
            src="/brand/makeover-studio/master-pretty-piggie-reference.png"
            alt="Pretty Piggie Glam Doll Mascot"
            className="h-full w-full object-cover"
          />
        </div>
        {(feverActive || mood === 'combo' || mood === 'tier') && (
          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-piggie-500 text-piggie-950 shadow">
            <Sparkles className="h-3 w-3" />
          </span>
        )}
      </div>
    </div>
  );
}
