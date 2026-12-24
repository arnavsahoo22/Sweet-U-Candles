import { readFile } from "node:fs/promises";
import path from "node:path";
import { demoUploadDirectory, localDemoEnabled } from "@/lib/demo/config";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

/** Serves admin-uploaded product photos from data/uploads. Only server-generated names are accepted. */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const match = /^([a-f0-9]{24})\.(png|jpg|webp)$/.exec(file);
  if (!match) return new Response("Not found", { status: 404 });
  try {
    const directory = localDemoEnabled() ? demoUploadDirectory : path.join(process.cwd(), "data", "uploads");
    const bytes = await readFile(path.join(directory, file));
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": TYPES[match[2]], "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
