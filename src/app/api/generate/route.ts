import { NextResponse } from "next/server";
import { fal } from "@fal-ai/client";
import { buildPanoramaPrompt, IMAGE_TO_360_PROMPT } from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 300;

type GenerateBody = {
  prompt?: string;
  imageUrls?: string[];
  quality?: "low" | "medium" | "high";
};

const TEXT_ENDPOINT = "openai/gpt-image-2";
const EDIT_ENDPOINT = "openai/gpt-image-2/edit";
const MAX_REFERENCE_IMAGES = 9;
const SIZE = { width: 3840, height: 1920 } as const;

export async function POST(req: Request) {
  const userKey = req.headers.get("x-fal-user-key")?.trim();
  if (!userKey) {
    return NextResponse.json(
      { error: "Please add your fal API key via Sign in." },
      { status: 401 }
    );
  }

  let body: GenerateBody;
  try {
    body = (await req.json()) as GenerateBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const userPrompt = (body.prompt ?? "").trim();
  const imageUrls = (body.imageUrls ?? [])
    .filter((u) => typeof u === "string" && u.trim().length > 0)
    .slice(0, MAX_REFERENCE_IMAGES);
  const quality = body.quality ?? "high";

  if (imageUrls.length === 0 && !userPrompt) {
    return NextResponse.json(
      { error: "Provide a prompt or at least one reference image." },
      { status: 400 }
    );
  }

  fal.config({ credentials: userKey });

  try {
    let resultUrl: string | undefined;
    let mode: "text-to-360" | "image-to-360";

    if (imageUrls.length > 0) {
      mode = "image-to-360";
      const result = await fal.subscribe(EDIT_ENDPOINT, {
        input: {
          prompt: IMAGE_TO_360_PROMPT,
          image_urls: imageUrls,
          image_size: SIZE,
          quality,
          num_images: 1,
          output_format: "png",
        },
        logs: false,
      });
      const data = result.data as { images?: Array<{ url?: string }> };
      resultUrl = data.images?.[0]?.url;
    } else {
      mode = "text-to-360";
      const result = await fal.subscribe(TEXT_ENDPOINT, {
        input: {
          prompt: buildPanoramaPrompt(userPrompt),
          image_size: SIZE,
          quality,
          num_images: 1,
          output_format: "png",
        },
        logs: false,
      });
      const data = result.data as { images?: Array<{ url?: string }> };
      resultUrl = data.images?.[0]?.url;
    }

    if (!resultUrl) {
      return NextResponse.json(
        { error: "Model returned no image." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      url: resultUrl,
      prompt: userPrompt,
      mode,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Generation failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
