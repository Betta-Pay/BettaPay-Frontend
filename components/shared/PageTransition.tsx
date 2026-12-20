"use client";

import { useEffect, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface PageTransitionProps {
  children: ReactNode;
  routingKey?: string;
  className?: string;
}

const scrollCoordinateCache: Record<string, number> = {};

export function PageTransition({
  children,
  routingKey,
  className,
}: PageTransitionProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();
  const resolvedKey = routingKey ?? pathname ?? '';

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined') {
        scrollCoordinateCache[resolvedKey] =
          window.scrollY || document.documentElement.scrollTop;
      }
    };
  }, [resolvedKey]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const targetScrollDepth = scrollCoordinateCache[resolvedKey] || 0;
      window.scrollTo({
        top: targetScrollDepth,
        behavior: 'auto',
      });
    }
  }, [resolvedKey]);

  const motionProps = shouldReduceMotion
    ? {
        initial: false as const,
        animate: { opacity: 1 },
        transition: { duration: 0 },
      }
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.2, ease: 'easeOut' as const },
      };

  return (
    <div
      ref={containerRef}
      data-slot="page-transition"
      data-reduced-motion={shouldReduceMotion ? 'true' : 'false'}
      className={cn(
        'persistent-page-shell w-full min-w-0 motion-reduce:transform-none motion-reduce:transition-none',
        className
      )}
    >
      <motion.div
        key={resolvedKey}
        className="w-full min-w-0 motion-reduce:transform-none motion-reduce:transition-none"
        {...motionProps}
      >
        {children}
      </motion.div>
    </div>
  );
}
