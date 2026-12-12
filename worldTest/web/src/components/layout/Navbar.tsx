import type { ReactNode } from 'react';
import { CALENDAR } from '@core';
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

    return (
        <div
            className="navbar-calendar"
            title={`${season.name} · ${month} · Day ${day}/${CALENDAR.daysPerMonth}`}
            aria-label={`${season.name}, ${month}, day ${day} of ${CALENDAR.daysPerMonth}`}
        >
            <div className="navbar-calendar-top">
                <span className="navbar-calendar-icon" aria-hidden="true">{season.icon}</span>
                <Typography variant="caption" color="gold" size="xs">
                    {day}/{CALENDAR.daysPerMonth}
                </Typography>
            </div>
            <Typography variant="caption" color="muted" size="xs">
                {month}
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
