"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PanoramaViewer } from "@/components/panorama-viewer";
import { Sidebar } from "@/components/sidebar";
import { TopBar } from "@/components/top-bar";
import { DragHint } from "@/components/drag-hint";
import { PromptBar } from "@/components/prompt-bar";
import { HistoryPanel, type HistoryEntry } from "@/components/history-panel";
import { HelpPanel } from "@/components/help-panel";
import { SettingsDialog } from "@/components/settings-dialog";
import { getUserKey, hasUserKey, subscribeUserKey } from "@/lib/user-key";
import { Sparkles } from "lucide-react";

const DEFAULT_PANO =
  "https://threejs.org/examples/textures/2294472375_24a3b8ef46_o.jpg";

type PanelId = "gallery" | "history" | "help" | null;

function formatElapsed(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function Page() {
  const [currentUrl, setCurrentUrl] = useState<string>(DEFAULT_PANO);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<PanelId>(null);
  const [hideHint, setHideHint] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [keyPresent, setKeyPresent] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startRef = useRef<number>(0);

  useEffect(() => {
    setKeyPresent(hasUserKey());
    return subscribeUserKey(setKeyPresent);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setHideHint(true), 5000);
    return () => clearTimeout(t);
  }, [currentUrl]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("t360-history");
      if (raw) setHistory(JSON.parse(raw) as HistoryEntry[]);
    } catch {
      /* noop */
    }
  }, []);

  // Tick elapsed timer while generating.
  useEffect(() => {
    if (!busy) return;
    startRef.current = Date.now();
    setElapsedMs(0);
    const id = setInterval(() => {
      setElapsedMs(Date.now() - startRef.current);
    }, 250);
    return () => clearInterval(id);
  }, [busy]);

  const saveHistory = useCallback((next: HistoryEntry[]) => {
    setHistory(next);
    try {
      localStorage.setItem("t360-history", JSON.stringify(next.slice(0, 50)));
    } catch {
      /* noop */
    }
  }, []);

  const handleGenerate = useCallback(
    async (prompt: string, imageUrls: string[]) => {
      const key = getUserKey();
      if (!key) {
        setSettingsOpen(true);
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-fal-user-key": key,
          },
          body: JSON.stringify({ prompt, imageUrls }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Generation failed");

        const entry: HistoryEntry = {
          id: crypto.randomUUID(),
          url: data.url,
          prompt: imageUrls.length > 0 ? "(image-to-360)" : prompt,
          mode:
            data.mode ??
            (imageUrls.length > 0 ? "image-to-360" : "text-to-360"),
          createdAt: Date.now(),
        };
        saveHistory([entry, ...history]);
        setCurrentUrl(data.url);
        setHideHint(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Generation failed");
      } finally {
        setBusy(false);
      }
    },
    [history, saveHistory]
  );

  const onSidebar = useCallback(
    (id: "new" | "gallery" | "history" | "help") => {
      if (id === "new") {
        setCurrentUrl(DEFAULT_PANO);
        setActivePanel(null);
        return;
      }
      setActivePanel((p) => (p === id ? null : id));
    },
    []
  );

  const galleryEntries = useMemo(() => history.slice(0, 24), [history]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-black">
      <PanoramaViewer imageUrl={currentUrl} loading={busy} />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-64 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

      <TopBar onSignIn={() => setSettingsOpen(true)} />
      <Sidebar active={activePanel} onSelect={onSidebar} />

      <DragHint visible={!hideHint && !busy && activePanel === null} />

      {busy && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="lg-pill breathe flex items-center gap-3 rounded-full px-6 py-2.5 text-sm font-medium text-white">
            <Sparkles className="h-4 w-4" />
            <span>Rendering 360°</span>
            <span className="tabular-nums text-white/70">
              {formatElapsed(elapsedMs)}
            </span>
          </div>
        </div>
      )}

      {error && (
        <div className="pointer-events-auto absolute left-1/2 top-24 z-40 -translate-x-1/2 rounded-full bg-red-500/90 px-4 py-2 text-sm text-white shadow-lg">
          {error}
          <button
            className="ml-3 underline"
            type="button"
            onClick={() => setError(null)}
          >
            dismiss
          </button>
        </div>
      )}

      <HistoryPanel
        open={activePanel === "history"}
        title="History"
        entries={history}
        emptyLabel="Nothing yet. Generate your first 360°."
        onSelect={(e) => {
          setCurrentUrl(e.url);
          setActivePanel(null);
        }}
        onClose={() => setActivePanel(null)}
      />

      <HistoryPanel
        open={activePanel === "gallery"}
        title="Gallery"
        entries={galleryEntries}
        emptyLabel="Your gallery fills up as you generate scenes."
        onSelect={(e) => {
          setCurrentUrl(e.url);
          setActivePanel(null);
        }}
        onClose={() => setActivePanel(null)}
      />

      <HelpPanel
        open={activePanel === "help"}
        onClose={() => setActivePanel(null)}
      />

      <PromptBar
        busy={busy}
        hasKey={keyPresent}
        onRequestKey={() => setSettingsOpen(true)}
        onGenerate={handleGenerate}
      />

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <footer className="pointer-events-none absolute inset-x-0 bottom-1 z-20 flex justify-center px-5 text-[11px] text-white/50">
        <span>Powered by fal.ai</span>
      </footer>
    </main>
  );
}
