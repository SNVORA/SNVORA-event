import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/db/supabase-client";
import { getRequestId, logApiError } from "@/lib/logger";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/rate-limit";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function detectImageType(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }

  return null;
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const requestId = getRequestId(request);
  const session = await getSessionPayload();
  const ip = getClientIp(request);
  // Allow authenticated providers/admins higher quota; tighter limit for pre-signup onboarding
  const rate = session
    ? await checkRateLimit(`upload:usr:${session.userId}`, 30, 15 * 60 * 1000)
    : await checkRateLimit(`upload:anon:${ip}`, 10, 15 * 60 * 1000);

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many uploads. Please wait a few minutes before uploading more." },
      { status: 429 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach an image file." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const detected = detectImageType(buffer);

    if (!detected) {
      return NextResponse.json(
        { error: "Invalid image file. Only genuine JPG, PNG, and WebP images are allowed." },
        { status: 400 }
      );
    }

    const fileName = `portfolio-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${detected.ext}`;

    const supabase = getSupabaseAdmin();
    if (supabase) {
      const { error } = await supabase.storage
        .from("provider-portfolios")
        .upload(fileName, buffer, {
          contentType: detected.mime,
          upsert: false,
        });

      if (error) {
        logApiError("/api/upload", error, {
          requestId,
          userId: session?.userId,
          detail: "Supabase storage upload failed",
        });
        if (process.env.NODE_ENV === "production") {
          return NextResponse.json(
            { error: "Cloud image upload failed. Please try again." },
            { status: 502 }
          );
        }
      } else {
        const { data } = supabase.storage
          .from("provider-portfolios")
          .getPublicUrl(fileName);
        return NextResponse.json({ url: data.publicUrl, storage: "supabase" });
      }
    } else if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Storage service unavailable in production." },
        { status: 500 }
      );
    }

    // Local development fallback only
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    fs.writeFileSync(path.join(uploadDir, fileName), buffer);

    return NextResponse.json({
      url: `/api/uploads/${fileName}`,
      storage: "local",
    });
  } catch (err) {
    logApiError("/api/upload", err, { requestId, userId: session?.userId });
    return NextResponse.json(
      { error: "Image upload failed. Please try again." },
      { status: 500 }
    );
  }
}
