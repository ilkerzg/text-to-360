"use client";

import { X } from "lucide-react";

type Props = { open: boolean; onClose: () => void };

export function HelpPanel({ open, onClose }: Props) {
  if (!open) return null;
  return (
    <aside className="pointer-events-auto absolute left-20 top-24 z-30 w-[360px] max-w-[calc(100vw-120px)] fade-in">
      <div className="lg-dark rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-wide text-white/90">
            How it works
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 text-[13px] leading-relaxed text-white/75">
          <p>
            Type any scene and press{" "}
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[11px]">
              Enter
            </kbd>
            . The app prepends a 360° equirectangular scaffold to your prompt
            and sends it to{" "}
            <code className="rounded bg-white/10 px-1 py-0.5 text-[11px]">
              openai/gpt-image-2
            </code>
            .
          </p>
          <p>
            Attach a reference image to run{" "}
            <code className="rounded bg-white/10 px-1 py-0.5 text-[11px]">
              openai/gpt-image-2/edit
            </code>{" "}
            and convert it into a panoramic sphere.
          </p>
          <p>
            Drag inside the canvas to look around. Scroll to zoom. Every result
            lands in History.
          </p>
        </div>
      </div>
    </aside>
  );
}
