import { useState } from 'react';
import { Button } from './Button';
import './buttonLab.css';

/**
 * Standalone button workbench. Open it with ?ui=buttons to inspect the
 * single button primitive before rolling it into the rest of the app.
 */
export function ButtonLab() {
    const [clicks, setClicks] = useState(0);
    const [loading, setLoading] = useState(false);

    const press = () => setClicks((value) => value + 1);

    return (
        <main className="button-lab pixel-font">
            <header className="button-lab-header">
                <p className="button-lab-kicker">RPG-TS · UI LAB</p>
                <h1>Buttons</h1>
                <p>One component, one class: <code>.button</code>.</p>
            </header>

            <section className="button-lab-section">
                <h2>Variants</h2>
                <div className="button-lab-row">
                    <Button onClick={press}>Default</Button>
                    <Button variant="primary" onClick={press}>Primary</Button>
                    <Button variant="danger" onClick={press}>Danger</Button>
                </div>
            </section>

            <section className="button-lab-section">
                <h2>Sizes</h2>
                <div className="button-lab-row">
                    <Button size="sm" onClick={press}>Small</Button>
                    <Button size="md" onClick={press}>Medium</Button>
                    <Button size="lg" onClick={press}>Large</Button>
                </div>
            </section>

            <section className="button-lab-section">
                <h2>States</h2>
                <div className="button-lab-row">
                    <Button disabled>Disabled</Button>
                    <Button loading>Loading</Button>
                    <Button
                        variant="primary"
                        loading={loading}
                        onClick={() => {
                            setLoading(true);
                            window.setTimeout(() => setLoading(false), 1200);
                        }}
                    >
                        Run action
                    </Button>
                </div>
            </section>

            <section className="button-lab-section">
                <h2>Behavior</h2>
                <p className="button-lab-readout">Clicks: {clicks}</p>
                <div className="button-lab-row">
                    <Button variant="primary" onClick={press}>Count a click</Button>
                </div>
            </section>
        </main>
    );
}
