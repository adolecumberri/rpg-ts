import type { ReactNode } from 'react';

/** Bottom action bar. Pure dimensions; content comes from the screen. */
export function ButtonPanel({ children }: { children?: ReactNode }) {
    return (
        <footer
            style={{
                flex: 'none',
                width: 'var(--s80)',
                minWidth: 0,
                height: 'var(--s48)',
                background: 'var(--bg)',
            }}
        >
            {children}
        </footer>
    );
}
