import type { ReactNode } from 'react';

/** Main content area. Pure dimensions; content comes from the screen. */
export function Container({ children }: { children?: ReactNode }) {
    return (
        <main
            style={{
                flex: 'none',
                width: 'var(--s80)',
                height: 'var(--s100)',
                minWidth: 0,
                minHeight: 0,
                overflowX: 'hidden',
                overflowY: 'auto',
                background: 'var(--bg)',
            }}
        >
            {children}
        </main>
    );
}
