import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Building2, Trash2, Upload } from "@/lib/icons";
import { shrinkPicture } from "@/lib/picture";
import type { Company } from "@/lib/types";
import { cn } from "@/lib/utils";

type Pictured = { logo_url?: unknown; color?: unknown; [k: string]: unknown } | Company;

/** A hidden file box: `open()` asks for a picture, `onPick` gets it already made small. */
function usePick(onPick: (picture: string) => void | Promise<unknown>) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const input = (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      className="hidden"
      tabIndex={-1}
      aria-hidden
      onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        setBusy(true);
        try {
          await onPick(await shrinkPicture(f));
        } catch (x) {
          toast.error(x instanceof Error ? x.message : "Could not read the picture.");
        } finally {
          setBusy(false);
        }
      }}
    />
  );
  return { input, busy, open: () => ref.current?.click() };
}

/** The company's picture, or an icon in its colour when it has none (or a web address that doesn't load). */
export function CompanyMark({ c, className = "size-8" }: { c: Pictured; className?: string }) {
  const src = c.logo_url ? String(c.logo_url) : "";
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [src]);
  return src && !bad ? (
    <img
      src={src}
      alt=""
      onError={() => setBad(true)}
      className={cn("shrink-0 rounded-md bg-white object-contain", className)}
    />
  ) : (
    <span
      className={cn("grid shrink-0 place-items-center rounded-md text-white", className)}
      style={{ backgroundColor: String(c.color || "#344b68") }}
    >
      <Building2 className="size-1/2" />
    </span>
  );
}

/** The same picture as a button: click it to upload or change. */
export function CompanyMarkUpload({
  c,
  name,
  onPick,
}: {
  c: Pictured;
  name: string;
  onPick: (picture: string) => Promise<unknown>;
}) {
  const pick = usePick(onPick);
  const label = `${c.logo_url ? "Change" : "Upload"} picture of ${name}`;
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        disabled={pick.busy}
        onClick={pick.open}
        className="group relative shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <CompanyMark c={c} className={cn("size-11", pick.busy && "opacity-40")} />
        <span
          className={cn(
            "absolute -bottom-1 -right-1 grid size-[18px] place-items-center rounded-full border bg-background text-navy shadow-sm",
            !!c.logo_url && "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
          )}
        >
          <Upload className="size-2.5" />
        </span>
      </button>
      {pick.input}
    </>
  );
}

/** Form field: upload, change or remove the picture, or give a web address instead. */
export function PictureField({
  id,
  label,
  value,
  color,
  onChange,
}: {
  id: string;
  label: string;
  value: unknown;
  color?: unknown;
  onChange: (v: string | null) => void;
}) {
  const pick = usePick(onChange);
  const s = value ? String(value) : "";
  const uploaded = s.startsWith("data:");
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
      <CompanyMark c={{ logo_url: s, color }} className="size-16" />
      <div className="min-w-0 flex-1 basis-56 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="max-md:min-h-11"
            disabled={pick.busy}
            onClick={pick.open}
          >
            <Upload />
            {pick.busy ? "Preparing…" : s ? "Change picture" : "Upload picture"}
          </Button>
          {s && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-st-red max-md:min-h-11"
              onClick={() => onChange(null)}
            >
              <Trash2 />
              Remove picture
            </Button>
          )}
        </div>
        {uploaded ? (
          <p id={id} className="meta">
            Made small automatically. Press Save to keep it.
          </p>
        ) : (
          <Input
            id={id}
            aria-label={`${label}: web address`}
            placeholder="or a web address: https://…"
            value={s}
            onChange={(e) => onChange(e.target.value)}
            className="max-md:min-h-11"
          />
        )}
      </div>
      {pick.input}
    </div>
  );
}
