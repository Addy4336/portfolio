"use client";

import { useCopyEmail } from "@/lib/use-copy-email";

export function CopyEmail({ email }: { email: string }) {
  const { copied, copy } = useCopyEmail(email);
  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="min-h-11 rounded-full border border-line px-4 text-sm text-paper transition-colors hover:border-paper/40 print:hidden"
      >
        {copied ? "Copied" : "Copy email"}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Email address copied to the clipboard" : ""}
      </span>
    </>
  );
}
