import { useState } from "react";

/** Copies the address and reports `copied` for a moment; opens a mail draft if the clipboard is blocked. */
export function useCopyEmail(email: string) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  };

  return { copied, copy };
}
