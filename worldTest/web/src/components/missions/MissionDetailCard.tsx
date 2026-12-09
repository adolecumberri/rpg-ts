import type { ReactNode } from 'react';
import { Typography } from '../../ui/typography/Typography';
import './MissionDetail.css';

/** Shared warm-panel shell for both regular and transport mission details. */
export function MissionDetailCard({
    title,
    tag,
    children,
}: {
    title: string;
    tag?: string;
    children: ReactNode;
}) {
    return (
        <section className="mission-detail-card">
            <div className="mission-detail-place-row">
                <Typography variant="subtitle" color="accent">{title}</Typography>
                {tag ? <Typography variant="caption" color="accent2">{tag}</Typography> : null}
            </div>
            {children}
        </section>
    );
}
