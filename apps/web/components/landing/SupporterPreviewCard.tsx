const supporterPreviewRows = [
  { tag: "Départ · Programme", title: "Départ de l’ultra" },
  { tag: "Ravito · km 18", title: "Ravito du col" },
  { tag: "Suivi · km 24", title: "Point de suivi" },
] as const;

/** Illustration of the Livret supporter (programme, aid stations, follow points). Not live data. */
export function SupporterPreviewCard({ className = "" }: { className?: string }) {
  return (
    <figure
      className={`overflow-hidden rounded-2xl border border-border bg-card shadow-2xl shadow-[rgba(45,80,22,0.25)] ${className}`}
      aria-label="Illustration du Livret supporter : programme, ravitos et points de suivi"
    >
      <div className="bg-brand px-3 pb-2.5 pt-3 text-brand-foreground">
        <p className="text-[0.55rem] font-semibold uppercase tracking-[0.16em] opacity-80">Livret supporter</p>
        <p className="text-sm font-semibold leading-tight">Suivre la course</p>
      </div>
      <ol className="space-y-1.5 p-2.5">
        {supporterPreviewRows.map((row) => (
          <li key={row.tag} className="rounded-lg border border-border bg-background/70 px-2 py-1.5">
            <span className="block text-[0.55rem] font-semibold uppercase tracking-wide text-brand">{row.tag}</span>
            <span className="block truncate text-xs font-semibold text-foreground">{row.title}</span>
          </li>
        ))}
      </ol>
      <figcaption className="border-t border-border px-2.5 py-1.5 text-[0.6rem] font-medium text-muted-foreground">Partagé par lien ou QR code</figcaption>
    </figure>
  );
}
