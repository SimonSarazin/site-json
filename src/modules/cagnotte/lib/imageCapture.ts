/**
 * Captures d'une action, comme la fiche compact legacy : images png, jpeg, webp ou gif, réduites
 * au-delà de 1920 px de large ou de 1,5 Mo, et réencodées hors png/jpeg/webp (WebP 0,9, sinon JPEG
 * sur fond blanc).
 */
import type { ActionCaptureInput } from "@communecter/cocolight-api-client";

export const CAPTURE_ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
export const CAPTURE_MAX_WIDTH = 1920;
export const CAPTURE_KEEP_BYTES = 1.5 * 1024 * 1024;
const KEPT_TYPES: readonly string[] = ["image/png", "image/jpeg", "image/webp"];

export function isCaptureType(type: string): boolean {
  return (CAPTURE_ACCEPTED_TYPES as readonly string[]).includes(type);
}

/** Images acceptées d'une liste de fichiers (collage, dépôt, sélection). */
export function captureFiles(files: Iterable<File> | ArrayLike<File> | null | undefined): File[] {
  return files ? Array.from(files).filter((file) => isCaptureType(file.type)) : [];
}

/** À réencoder : trop large, trop lourde, ou dans un format à convertir (gif). */
export function needsReencode(file: { type: string; size: number }, width: number): boolean {
  return width > CAPTURE_MAX_WIDTH || file.size > CAPTURE_KEEP_BYTES || !KEPT_TYPES.includes(file.type);
}

/** Dimensions ramenées à `CAPTURE_MAX_WIDTH` de large au plus, proportions gardées. */
export function fitWidth(width: number, height: number): { width: number; height: number } {
  if (width <= CAPTURE_MAX_WIDTH) return { width, height };
  return { width: CAPTURE_MAX_WIDTH, height: Math.round((height * CAPTURE_MAX_WIDTH) / width) };
}

/** Le nom avec l'extension du format envoyé (le serveur garde une extension cohérente). */
export function withExtension(name: string, extension: string): string {
  const base = name.replace(/\.[^./\\]*$/, "") || "capture";
  return `${base}.${extension}`;
}

/** Adresse d'une capture : le serveur rend un chemin relatif à lui (`/upload/…`). */
export function captureUrl(path: string, backendBase: string): string {
  try {
    return new URL(path, backendBase).href;
  } catch {
    return path;
  }
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Lecture de l'image impossible"));
    reader.readAsDataURL(blob);
  });
}

function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.9));
}

/** JPEG sur fond blanc : sans canal alpha, la transparence deviendrait noire. */
function encodeOpaqueJpeg(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D | null): Promise<Blob | null> {
  if (context) {
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  return encode(canvas, "image/jpeg");
}

/** Image prête à l'envoi : telle quelle si elle convient, sinon réduite et réencodée. */
export async function prepareCapture(file: File): Promise<ActionCaptureInput> {
  const bitmap = await createImageBitmap(file);
  try {
    if (!needsReencode(file, bitmap.width)) return { dataUrl: await readAsDataUrl(file), name: file.name };
    const size = fitWidth(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    context?.drawImage(bitmap, 0, 0, size.width, size.height);
    // Un navigateur qui n'encode pas le WebP rend du PNG : on passe alors au JPEG.
    const webp = await encode(canvas, "image/webp");
    const blob = webp?.type === "image/webp" ? webp : await encodeOpaqueJpeg(canvas, context);
    if (!blob) throw new Error("Encodage de l'image impossible");
    return { dataUrl: await readAsDataUrl(blob), name: withExtension(file.name, blob.type === "image/webp" ? "webp" : "jpg") };
  } finally {
    bitmap.close();
  }
}
