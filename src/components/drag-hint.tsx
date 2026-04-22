"use client";

import { Hand } from "lucide-react";

export function DragHint({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <div className="pointer-events-none absolute left-1/2 top-[18%] z-20 flex -translate-x-1/2 flex-col items-center gap-3 text-white/90 fade-in">
      <span className="lg-pill rounded-full px-5 py-2 text-sm font-medium tracking-wide">
        Drag to explore 360°
      </span>
      <Hand className="h-6 w-6 text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]" />
    </div>
  );
}
