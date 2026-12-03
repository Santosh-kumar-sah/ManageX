import React from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError = false, disabled, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        disabled={disabled}
        aria-invalid={hasError || undefined}
        className={cn(
          'flex min-h-[96px] w-full rounded-lg border bg-white px-3 py-2.5 text-sm leading-relaxed text-slate-900 shadow-[0_1px_2px_rgba(20,44,33,0.035)] transition-colors placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500',
          hasError
            ? 'border-red-400 focus-visible:ring-red-500'
            : 'border-border focus-visible:ring-brand-500 hover:border-slate-300',
          className
        )}
        {...props}
      />
    );
  }
);

Textarea.displayName = 'Textarea';
