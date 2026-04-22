"use client";

import { useEffect, useRef, useState } from "react";
import {
  ImageIcon,
  Send,
  X,
  Loader2,
  KeyRound,
  Plus,
} from "lucide-react";
import { getUserKey } from "@/lib/user-key";

type Props = {
  busy: boolean;
  hasKey: boolean;
  onRequestKey: () => void;
  onGenerate: (prompt: string, imageUrls: string[]) => void;
};

const MAX_CHARS = 1000;
const MAX_REFERENCE_IMAGES = 9;

export function PromptBar({ busy, hasKey, onRequestKey, onGenerate }: Props) {
  const [value, setValue] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const taRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
  }, [value]);

  const hasImages = imageUrls.length > 0;
  const roomLeft = MAX_REFERENCE_IMAGES - imageUrls.length;

  const canSubmit =
    !busy &&
    !uploading &&
    hasKey &&
    (hasImages || value.trim().length > 0);

  const submit = () => {
    if (!hasKey) {
      onRequestKey();
      return;
    }
    if (!canSubmit) return;
    onGenerate(value.trim(), imageUrls);
  };

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const key = getUserKey();
    if (!key) {
      onRequestKey();
      return;
    }
    setUploadError(null);
    setUploading(true);
    const accepted = files.slice(0, roomLeft);
    try {
      const uploaded: string[] = [];
      for (const file of accepted) {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/upload", {
          method: "POST",
          headers: { "x-fal-user-key": key },
          body: form,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Upload failed");
        uploaded.push(data.url);
      }
      setImageUrls((prev) =>
        [...prev, ...uploaded].slice(0, MAX_REFERENCE_IMAGES)
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (idx: number) => {
    setImageUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="pointer-events-auto absolute bottom-8 left-1/2 z-30 w-[min(920px,calc(100vw-48px))] -translate-x-1/2">
      <div className="lg-dark rounded-[26px] px-5 pt-4 pb-3">
        {hasImages && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {imageUrls.map((url, idx) => (
              <div
                key={url + idx}
                className="relative h-14 w-14 overflow-hidden rounded-xl border border-white/15 shadow-[0_4px_10px_-4px_rgba(0,0,0,0.6)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Reference ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-black"
                  aria-label={`Remove reference ${idx + 1}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            {roomLeft > 0 && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex h-14 w-14 items-center justify-center rounded-xl border border-dashed border-white/25 text-white/70 transition hover:border-white/50 hover:bg-white/5"
                aria-label="Add reference images"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 spin-slow" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
              </button>
            )}
            <div className="ml-2 text-xs text-white/60">
              {imageUrls.length} / {MAX_REFERENCE_IMAGES} references
            </div>
          </div>
        )}

        {!hasKey && (
          <button
            type="button"
            onClick={onRequestKey}
            className="mb-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs text-white/80 transition hover:border-white/30 hover:bg-white/10"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Add your fal API key to start generating
          </button>
        )}

        <textarea
          ref={taRef}
          value={value}
          onChange={(e) => setValue(e.target.value.slice(0, MAX_CHARS))}
          onKeyDown={onKeyDown}
          placeholder={
            hasImages
              ? "Reference images attached."
              : hasKey
                ? "Describe the scene you want to generate..."
                : "Sign in with your fal key, then describe a scene…"
          }
          disabled={hasImages}
          rows={1}
          className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-white outline-none placeholder:text-white/55 disabled:opacity-60"
          style={{ minHeight: 28 }}
        />

        <div className="mt-2 flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            onChange={onFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              if (!hasKey) {
                onRequestKey();
                return;
              }
              if (roomLeft <= 0) return;
              fileRef.current?.click();
            }}
            disabled={uploading || roomLeft <= 0}
            title={
              roomLeft > 0
                ? `Attach reference image (${roomLeft} slot${roomLeft === 1 ? "" : "s"} left)`
                : "Maximum 9 reference images reached"
            }
            className="flex h-9 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 text-sm text-white/85 transition hover:border-white/35 hover:bg-white/[0.12]"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 spin-slow" />
            ) : (
              <ImageIcon className="h-4 w-4" />
            )}
            {hasImages ? "Add more" : "Reference"}
          </button>

          <div className="ml-auto mr-1 text-xs tabular-nums text-white/55">
            {hasImages
              ? `${imageUrls.length} / ${MAX_REFERENCE_IMAGES}`
              : `${value.length} / ${MAX_CHARS}`}
          </div>

          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="lg-solid flex h-9 w-9 items-center justify-center rounded-full transition hover:brightness-95 disabled:opacity-40"
            aria-label="Generate"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 spin-slow" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </div>

        {uploadError && (
          <div className="mt-2 text-xs text-red-300">{uploadError}</div>
        )}
      </div>
    </div>
  );
}
