/**
 * Pure layout planner for the action bar (no React, easy to test).
 *
 * The bar is a 2-column grid of numbered slots, 1-based, left to right and
 * top to bottom:
 *
 *      1 | 2
 *      3 | 4
 *      5 | 6
 *      7 | 8      (lg: 8 slots, md: 8, sm: 12)
 *
 * Rules:
 *  - A cell with `slot` is PINNED: it sits in that slot on every page.
 *    `wide` makes it span the whole row of that slot.
 *  - Cells without `slot` are FREE: they flow, in order, into the slots
 *    nobody else uses.
 *  - If the free cells fit in one page there is no pagination, and the
 *    pagination slots are just regular slots.
 *  - Otherwise the pagination slots (default: the last two) are reserved on
 *    every page: Prev in `prevSlot` (pages after the first), Next in
 *    `nextSlot` (all pages but the last). Pinned cells that sit on those
 *    slots stop being pinned and flow with the free cells, so nothing
 *    becomes unreachable.
 *  - The banner (slots 1-2) and the back button live on the first page only.
 *    When the bar paginates, `back` is forced to a single slot.
 */

export type SlotInput = { id: string; slot?: number; wide?: boolean };

export type BarItem<T> =
    | { kind: 'cell'; cell: T; slot: number; wide: boolean }
    | { kind: 'banner'; slot: number; wide: true }
    | { kind: 'back'; slot: number; wide: boolean }
    | { kind: 'prev'; slot: number; wide: false }
    | { kind: 'next'; slot: number; wide: false };

export type PlanInput<T extends SlotInput> = {
    cells: T[];
    // Total slots per page (even: two columns).
    capacity: number;
    banner?: boolean;
    // The back/cancel button. Slot defaults to prevSlot.
    back?: { slot?: number; wide?: boolean };
    // Where the pagination controls go (default: the last two slots).
    prevSlot?: number;
    nextSlot?: number;
};

export const rowOf = (slot: number): number => Math.ceil(slot / 2);

// The slots a placement takes: one, or the whole row when wide.
const slotsOf = (slot: number, wide: boolean): number[] =>
    wide ? [rowOf(slot) * 2 - 1, rowOf(slot) * 2] : [slot];

/** Returns the pages; each page is its items sorted by slot (DOM order). */
export function planBar<T extends SlotInput>(input: PlanInput<T>): BarItem<T>[][] {
    const { cells, capacity, banner = false, back } = input;
    const prevSlot = input.prevSlot ?? capacity - 1;
    const nextSlot = input.nextSlot ?? capacity;
    const all = Array.from({ length: capacity }, (_, i) => i + 1);
    const valid = (slot: number) => Number.isInteger(slot) && slot >= 1 && slot <= capacity;

    const resolve = (paginate: boolean) => {
        const reserved = paginate ? [prevSlot, nextSlot] : [];
        const backSlot = back?.slot !== undefined && valid(back.slot) ? back.slot : prevSlot;
        const backWide = !paginate && (back?.wide ?? false);

        // Slots taken on the first page / on the later pages.
        const first = new Set<number>(reserved);
        const later = new Set<number>(reserved);
        if (banner) {
            first.add(1);
            first.add(2);
        }
        if (back) slotsOf(backSlot, backWide).forEach((s) => first.add(s));

        const pinned: { cell: T; slot: number; wide: boolean }[] = [];
        for (const cell of cells) {
            if (cell.slot === undefined) continue;
            const wide = cell.wide ?? false;
            const taken = valid(cell.slot) ? slotsOf(cell.slot, wide) : [];
            // Sits on a pagination slot: silently becomes a free cell.
            if (taken.some((s) => reserved.includes(s))) continue;
            if (taken.length === 0 || taken.some((s) => first.has(s))) {
                console.warn(
                    `ActionBar: cell "${cell.id}" cannot be pinned to slot ${cell.slot} ` +
                    '(out of range or already taken); it flows with the other cells.',
                );
                continue;
            }
            taken.forEach((s) => {
                first.add(s);
                later.add(s);
            });
            pinned.push({ cell, slot: cell.slot, wide });
        }

        const pinnedCells = new Set(pinned.map((p) => p.cell));
        return {
            pinned,
            free: cells.filter((c) => !pinnedCells.has(c)),
            firstSlots: all.filter((s) => !first.has(s)),
            laterSlots: all.filter((s) => !later.has(s)),
            backSlot,
            backWide,
        };
    };

    const build = (r: ReturnType<typeof resolve>, paginate: boolean): BarItem<T>[][] => {
        // Split the free cells into pages.
        const chunks: T[][] = [r.free.slice(0, r.firstSlots.length)];
        let rest = r.free.slice(r.firstSlots.length);
        while (rest.length > 0) {
            if (r.laterSlots.length === 0) {
                console.warn('ActionBar: no free slots after the first page; extra cells are not shown.');
                break;
            }
            chunks.push(rest.slice(0, r.laterSlots.length));
            rest = rest.slice(r.laterSlots.length);
        }

        return chunks.map((chunk, page) => {
            const slots = page === 0 ? r.firstSlots : r.laterSlots;
            const items: BarItem<T>[] = chunk.map((cell, i) => ({
                kind: 'cell',
                cell,
                slot: slots[i] ?? capacity,
                wide: false,
            }));
            for (const pin of r.pinned) items.push({ kind: 'cell', ...pin });
            if (page === 0 && banner) items.push({ kind: 'banner', slot: 1, wide: true });
            if (page === 0 && back) items.push({ kind: 'back', slot: r.backSlot, wide: r.backWide });
            if (paginate) {
                if (page > 0) items.push({ kind: 'prev', slot: prevSlot, wide: false });
                if (page < chunks.length - 1) items.push({ kind: 'next', slot: nextSlot, wide: false });
            }
            return items.sort((a, b) => a.slot - b.slot);
        });
    };

    // Everything fits on one page: no pagination, the last slots are free.
    const single = resolve(false);
    if (single.free.length <= single.firstSlots.length) return build(single, false);
    return build(resolve(true), true);
}
