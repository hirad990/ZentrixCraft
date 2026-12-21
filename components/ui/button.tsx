import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-light focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-white shadow-[0_8px_24px_rgba(124,58,237,.25)] hover:bg-violet-500 active:scale-[.98]',
        secondary: 'border border-border bg-elevated text-white hover:bg-white/10 active:scale-[.98]',
        ghost: 'text-muted hover:bg-white/5 hover:text-white',
        danger: 'bg-rose-500/15 text-rose-200 hover:bg-rose-500/25',
        outline: 'border border-white/15 bg-transparent text-white hover:border-accent/70 hover:bg-accent/10'
      },
      size: {
        sm: 'h-9 px-3 text-xs',
        md: 'h-11 px-4',
        lg: 'h-13 px-6 text-base',
        icon: 'size-10'
      }
    },
    defaultVariants: { variant: 'primary', size: 'md' }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
