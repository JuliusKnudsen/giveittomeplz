"use client";

import { QRCodeSVG } from "qrcode.react";

export function QrCode({ value, size = 160, label }: { value: string; size?: number; label: string }) {
  return (
    <div role="img" aria-label={label} className="inline-block rounded-xl border border-stone-200 bg-white p-2">
      <QRCodeSVG value={value} size={size} />
    </div>
  );
}
