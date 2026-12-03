"use client";

import { FileText, LoaderCircle, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { ACCEPT } from "@/lib/files";

interface DropZoneProps {
  step: number;
  title: string;
  hint: string;
  fileName: string | null;
  /** Progress message while a scan runs on this zone. */
  busy: string | null;
  disabled?: boolean;
  disabledHint?: string;
  sampleLabel: string;
  onFile: (file: File) => void;
  onSample: () => void;
}

export function DropZone(props: DropZoneProps) {
  const { step, title, hint, fileName, busy, disabled, disabledHint, sampleLabel, onFile, onSample } = props;
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const locked = disabled || Boolean(busy);

  return (
    <div
      onDragOver={(event) => {
        if (locked) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const file = event.dataTransfer.files[0];
        if (file && !locked) onFile(file);
      }}
      className={`relative flex min-h-44 flex-col rounded-md border-2 border-dashed p-5 transition-colors ${
        over ? "border-accent bg-accent/8" : "border-line bg-surface"
      } ${disabled ? "opacity-55" : ""}`}
    >
      <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted uppercase">
        <span className="flex size-5 items-center justify-center rounded-full bg-ink text-[11px] text-bg">{step}</span>
        {title}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-4 text-center">
        {busy ? (
          <>
            <LoaderCircle className="size-6 animate-spin text-accent" />
            <p className="text-sm font-medium" aria-live="polite">
              {busy}
            </p>
          </>
        ) : fileName ? (
          <>
            <FileText className="size-6 text-accent" />
            <p className="max-w-full truncate text-sm font-medium">{fileName}</p>
            <p className="text-xs text-muted">Drop another file to replace it</p>
          </>
        ) : (
          <>
            <Upload className="size-6 text-muted" />
            <p className="text-sm font-medium">{disabled ? disabledHint : hint}</p>
            <p className="text-xs text-muted">PDF, DOCX, TXT or MD, up to 25 MB</p>
          </>
        )}
      </div>

      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          disabled={locked}
          onClick={() => input.current?.click()}
          className="rounded-sm bg-ink px-3 py-1.5 text-sm font-medium text-bg transition-opacity hover:opacity-85 disabled:opacity-40"
        >
          Choose file
        </button>
        <button
          type="button"
          disabled={locked}
          onClick={onSample}
          className="rounded-sm border border-line px-3 py-1.5 text-sm font-medium transition-colors hover:bg-sunken disabled:opacity-40"
        >
          {sampleLabel}
        </button>
      </div>

      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}
