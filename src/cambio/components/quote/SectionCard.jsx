import { cn } from '@/lib/utils';

export default function SectionCard({ title, icon: Icon, action, children, className, subtitle }) {
  return (
    <section
      className={cn(
        'rounded-2xl border border-border bg-card/80 p-5 shadow-[0_1px_0_0_hsl(var(--foreground)/0.03)_inset] backdrop-blur-sm transition-shadow hover:shadow-[0_12px_36px_-28px_hsl(var(--foreground)/0.55)]',
        className
      )}
    >
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-sm font-semibold tracking-tight">
              {Icon && <Icon className="h-4 w-4 text-brand" />}
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}