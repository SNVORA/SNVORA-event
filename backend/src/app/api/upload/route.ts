import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/db/supabase-client";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
]);

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach an image file." },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, and WebP images are allowed." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be under 5 MB." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const fileName = `portfolio-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;

    // If Supabase Storage is configured, upload there first
    const supabase = getSupabaseAdmin();
    if (supabase) {
      const { error } = await supabase.storage
        .from("provider-portfolios")
        .upload(fileName, buffer, {
          contentType: file.type,
          upsert: false,
        });

      if (!error) {
        const { data } = supabase.storage
          .from("provider-portfolios")
          .getPublicUrl(fileName);
        return NextResponse.json({ url: data.publicUrl, storage: "supabase" });
      }
    }

    // Local persistent fallback in public/uploads/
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
    console.error("Upload error:", err);
    return NextResponse.json(
      { error: "Image upload failed. Please try again." },
      { status: 500 }
    );
  }
}
