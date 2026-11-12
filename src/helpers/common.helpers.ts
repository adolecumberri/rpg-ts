export function uniqueId() {
    return String(Math.floor(Math.random() * Math.floor(Math.random() * Date.now())));
}

/** Clamps hp/totalHp and derives the isAlive flag. */
export function lifeCheckHelper({ hp = 0, totalHp = 0, clamped = false }: {
    hp?: number;
    totalHp?: number;
    clamped?: boolean;
}) {
    const newTotalHp = Math.max(1, totalHp);
    let newHp = Math.max(0, hp);

    if (clamped && hp > totalHp) {
        newHp = totalHp;
    }

    return {
        hp: newHp,
        isAlive: newHp > 0 ? 1 : 0,
        totalHp: newTotalHp,
    };
}

