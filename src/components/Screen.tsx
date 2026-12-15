import type { ReactNode } from 'react';

/** Phone-shaped column every screen lives in (the prototype is a phone app). */
export function Screen({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`screen ${className}`}>{children}</div>;
}

export function BottomBar({ children }: { children: ReactNode }) {
  return <footer className="bottom-bar">{children}</footer>;
}
