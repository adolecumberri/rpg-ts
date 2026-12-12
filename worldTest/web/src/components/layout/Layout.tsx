import type { ReactNode } from 'react';
import { Navbar } from './Navbar';
import { Container } from './Container';
import { ButtonPanel } from './ButtonPanel';

/** The screen skeleton: top bar, content and bottom bar (80u x 160u = 320x640). */
export function Layout({
    top,
    hideCalendar,
    children,
    bottom,
}: {
    top?: ReactNode;
    hideCalendar?: boolean;
    children?: ReactNode;
    bottom?: ReactNode;
}) {
    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                width: 'var(--s80)',
                height: 'var(--s160)',
                maxWidth: 'var(--s80)',
                maxHeight: 'var(--s160)',
                overflow: 'hidden',
            }}
        >
            <Navbar hideCalendar={hideCalendar}>{top}</Navbar>
            <Container>{children}</Container>
            <ButtonPanel>{bottom}</ButtonPanel>
        </div>
    );
}
