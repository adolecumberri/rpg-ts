import type { ReactNode } from 'react';
import { useSession, useSessionRevision } from '../../state/session';
import { Typography } from '../../ui/typography/Typography';
import './Navbar.css';

function NavbarCalendar() {
    const session = useSession();
    // Subscribe to session mutations so advancing days refreshes the badge.
    useSessionRevision();
    const season = session.calendar.season();
    const day = session.calendar.dayOfMonth();
    const month = session.calendar.monthName();
    const label = `${day} de ${month}`;

    return (
        <div
            className="navbar-calendar"
            title={`${season.name} · ${label}`}
            aria-label={`${season.name}, ${label}`}
        >
            <Typography variant="caption" color="gold" size="xs">
                {label}
            </Typography>
        </div>
    );
}

/** Top bar. Pure dimensions; content comes from the screen plus the live calendar badge. */
export function Navbar({
    children,
    hideCalendar = false,
}: {
    children?: ReactNode;
    hideCalendar?: boolean;
}) {
    return (
        <header className="navbar">
            <div className="navbar-main">{children}</div>
            {hideCalendar ? null : <NavbarCalendar />}
        </header>
    );
}
