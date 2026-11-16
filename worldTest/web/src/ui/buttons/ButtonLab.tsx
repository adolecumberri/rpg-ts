import { useState } from 'react';
import { Button } from './Button';
import './buttonLab.css';

type DemoTab = 'sizes' | 'widths' | 'states' | 'icons';

const DEMO_TABS: { id: DemoTab; label: string }[] = [
    { id: 'sizes', label: 'Sizes' },
    { id: 'widths', label: 'Widths' },
    { id: 'states', label: 'States' },
    { id: 'icons', label: 'Icons' },
];

const TAB_COPY: Record<DemoTab, { title: string; text: string }> = {
    sizes: {
        title: 'Sizes',
        text: 'sm 8u · md 10u · lg 12u in the real button panel.',
    },
    widths: {
        title: 'Widths',
        text: 'The 12-column split: full, half, third and quarter.',
    },
    states: {
        title: 'States',
        text: 'Normal, selected and disabled — the game states.',
    },
    icons: {
        title: 'Icons',
        text: 'Eighteen icon-only square buttons, 6 × 3.',
    },
};

/**
 * Standalone button workbench. Open it with ?ui=buttons. The four tabs
 * live in the page body and switch the button set rendered in the one
 * simulated game panel.
 */
export function ButtonLab() {
    const [clicks, setClicks] = useState(0);
    const [selected, setSelected] = useState('missions');
    const [tab, setTab] = useState<DemoTab>('sizes');

    const press = () => setClicks((value) => value + 1);

    const panel = () => {
        if (tab === 'widths') {
            return (
                <div className="button-lab-button-stack">
                    <Button height="sm" width="full" label="Full" value="12/12" onClick={press} />
                    <Button height="sm" width="half" label="Half" value="6/12" onClick={press} />
                    <Button height="sm" width="third" label="Third" value="4/12" onClick={press} />
                    <Button height="sm" width="quarter" label="Quarter" value="3/12" onClick={press} />
                </div>
            );
        }

        if (tab === 'states') {
            return (
                <div className="button-lab-button-grid">
                    <Button height="sm" label="Normal" onClick={press} />
                    <Button
                        height="sm"
                        label="Selected"
                        selected={selected === 'missions'}
                        onClick={() => setSelected('missions')}
                    />
                    <Button height="sm" label="Disabled" disabled />
                    <Button height="sm" label="Icon selected" icon="eye" iconOnly selected />
                </div>
            );
        }

        if (tab === 'icons') {
            return (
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
            );
        }

        return (
            <div className="button-lab-button-grid">
                <Button height="sm" label="Missions" value={3} icon="default" onClick={press} />
                <Button
                    height="sm"
                    label="Inventory"
                    value={12}
                    icon="escudo"
                    accent="physical"
                    onClick={press}
                />
                <Button
                    height="md"
                    label="Missions"
                    sublabel="Accepted"
                    value={3}
                    icon="default"
                    onClick={press}
                />
                <Button
                    height="md"
                    label="Attack"
                    value={12}
                    icon="espada"
                    accent="magical"
                    onClick={press}
                />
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
        );
    };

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

            <section className="button-lab-body">
                <div className="button-lab-tabs">
                    {DEMO_TABS.map((item) => (
                        <Button
                            key={item.id}
                            height="sm"
                            label={item.label}
                            selected={tab === item.id}
                            onClick={() => setTab(item.id)}
                        />
                    ))}
                </div>

                <article className="button-lab-view">
                    <header className="button-lab-view-nav">
                        <span>NAV</span>
                        <span>{TAB_COPY[tab].title.toUpperCase()}</span>
                    </header>
                    <div className="button-lab-view-content">
                        <h2>{TAB_COPY[tab].title}</h2>
                        <p>{TAB_COPY[tab].text}</p>
                        <p className="button-lab-readout">Clicks: {clicks}</p>
                    </div>
                    <div className="button-lab-view-button-panel">
                        {panel()}
                    </div>
                </article>
            </section>
        </main>
    );
}
