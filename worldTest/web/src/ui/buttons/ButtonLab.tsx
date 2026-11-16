import { useState } from 'react';
import { Button } from './Button';
import './buttonLab.css';

/**
 * Standalone button workbench. Open it with ?ui=buttons to inspect the
 * game button primitive at real panel widths before rolling it into the
 * rest of the app.
 */
export function ButtonLab() {
    const [clicks, setClicks] = useState(0);
    const [selected, setSelected] = useState('missions');

    const press = () => setClicks((value) => value + 1);

    return (
        <main className="button-lab pixel-font">
            <header className="button-lab-header">
                <p className="button-lab-kicker">RPG-TS · UI LAB</p>
                <h1>Buttons</h1>
                <p>
                    One component, one class: <code>.button</code>. Sizes are the
                    action-bar rows: sm 8u, md 10u, lg 12u.
                </p>
            </header>

            <section className="button-lab-section">
                <h2>Panel widths · 2-column grid</h2>
                {(['sm', 'md', 'lg'] as const).map((size) => (
                    <div key={size} className={`button-lab-panel button-lab-panel--${size}`}>
                        <Button size={size} label="Missions" sublabel="Accepted" onClick={press} />
                        <Button size={size} label="Inventory" onClick={press} />
                        <Button
                            size={size}
                            icon={<span aria-hidden="true">⚔</span>}
                            label="Attack"
                            onClick={press}
                        />
                        <Button
                            size={size}
                            icon={<span aria-hidden="true">☰</span>}
                            label="Menu"
                            iconOnly
                            onClick={press}
                        />
                    </div>
                ))}
            </section>

            <section className="button-lab-section">
                <h2>Content</h2>
                <div className="button-lab-panel">
                    <Button label="Label only" onClick={press} />
                    <Button label="Label" sublabel="Sublabel" onClick={press} />
                    <Button icon={<span aria-hidden="true">✦</span>} label="Icon + label" onClick={press} />
                    <Button icon={<span aria-hidden="true">✦</span>} label="Icon only" iconOnly onClick={press} />
                </div>
            </section>

            <section className="button-lab-section">
                <h2>Game states</h2>
                <div className="button-lab-panel">
                    <Button label="Normal" onClick={press} />
                    <Button label="Selected" selected onClick={press} />
                    <Button label="Disabled" disabled />
                    <Button icon={<span aria-hidden="true">✦</span>} label="Selected icon" iconOnly selected />
                </div>
            </section>

            <section className="button-lab-section">
                <h2>Selection behavior</h2>
                <p className="button-lab-readout">Clicks: {clicks}</p>
                <div className="button-lab-panel">
                    <Button
                        label="Missions"
                        selected={selected === 'missions'}
                        onClick={() => setSelected('missions')}
                    />
                    <Button
                        label="Inventory"
                        selected={selected === 'inventory'}
                        onClick={() => setSelected('inventory')}
                    />
                    <Button
                        label="Team"
                        selected={selected === 'team'}
                        onClick={() => setSelected('team')}
                    />
                </div>
            </section>
        </main>
    );
}
