/** Company pictures are made small in the browser and kept in the company's own record (no separate file store). */
export const PICTURE_SIDE = 320;
export const PICTURE_MAX_FILE = 20 * 1024 * 1024;
/** a picture stored in the record may be at most this many characters (about 90 KB) */
export const PICTURE_MAX_TEXT = 120_000;

/** The size that fits in the square, keeping the shape; small pictures stay as they are. */
export function fitPicture(w: number, h: number, side = PICTURE_SIDE) {
  if (!w || !h) return { w: side, h: side };
  const k = Math.min(1, side / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** Empty, an uploaded picture, or a secure web address. */
export const pictureOk = (v: unknown) =>
  !v ||
  /^https:\/\/\S+$/i.test(String(v)) ||
  (/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(String(v)) &&
    String(v).length <= PICTURE_MAX_TEXT);
export const PICTURE_ERROR = "Upload a picture, or enter an address that starts with https://";

/** Long picture text has no place in the audit log. */
export const withoutPicture = <T>(row: T): T => {
  const r = row as { logo_url?: unknown } | null | undefined;
  return r && typeof r === "object" && String(r.logo_url ?? "").startsWith("data:")
    ? ({ ...r, logo_url: "(uploaded picture)" } as T)
    : row;
};

export async function shrinkPicture(file: File): Promise<string> {
  if (!file.size) throw new Error("The file is empty.");
  if (file.size > PICTURE_MAX_FILE) throw new Error("The picture is larger than 20 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((done, fail) => {
      img.onload = () => done();
      img.onerror = () =>
        fail(new Error("This file can't be opened as a picture. Use JPG, PNG or WebP."));
      img.src = url;
    });
    // smaller steps for the rare picture that stays too heavy
    for (const side of [PICTURE_SIDE, 200, 120]) {
      const { w, h } = fitPicture(img.naturalWidth, img.naturalHeight, side);
      const draw = (paper?: string) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const g = c.getContext("2d")!;
        if (paper) {
          g.fillStyle = paper;
          g.fillRect(0, 0, w, h);
        }
        g.imageSmoothingQuality = "high";
        g.drawImage(img, 0, 0, w, h);
        return c;
      };
      // WebP keeps transparency; browsers that can't write it give PNG instead
      const first = draw().toDataURL("image/webp", 0.88);
      if (first.length <= PICTURE_MAX_TEXT) return first;
      const jpeg = draw("#ffffff").toDataURL("image/jpeg", 0.85);
      if (jpeg.length <= PICTURE_MAX_TEXT) return jpeg;
    }
    throw new Error("The picture could not be made small enough.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
