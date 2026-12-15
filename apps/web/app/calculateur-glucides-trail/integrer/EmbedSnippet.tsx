"use client";

import { useState } from "react";

import { Button } from "../../../components/ui/button";

export function EmbedSnippet({ snippet }: { snippet: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(snippet);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div className="space-y-3">
      <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl border border-border bg-muted/60 p-4 text-xs leading-6 text-foreground">
        <code>{snippet}</code>
      </pre>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={copy} className="h-11 px-5">
          Copier le code
        </Button>
        <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
          {status === "copied" && "Code copié, il ne reste qu’à le coller sur votre page."}
          {status === "error" && "Copie impossible : sélectionnez le code à la main."}
        </p>
      </div>
    </div>
  );
}
