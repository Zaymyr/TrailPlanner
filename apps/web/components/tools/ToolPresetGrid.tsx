type ToolPreset<Id extends string> = { id: Id; label: string; detail: string };

/** One-tap starting values shown at the top of a public calculator. */
export function ToolPresetGrid<Preset extends ToolPreset<string>>({
  presets,
  activeId,
  disabled,
  onSelect,
}: {
  presets: readonly Preset[];
  activeId: Preset["id"] | null;
  disabled: boolean;
  onSelect: (preset: Preset) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {presets.map((preset) => {
        const isActive = preset.id === activeId;
        return (
          <button
            key={preset.id}
            type="button"
            aria-pressed={isActive}
            disabled={disabled}
            onClick={() => onSelect(preset)}
            className={`min-h-11 rounded-lg border px-2 py-1.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-60 ${
              isActive
                ? "border-brand bg-brand text-brand-foreground"
                : "border-border bg-card text-foreground hover:border-brand-border hover:bg-brand-surface"
            }`}
          >
            <span className="block text-sm font-bold leading-tight">{preset.label}</span>
            <span className={`block text-[11px] leading-tight ${isActive ? "text-brand-foreground/85" : "text-muted-foreground"}`}>
              {preset.detail}
            </span>
          </button>
        );
      })}
    </div>
  );
}
