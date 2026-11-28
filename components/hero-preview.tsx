import { Check, FileText, GripVertical, ImageIcon, Lock, Sparkles } from "lucide-react";

function PhotoTile({
  label,
  gradient,
  icon: Icon,
}: {
  label: string;
  gradient: string;
  icon: typeof ImageIcon;
}) {
  return (
    <div
      className={`relative aspect-[4/5] overflow-hidden rounded-[10px] border border-black/5 ${gradient}`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_18%,rgba(255,255,255,0.5),transparent_36%)]" />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/25 to-transparent" />
      <Icon className="absolute bottom-2 right-2 size-5 text-white/80" strokeWidth={1.4} />
      <span className="absolute left-1.5 top-1.5 rounded bg-black/25 px-1.5 py-0.5 font-mono text-[8px] text-white backdrop-blur">
        {label}
      </span>
      <GripVertical className="absolute right-1 top-1 size-3 text-white/55" />
    </div>
  );
}

export function HeroPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[490px] px-2 sm:px-5">
      <div className="absolute left-1/2 top-1/2 size-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime/35 blur-3xl" />

      <div className="absolute inset-x-10 inset-y-3 rotate-[-4.5deg] rounded-[1.8rem] border border-line-strong/60 bg-paper-deep/80" />
      <div className="absolute inset-x-8 inset-y-1.5 rotate-[-2deg] rounded-[1.8rem] border border-line bg-surface/60" />

      <div className="animate-float relative rotate-[1.4deg] rounded-[1.75rem] border border-line bg-surface/95 p-2.5 shadow-float backdrop-blur-sm sm:p-3">
        <div className="rounded-[1.25rem] border border-line bg-white p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-lg bg-accent-soft text-accent">
                <FileText className="size-4" />
              </span>
              <div>
                <p className="text-[11px] font-semibold leading-tight text-ink">summer-notes.pdf</p>
                <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-muted">
                  Draft · 3 pages
                </p>
              </div>
            </div>
            <span className="rounded-full bg-ink px-2 py-1 font-mono text-[8px] uppercase tracking-[0.12em] text-paper">
              PDF
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-2.5">
            <PhotoTile
              label="01"
              gradient="bg-gradient-to-br from-[#9db1dc] via-[#7289bf] to-[#455d92]"
              icon={Sparkles}
            />
            <PhotoTile
              label="02"
              gradient="bg-gradient-to-br from-[#c4d0e9] via-[#92a2ca] to-[#566b9b]"
              icon={ImageIcon}
            />
            <PhotoTile
              label="03"
              gradient="bg-gradient-to-br from-[#d6dff1] via-[#a4b5d8] to-[#6179a8]"
              icon={ImageIcon}
            />
          </div>

          <div className="mt-3.5 flex items-center gap-2 rounded-xl border border-line bg-paper/60 p-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 px-1">
              <Check className="size-3.5 shrink-0 text-forest" />
              <span className="truncate font-mono text-[9px] text-muted">summer-notes.pdf</span>
            </div>
            <span className="rounded-lg bg-accent px-3 py-1.5 text-[9px] font-semibold text-white shadow-sm">
              Create PDF
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-dashed border-line pt-3">
            <span className="font-mono text-[8px] uppercase tracking-[0.13em] text-muted">
              A4 · Portrait · 3 images
            </span>
            <span className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-forest">
              <span className="size-1.5 rounded-full bg-[#5f78ad]" />
              Ready
            </span>
          </div>
        </div>
      </div>

      <div className="absolute -left-2 top-[26%] flex -rotate-3 items-center gap-2 rounded-full border border-line bg-paper px-3 py-2 text-[10px] font-medium text-ink shadow-paper sm:-left-5">
        <GripVertical className="size-3.5 text-accent" />
        Drag to reorder
      </div>

      <div className="absolute -right-1 top-[12%] flex rotate-2 items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-[10px] font-medium text-ink shadow-paper sm:-right-4">
        <Lock className="size-3.5 text-forest" />
        Stays in this tab
      </div>

      <div className="absolute -bottom-4 right-[12%] flex rotate-[-2deg] items-center gap-2 rounded-full bg-ink px-3.5 py-2 text-[10px] font-medium text-paper shadow-paper">
        <span className="size-1.5 rounded-full bg-lime" />
        100% browser-based
      </div>
    </div>
  );
}
