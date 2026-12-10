import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden="true">
      <rect width="64" height="64" rx="12" className="fill-primary" />
      <rect x="10" y="18" width="44" height="28" rx="3" className="fill-background" />
      <line x1="10" y1="38" x2="54" y2="38" stroke="var(--color-chart-2)" strokeWidth="2" strokeDasharray="4 3" />
      <text x="32" y="34" fontFamily="Georgia, serif" fontSize="15" fontWeight="bold" className="fill-primary" textAnchor="middle">$</text>
      <circle cx="47" cy="23" r="5" fill="none" stroke="var(--color-destructive)" strokeWidth="2" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark />
      <span className="font-serif text-[22px] leading-none tracking-tight text-foreground">Dividend Cheque</span>
    </span>
  );
}
