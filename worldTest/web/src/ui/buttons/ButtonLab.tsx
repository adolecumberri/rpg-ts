import { useState } from 'react';
import { Button } from './Button';
import './buttonLab.css';

/**
 * Standalone button workbench. Open it with ?ui=buttons to inspect the
 * game button primitive inside two simulated game views (nav, content
 * container, bottom button panel). The /ui page is desktop-only, so the
 * two views sit side by side.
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
                    action-bar rows: sm 8u, md 10u, lg 12u. Widths use a 12-column split.
                </p>
            </header>

            <section className="button-lab-views">
                <article className="button-lab-view">
                    <header className="button-lab-view-nav">
                        <span>NAV</span>
                        <span>CONTENT</span>
                    </header>
                    <div className="button-lab-view-content">
                        <h2>Sizes & content</h2>
                        <p>Buttons rendered at the real action-bar heights. Coloured left border via the accent prop.</p>
                        <p className="button-lab-readout">Clicks: {clicks}</p>
                    </div>
                    <div className="button-lab-view-button-panel">
                        <div className="button-lab-button-grid">
                            <Button height="sm" label="Missions" value={3} icon="default" onClick={press} />
                            <Button height="sm" label="Inventory" value={12} icon="escudo" accent="physical" onClick={press} />
                            <Button
                                height="md"
                                label="Missions"
                                sublabel="Accepted"
                                value={3}
                                icon="default"
                                onClick={press}
                            />
                            <Button height="md" label="Attack" value={12} icon="espada" accent="magical" onClick={press} />
                            <Button
                                height="lg"
                                label="Missions"
                                sublabel="Accepted"
                                value={3}
                                icon="default"
                                onClick={press}
                            />
                            <Button height="lg" label="Menu" icon="atras" iconOnly onClick={press} />
                        </div>
                    </div>
                </article>

                <article className="button-lab-view">
                    <header className="button-lab-view-nav">
                        <span>NAV</span>
                        <span>WIDTHS</span>
                    </header>
                    <div className="button-lab-view-content">
                        <h2>Widths & states</h2>
                        <p>12-column split inside the button panel.</p>
                    </div>
                    <div className="button-lab-view-button-panel">
                        <div className="button-lab-button-stack">
                            <Button height="sm" width="full" label="Full" value="12/12" onClick={press} />
                            <Button height="sm" width="half" label="Half" value="6/12" onClick={press} />
                            <Button height="sm" width="third" label="Third" value="4/12" onClick={press} />
                            <Button height="sm" width="quarter" label="Quarter" value="3/12" onClick={press} />
                        </div>
                        <div className="button-lab-button-grid">
                            <Button
                                height="sm"
                                label="Selected"
                                selected={selected === 'missions'}
                                onClick={() => setSelected('missions')}
                            />
                            <Button height="sm" label="Disabled" disabled />
                        </div>
                    </div>
                </article>
            </section>

            <section className="button-lab-views button-lab-views--more">
                <article className="button-lab-view">
                    <header className="button-lab-view-nav">
                        <span>NAV</span>
                        <span>LARGE ACTIONS</span>
                    </header>
                    <div className="button-lab-view-content">
                        <h2>Large actions</h2>
                        <p>Six lg buttons in the real 2-column action panel.</p>
                    </div>
                    <div className="button-lab-view-button-panel">
                        <div className="button-lab-button-grid button-lab-button-grid--large">
                            <Button height="lg" label="Attack" value="12" icon="espada" onClick={press} />
                            <Button height="lg" label="Defend" value="4" icon="escudo" onClick={press} />
                            <Button height="lg" label="Skill" value="8" icon="poderMagico" onClick={press} />
                            <Button height="lg" label="Item" value="3" icon="mana" onClick={press} />
                            <Button height="lg" label="Wait" icon="turn" onClick={press} />
                            <Button height="lg" label="Flee" icon="atras" onClick={press} />
                        </div>
                    </div>
                </article>
                <article className="button-lab-view">
                    <header className="button-lab-view-nav">
                        <span>NAV</span>
                        <span>ICONS</span>
                    </header>
                    <div className="button-lab-view-content">
                        <h2>Icon grid</h2>
                        <p>Only square icon buttons, no text.</p>
                    </div>
                    <div className="button-lab-view-button-panel">
                        <div className="button-lab-icon-grid">
                            <Button height="lg" label="Sword" icon="espada" iconOnly onClick={press} />
                            <Button height="lg" label="Shield" icon="escudo" iconOnly onClick={press} />
                            <Button height="lg" label="Magic" icon="poderMagico" iconOnly onClick={press} />
                            <Button height="lg" label="Mana" icon="mana" iconOnly onClick={press} />
                            <Button height="lg" label="Helmet" icon="casco" iconOnly onClick={press} />
                            <Button height="lg" label="Boots" icon="bota" iconOnly onClick={press} />
                            <Button height="lg" label="Eye" icon="eye" iconOnly onClick={press} />
                            <Button height="lg" label="Turn" icon="turn" iconOnly onClick={press} />
                            <Button height="lg" label="Phys attack" icon="atqFisico" iconOnly onClick={press} />
                            <Button height="lg" label="Defence" icon="defence" iconOnly onClick={press} />
                            <Button height="lg" label="Magic defence" icon="defensaMagica" iconOnly onClick={press} />
                            <Button height="lg" label="Speed" icon="speed" iconOnly onClick={press} />
                            <Button height="lg" label="Crit chance" icon="critChance" iconOnly onClick={press} />
                            <Button height="lg" label="Crit multiplier" icon="critMultiplier" iconOnly onClick={press} />
                            <Button height="lg" label="Bow" icon="arco" iconOnly onClick={press} />
                            <Button height="lg" label="Staff" icon="vara" iconOnly onClick={press} />
                            <Button height="lg" label="Armor" icon="armadura" iconOnly onClick={press} />
                            <Button height="lg" label="Back" icon="atras" iconOnly onClick={press} />
                        </div>
                    </div>
                </article>
            </section>
        </main>
    );
}
