import { cn } from "@/lib/utils";

export function LogoMark({
  className,
  accent = true,
}: {
  className?: string;
  accent?: boolean;
}) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden className={cn("size-7", className)}>
      <path
        d="M4 7.5h5.2L16 22.2 22.8 7.5H28L17.9 28.5h-3.8L4 7.5Z"
        fill="currentColor"
      />
      {accent && (
        <path
          d="M22.5 2.5l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4L19 6l2.4-1.1 1.1-2.4Z"
          fill="#f5b400"
        />
      )}
    </svg>
  );
}

export function Logo({ showText = true }: { showText?: boolean }) {
  return (
    <span className="flex items-center gap-2 text-primary">
      <LogoMark />
      {showText && <span className="text-xl font-bold tracking-tight">Vercaly.ai</span>}
    </span>
  );
}
