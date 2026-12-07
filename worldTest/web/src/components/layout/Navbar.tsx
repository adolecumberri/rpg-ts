import type { ReactNode } from 'react';

/** Top bar. Pure dimensions; content comes from the screen. */
export function Navbar({ children }: { children?: ReactNode }) {
    return (
        <header
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--s2)',
                height: 'var(--s12)',
                padding: '0 var(--s2)',
                background: 'var(--bg-dark)',
                flex: 'none',
            }}
        >
            {children}
        </header>
    );
}
