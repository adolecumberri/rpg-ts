import type { ReactNode } from 'react';

/** Top bar. Pure dimensions; content comes from the screen. */
export function Navbar({ children }: { children?: ReactNode }) {
    return <header
        style={{
            height: "var(--s12)",
            background: "var(--bg-dark)",
        }}
    >
        {children}
    </header>;
}
