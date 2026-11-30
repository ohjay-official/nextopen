"use client";

import { useEffect, useState } from "react";
import { Copy } from "lucide-react";

/** Passkeys often fail inside X, WhatsApp, Telegram, Instagram and Facebook webviews. */
const IN_APP = /(Twitter|FBAN|FBAV|Instagram|WhatsApp|Telegram|Line\/|; wv\))/i;

export function InAppBrowserBanner() {
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => setShow(IN_APP.test(navigator.userAgent)), []);
  if (!show) return null;
  return (
    <div role="note" className="mx-4 mt-3 rounded-xl border border-brass/40 bg-ink-2 p-4 text-[14px] leading-5">
      <p className="font-medium">Open NextOpen in your browser</p>
      <p className="mt-1 text-fg-2">Passkey sign-in doesn&apos;t work inside this app&apos;s browser. Tap the menu and choose Open in browser, or copy the link.</p>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(window.location.href).catch(() => {});
          setCopied(true);
        }}
        className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-ink-3 px-4 text-[14px] transition-colors hover:bg-ink-2"
      >
        <Copy size={16} strokeWidth={1.5} aria-hidden />
        {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  );
}
