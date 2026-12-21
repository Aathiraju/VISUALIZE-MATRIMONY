// Device permissions behind the Menu's privacy settings:
//   photo    -> camera + microphone (profile photos and the intro video)
//   location -> the device location
// Uses the browser's own permission prompt; nothing is recorded or sent.

export type Device = "camera" | "location";
/** "dismissed": the prompt was closed without an answer (it can be asked again). */
export type DeviceState = "granted" | "denied" | "prompt" | "dismissed" | "unsupported";

function supported(d: Device): boolean {
  if (typeof navigator === "undefined") return false;
  return d === "location" ? "geolocation" in navigator : !!navigator.mediaDevices?.getUserMedia;
}

const NAMES: Record<Device, string[]> = { location: ["geolocation"], camera: ["camera", "microphone"] };

async function statuses(d: Device): Promise<PermissionStatus[]> {
  const out: PermissionStatus[] = [];
  for (const name of NAMES[d]) {
    try {
      const s = await navigator.permissions?.query({ name: name as PermissionName });
      if (s) out.push(s);
    } catch {
      // e.g. Firefox / Safari can't query the camera
    }
  }
  return out;
}

/** Several permissions read as one: blocked if any is, allowed only if all are. */
function combine(list: PermissionStatus[]): DeviceState {
  if (!list.length) return "prompt"; // no Permissions API: unknown until asked
  if (list.some((s) => s.state === "denied")) return "denied";
  if (list.every((s) => s.state === "granted")) return "granted";
  return "prompt";
}

/** Current state without asking. */
export async function queryDevice(d: Device): Promise<DeviceState> {
  if (!supported(d)) return "unsupported";
  return combine(await statuses(d));
}

/** Calls `onChange` when the user changes the permission in browser settings. */
export function watchDevice(d: Device, onChange: (s: DeviceState) => void): () => void {
  let list: PermissionStatus[] = [];
  let live = true;
  const handler = () => onChange(combine(list));
  void statuses(d).then((l) => {
    if (!live) return;
    list = l;
    l.forEach((s) => s.addEventListener("change", handler));
  });
  return () => {
    live = false;
    list.forEach((s) => s.removeEventListener("change", handler));
  };
}

/** Shows the browser's permission prompt and reports the answer. */
export async function requestDevice(d: Device): Promise<DeviceState> {
  if (!supported(d)) return "unsupported";
  let result: DeviceState;
  if (d === "location") {
    result = await new Promise<DeviceState>((resolve) =>
      navigator.geolocation.getCurrentPosition(
        () => resolve("granted"),
        // 1 = permission denied; 2/3 (no fix, timeout) still mean it was allowed
        (err) => resolve(err.code === 1 ? "denied" : "granted"),
        { timeout: 15000, maximumAge: 10 * 60 * 1000 },
      ),
    );
  } else {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      stream.getTracks().forEach((t) => t.stop()); // only asking, not recording
      result = "granted";
    } catch (e) {
      const name = (e as DOMException)?.name;
      result = name === "NotFoundError" || name === "OverconstrainedError" ? "unsupported" : "denied";
    }
  }
  // A closed prompt also fails as "denied"; the permission itself is still "prompt".
  if (result === "denied" && (await queryDevice(d)) === "prompt") return "dismissed";
  return result;
}
