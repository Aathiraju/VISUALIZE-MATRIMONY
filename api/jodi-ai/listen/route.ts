import { sarvamListen } from "@/lib/sarvam";

// POST multipart { file: WAV } -> { transcript }
export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) {
      return Response.json({ error: "audio file is required" }, { status: 400 });
    }
    const transcript = await sarvamListen(file);
    return Response.json({ transcript });
  } catch (e) {
    console.error(e);
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
