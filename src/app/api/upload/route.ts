import { NextResponse } from "next/server";
import { fal } from "@fal-ai/client";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const userKey = req.headers.get("x-fal-user-key")?.trim();
  if (!userKey) {
    return NextResponse.json(
      { error: "Please add your fal API key via Sign in." },
      { status: 401 }
    );
  }

  fal.config({ credentials: userKey });

  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }
    const url = await fal.storage.upload(file);
    return NextResponse.json({ url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
