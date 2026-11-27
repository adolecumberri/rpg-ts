import type { ReactNode } from 'react';

/**
 * The shared mission detail shell: title + body inside the same warm
 * panel used by the board. Both the normal mission details and the
 * transport detail render through it.
 */
export function MissionView({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <div className="pixel-panel dlg-library-panel">
            <div className="pixel-title">{title}</div>
            {children}
        </div>
    );
}
