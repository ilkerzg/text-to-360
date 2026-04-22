"use client";

import { X } from "lucide-react";

export type HistoryEntry = {
  id: string;
  url: string;
  prompt: string;
  mode: "text-to-360" | "image-to-360";
  createdAt: number;
};

type Props = {
  open: boolean;
  title: string;
  entries: HistoryEntry[];
  emptyLabel: string;
  onSelect: (entry: HistoryEntry) => void;
  onClose: () => void;
};

export function HistoryPanel({
  open,
  title,
  entries,
  emptyLabel,
  onSelect,
  onClose,
}: Props) {
  if (!open) return null;
  return (
    <aside className="pointer-events-auto absolute left-20 top-24 z-30 w-[320px] max-w-[calc(100vw-120px)] fade-in">
      <div className="lg-dark rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-wide text-white/90">
            {title}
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

        {entries.length === 0 ? (
          <div className="py-6 text-center text-xs text-white/55">
            {emptyLabel}
          </div>
        ) : (
          <ul className="grid max-h-[60vh] grid-cols-2 gap-2 overflow-y-auto pr-1">
            {entries.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => onSelect(e)}
                  className="group relative block w-full overflow-hidden rounded-lg border border-white/10 bg-black/40"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={e.url}
                    alt={e.prompt}
                    className="h-20 w-full object-cover transition group-hover:opacity-80"
                  />
                  <div className="truncate px-2 py-1 text-left text-[10px] text-white/70">
                    {e.prompt || "Untitled"}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
