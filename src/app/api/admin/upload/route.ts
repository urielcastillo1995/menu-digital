import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { resolveRestaurantId } from "@/lib/data";

export const runtime = "nodejs";

const MAX_BYTES = 50 * 1024 * 1024; // 50 MB
const ALLOWED = [
  "image/png", "image/jpeg", "image/webp", "image/gif",
  "video/mp4", "video/webm",
];

// Uploads a photo/video to Supabase Storage and returns its public URL.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.restaurantId === null) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "storage_unavailable", detail: "Supabase no está configurado para subir archivos." },
      { status: 400 }
    );
  }

  const form = await req.formData();
  const file = form.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "no_file" }, { status: 400 });
  if (!ALLOWED.includes(file.type)) {
    return NextResponse.json({ error: "bad_type", detail: file.type }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "too_large", detail: `${(file.size / 1e6).toFixed(1)} MB` }, { status: 400 });
  }

  const restaurantId = (await resolveRestaurantId(session)) ?? session.restaurantId;
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${restaurantId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error } = await admin.storage.from("media").upload(path, buffer, {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    return NextResponse.json({ error: "upload_failed", detail: error.message }, { status: 500 });
  }

  const { data } = admin.storage.from("media").getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl, kind: file.type.startsWith("video") ? "video" : "image" });
}
