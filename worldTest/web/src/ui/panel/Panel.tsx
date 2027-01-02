import type { AriaRole, ReactNode } from 'react';
import './Panel.css';

export type PanelVariant = 'well' | 'modal' | 'dark';
export type PanelTone = 'default' | 'gold' | 'heal' | 'danger';
export type PanelSpacing = 'xs' | 'sm' | 'md';

export type PanelProps = {
    variant?: PanelVariant;
    tone?: PanelTone;
    padding?: PanelSpacing;
    gap?: PanelSpacing;
    role?: AriaRole;
    className?: string;
    children?: ReactNode;
};

/**
 * Shared warm beveled panel surface used across screens and components.
 */
export function Panel({
    variant = 'well',
    tone = 'default',
    padding = 'sm',
    gap = 'sm',
    role,
    className,
    children,
}: PanelProps) {
    const classes = [
        'ui-panel',
        `ui-panel--${variant}`,
        `ui-panel--pad-${padding}`,
        `ui-panel--gap-${gap}`,
        tone !== 'default' && `ui-panel--tone-${tone}`,
        className,
    ].filter(Boolean).join(' ');

    return (
        <div className={classes} role={role}>
            {children}
        </div>
    );
}
