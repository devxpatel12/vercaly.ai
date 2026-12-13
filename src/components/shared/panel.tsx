import { cn } from "@/lib/utils";

/** The large white rounded container that holds a page's content. */
export function Panel({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-2xl border bg-card p-4 shadow-xs md:p-5", className)}
      {...props}
    />
  );
}
