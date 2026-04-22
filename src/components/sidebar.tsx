"use client";

import { Plus, ImageIcon, History, HelpCircle } from "lucide-react";

type Item = {
  id: "new" | "gallery" | "history" | "help";
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const ITEMS: Item[] = [
  { id: "new", label: "New", icon: Plus },
  { id: "gallery", label: "Gallery", icon: ImageIcon },
  { id: "history", label: "History", icon: History },
  { id: "help", label: "Help", icon: HelpCircle },
];

type Props = {
  active: Item["id"] | null;
  onSelect: (id: Item["id"]) => void;
};

export function Sidebar({ active, onSelect }: Props) {
  return (
    <nav className="pointer-events-auto absolute left-5 top-28 z-30 flex flex-col gap-6 text-white/90">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = active === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className="group flex flex-col items-center gap-1.5 text-[11px] font-medium tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]"
          >
            <span
              className={`lg-pill flex h-10 w-10 items-center justify-center rounded-full transition duration-300 ${
                isActive
                  ? "ring-2 ring-white/40 brightness-110"
                  : "group-hover:brightness-110"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <span className="opacity-90 group-hover:opacity-100">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
