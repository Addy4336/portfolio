"use client";

import { ArrowUp, Check, Copy, Mail, Radio } from "lucide-react";
import { scrollToTarget } from "@/components/SmoothScroll";
import { sendFlare } from "@/lib/signal";
import { useCopyEmail } from "@/lib/use-copy-email";

const button =
  "inline-flex items-center gap-2 rounded-full bg-signal px-5 py-3 font-medium text-void transition-transform hover:-translate-y-0.5";

/** The parts of Contact that need JavaScript: reaching out fires a flare from the radio tower. */
export function SendSignal({ email, linkClass }: { email: string; linkClass: string }) {
  const { copied, copy } = useCopyEmail(email);

  if (!email) {
    return (
      <button type="button" onClick={sendFlare} className={button}>
        <Radio size={16} aria-hidden /> Send a signal
      </button>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => {
          sendFlare();
          copy();
        }}
        className={button}
      >
        {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
        {copied ? "Copied. Signal sent" : "Copy email"}
      </button>
      <a href={`mailto:${email}`} onClick={sendFlare} className={`${linkClass} max-w-full`}>
        <Mail size={15} aria-hidden className="shrink-0" /> <span className="min-w-0 break-words">{email}</span>
      </a>
      <span aria-live="polite" className="sr-only">
        {copied ? "Email address copied to the clipboard" : ""}
      </span>
    </>
  );
}

export function BackToTop() {
  return (
    <button
      type="button"
      onClick={() => scrollToTarget(0)}
      className="inline-flex items-center gap-2 text-sm text-paper hover:text-signal"
    >
      Back to top <ArrowUp size={14} aria-hidden />
    </button>
  );
}
