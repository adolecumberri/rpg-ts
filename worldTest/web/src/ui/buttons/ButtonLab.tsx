import { useState } from 'react';
import { Button } from './Button';
import type { ButtonAccent, ButtonWidth } from './Button';
import type { IconId } from '../../components/chrome/Icon';
import './buttonLab.css';

type DemoTab = 'sizes' | 'widths' | 'states' | 'icons';
type IconState = 'normal' | 'selected' | 'disabled';
type IconWidth = ButtonWidth | 'square';

const DEMO_TABS: { id: DemoTab; label: string }[] = [
    { id: 'sizes', label: 'Sizes' },
    { id: 'widths', label: 'Widths' },
    { id: 'states', label: 'States' },
    { id: 'icons', label: 'Icons' },
];

const WIDTH_OPTIONS: { value: ButtonWidth; label: string }[] = [
    { value: 'full', label: 'Full' },
    { value: 'half', label: 'Half' },
    { value: 'third', label: 'Third' },
    { value: 'quarter', label: 'Quarter' },
];

const ICON_WIDTH_OPTIONS: { value: IconWidth; label: string }[] = [
    { value: 'square', label: 'Square' },
    ...WIDTH_OPTIONS,
];

const ICON_POOL: { id: IconId; label: string }[] = [
    { id: 'espada', label: 'Sword' },
    { id: 'escudo', label: 'Shield' },
    { id: 'poderMagico', label: 'Magic' },
    { id: 'mana', label: 'Mana' },
    { id: 'casco', label: 'Helmet' },
    { id: 'bota', label: 'Boots' },
    { id: 'eye', label: 'Eye' },
    { id: 'turn', label: 'Turn' },
    { id: 'atqFisico', label: 'Phys attack' },
    { id: 'defence', label: 'Defence' },
    { id: 'defensaMagica', label: 'Magic defence' },
    { id: 'speed', label: 'Speed' },
    { id: 'critChance', label: 'Crit chance' },
    { id: 'critMultiplier', label: 'Crit multiplier' },
    { id: 'arco', label: 'Bow' },
    { id: 'vara', label: 'Staff' },
    { id: 'armadura', label: 'Armor' },
    { id: 'atras', label: 'Back' },
];

const ACCENTS: ButtonAccent[] = [
    'physical', 'magical', 'impact', 'gold',
    'danger', 'heal', 'info', 'muted',
];

const ICON_STATES: IconState[] = ['normal', 'selected', 'disabled'];

// 0-based slots. Slot 4 is the fifth button in the grid, so Back is
// always in the fifth place while the other icons stay movable.
const FIXED_SLOTS: Record<number, IconId> = { 4: 'atras' };

const ICON_BY_ID = new Map(ICON_POOL.map((item) => [item.id, item]));

const TAB_COPY: Record<DemoTab, { title: string; text: string }> = {
    sizes: {
        title: 'Sizes',
        text: 'sm 8u · md 10u · lg 12u in the real button panel.',
    },
    widths: {
        title: 'Widths',
        text: 'Pick a width in the body; the bottom panel follows it.',
    },
    states: {
        title: 'States',
        text: 'Normal, selected and disabled — the game states.',
    },
    icons: {
        title: 'Icons',
        text: 'Random icons/states. Back is pinned to slot 05; pick a width to see several per row.',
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
    const [icons, setIcons] = useState(() => {
        const movable = ICON_POOL.filter((item) => !Object.values(FIXED_SLOTS).includes(item.id));
        return ICON_POOL.map((_, index) => FIXED_SLOTS[index] ? ICON_BY_ID.get(FIXED_SLOTS[index])! : movable.shift()!);
    });
    const [iconStates, setIconStates] = useState<IconState[]>(
        ICON_POOL.map(() => 'normal'),
    );
    const [iconAccent, setIconAccent] = useState<ButtonAccent>('gold');
    const [width, setWidth] = useState<ButtonWidth>('full');
    const [iconWidth, setIconWidth] = useState<IconWidth>('square');

    const press = () => setClicks((value) => value + 1);

    const randomizeIcons = () => {
        const fixedIds = new Set(Object.values(FIXED_SLOTS));
        const movable = ICON_POOL.filter((item) => !fixedIds.has(item.id));
        for (let i = movable.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [movable[i], movable[j]] = [movable[j], movable[i]];
        }
        setIcons(ICON_POOL.map((_, index) => (
            FIXED_SLOTS[index] ? ICON_BY_ID.get(FIXED_SLOTS[index])! : movable.shift()!
        )));
        setIconStates(ICON_POOL.map(() => (
            ICON_STATES[Math.floor(Math.random() * ICON_STATES.length)]
        )));
        setIconAccent(ACCENTS[Math.floor(Math.random() * ACCENTS.length)]);
    };

    const widthPicker = (
        options: { value: ButtonWidth | IconWidth; label: string }[],
        value: ButtonWidth | IconWidth,
        onChange: (next: ButtonWidth | IconWidth) => void,
    ) => (
        <div className={`button-lab-widths button-lab-widths--${options.length}`}>
            {options.map((option) => (
                <Button
                    key={String(option.value)}
                    height="sm"
                    label={option.label}
                    selected={value === option.value}
                    onClick={() => onChange(option.value)}
                />
            ))}
        </div>
    );

    const iconButton = (
        item: { id: IconId; label: string },
        state: IconState,
        useWidth: boolean,
    ) => (
        <Button
            key={item.id}
            height={useWidth ? 'sm' : 'lg'}
            width={useWidth ? (iconWidth as ButtonWidth) : undefined}
            label={item.label}
            icon={item.id}
            iconOnly
            accent={iconAccent}
            selected={state === 'selected'}
            disabled={state === 'disabled'}
            onClick={press}
        />
    );

    const panel = () => {
        if (tab === 'widths') {
            return (
                <div className="button-lab-width-row">
                    {[1, 2, 3, 4, 5].map((n) => (
                        <Button
                            key={n}
                            height="sm"
                            width={width}
                            label={`Action ${n}`}
                            value={width}
                            onClick={press}
                        />
                    ))}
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
            if (iconWidth === 'square') {
                return (
                    <div className="button-lab-icon-grid">
                        {icons.map((item, index) => (
                            <Button
                                key={item.id}
                                height="lg"
                                label={item.label}
                                icon={item.id}
                                iconOnly
                                accent={iconAccent}
                                selected={iconStates[index] === 'selected'}
                                disabled={iconStates[index] === 'disabled'}
                                onClick={press}
                            />
                        ))}
                    </div>
                );
            }

            return (
                <div className="button-lab-width-row">
                    {icons.slice(0, 5).map((item, index) => iconButton(item, iconStates[index], true))}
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

                        {tab === 'widths' ? (
                            <div className="button-lab-randomize">
                                {widthPicker(WIDTH_OPTIONS, width, (next) => setWidth(next as ButtonWidth))}
                            </div>
                        ) : null}

                        {tab === 'icons' ? (
                            <>
                                <div className="button-lab-randomize">
                                    {widthPicker(
                                        ICON_WIDTH_OPTIONS,
                                        iconWidth,
                                        (next) => setIconWidth(next as IconWidth),
                                    )}
                                </div>
                                <div className="button-lab-randomize">
                                    <Button height="sm" label="Randomize icons" onClick={randomizeIcons} />
                                </div>
                            </>
                        ) : null}
                    </div>
                    <div className="button-lab-view-button-panel">
                        {panel()}
                    </div>
                </article>
            </section>
        </main>
    );
}
