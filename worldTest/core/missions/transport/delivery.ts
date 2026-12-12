import type {
    TransportCargoDelta,
    TransportCargoState,
    TransportDelivery,
    TransportRewards,
} from './types';

// Pure cargo rules. Keep every threshold here so the session, UI and tests
// cannot drift.

export function clampCargo(cargo: TransportCargoState): TransportCargoState {
    return {
        integrity: Math.max(0, Math.min(100, Math.round(cargo.integrity))),
        quantity: Math.max(0, Math.min(cargo.maxQuantity, Math.round(cargo.quantity))),
        maxQuantity: Math.max(0, Math.round(cargo.maxQuantity)),
    };
}

export function applyCargoDelta(
    cargo: TransportCargoState,
    delta: TransportCargoDelta,
): TransportCargoState {
    return clampCargo({
        ...cargo,
        integrity: cargo.integrity + (delta.integrity ?? 0),
        quantity: cargo.quantity + (delta.quantity ?? 0),
    });
}

/**
 * Ordered first-match ladder:
 *   failed: integrity < 50 OR quantity < 50%
 *   perfect: integrity >= 90 AND quantity = max
 *   good: integrity >= 70 AND quantity >= 80%
 *   deficient: otherwise (both are >= 50)
 *
 * Percentages are compared with integer cross-multiplication, so a small
 * maxQuantity (3, 7, ...) has no floating-point/rounding ambiguity.
 */
export function gradeCargo(
    cargo: TransportCargoState,
    rewards: TransportRewards,
): TransportDelivery {
    const integrity = Math.round(cargo.integrity);
    const quantity = Math.round(cargo.quantity);
    const max = Math.max(0, Math.round(cargo.maxQuantity));

    if (integrity < 50 || quantity * 100 < 50 * max) {
        return { grade: 'failed', completed: false, rewardGold: 0 };
    }
    if (integrity >= 90 && quantity === max) {
        return { grade: 'perfect', completed: true, rewardGold: rewards.perfect };
    }
    if (integrity >= 70 && quantity * 100 >= 80 * max) {
        return { grade: 'good', completed: true, rewardGold: rewards.good };
    }
    return { grade: 'deficient', completed: true, rewardGold: rewards.bad };
}
