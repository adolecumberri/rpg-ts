import type { ReactNode } from 'react';

/** Main content area. Pure dimensions; content comes from the screen. */
export function Container({ children }: { children?: ReactNode }) {
    return (
        <main
            style={{
                flex: '1 1 auto',
                minHeight: 0,
                overflowY: 'auto',
                background: 'var(--bg)',
            }}
        >
            {children}
        </main>
    );
}
