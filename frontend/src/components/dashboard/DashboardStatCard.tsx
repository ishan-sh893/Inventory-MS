import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Card, CardContent } from '../ui/card';
import { cn } from '../ui/utils';

export interface DashboardStatCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: LucideIcon;
  changePercent?: number | null;
  expanded?: boolean;
  onToggleExpand?: () => void;
  expandContent?: ReactNode;
  className?: string;
}

export function DashboardStatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  changePercent,
  expanded,
  onToggleExpand,
  expandContent,
  className,
}: DashboardStatCardProps) {
  const expandable = Boolean(onToggleExpand);

  return (
    <Card
      className={cn(
        'group border-border/80 shadow-sm transition-all duration-200 hover:border-border hover:shadow-md',
        expandable && 'cursor-pointer',
        className,
      )}
    >
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div
            className={cn(
              'flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-200',
              'group-hover:scale-[1.02]',
            )}
          >
            <Icon className="size-5" strokeWidth={1.75} />
          </div>
          {typeof changePercent === 'number' && (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs font-medium tabular-nums',
                changePercent >= 0
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'bg-red-500/10 text-red-700 dark:text-red-400',
              )}
            >
              {changePercent >= 0 ? '+' : ''}
              {changePercent}%
            </span>
          )}
        </div>
        <p className="mt-4 text-sm font-medium text-muted-foreground">{title}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">{value}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
        {expandable && (
          <>
            <button
              type="button"
              onClick={onToggleExpand}
              className="mt-3 flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary/80"
              aria-expanded={expanded}
            >
              {expanded ? 'Hide details' : 'Show details'}
              {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            </button>
            {expanded && expandContent && (
              <div className="mt-3 border-t border-border pt-3 transition-all duration-200">{expandContent}</div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
