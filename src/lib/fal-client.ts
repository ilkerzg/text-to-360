"use client";

import { fal } from "@fal-ai/client";
import { getUserKey } from "./user-key";
import { buildPanoramaPrompt, IMAGE_TO_360_PROMPT } from "./prompt";

const TEXT_ENDPOINT = "openai/gpt-image-2";
const EDIT_ENDPOINT = "openai/gpt-image-2/edit";
const SIZE = { width: 3840, height: 1920 } as const;

export class MissingKeyError extends Error {
  constructor() {
    super("Please add your fal API key via Sign in.");
    this.name = "MissingKeyError";
  }
}

function configureWithUserKey(): void {
  const key = getUserKey();
  if (!key) throw new MissingKeyError();
  fal.config({ credentials: key });
}

export type GenerateResult = {
  url: string;
  mode: "text-to-360" | "image-to-360";
};

type ImageOutput = { images?: Array<{ url?: string }> };

export async function generatePanorama(params: {
  prompt: string;
  imageUrls: string[];
  quality?: "low" | "medium" | "high";
}): Promise<GenerateResult> {
  configureWithUserKey();

  const { prompt, imageUrls } = params;
  const quality = params.quality ?? "high";

  if (imageUrls.length > 0) {
    const result = await fal.subscribe(EDIT_ENDPOINT, {
      input: {
        prompt: IMAGE_TO_360_PROMPT,
        image_urls: imageUrls.slice(0, 9),
        image_size: SIZE,
        quality,
        num_images: 1,
        output_format: "png",
      },
      logs: false,
    });
    const data = result.data as ImageOutput;
    const url = data.images?.[0]?.url;
    if (!url) throw new Error("Model returned no image.");
    return { url, mode: "image-to-360" };
  }

  const result = await fal.subscribe(TEXT_ENDPOINT, {
    input: {
      prompt: buildPanoramaPrompt(prompt),
      image_size: SIZE,
      quality,
      num_images: 1,
      output_format: "png",
    },
    logs: false,
  });
  const data = result.data as ImageOutput;
  const url = data.images?.[0]?.url;
  if (!url) throw new Error("Model returned no image.");
  return { url, mode: "text-to-360" };
}

export async function uploadReference(file: File): Promise<string> {
  configureWithUserKey();
  return fal.storage.upload(file);
}
