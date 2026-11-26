// Fixed values for the story portraits: an id resolves to its asset.
// Unknown or missing ids fall back to the warrior portrait (the
// default profile picture).
import type { Character } from '@rpg';
import { heldJobOf, JOBS_ID } from '@core';
import archerPortrait from '../../../assets/portraits/archer.webp';
import magePortrait from '../../../assets/portraits/mage.webp';
import soldierPortrait from '../../../assets/portraits/soldier.webp';
import captainPortrait from '../../../assets/portraits/captain_camp.webp';

export const PORTRAIT_URLS: Record<string, string> = {
    warrior: soldierPortrait,
    archer: archerPortrait,
    mage: magePortrait,
    // Captain Rodrigo, the camp's commanding officer.
    captain: captainPortrait,
};

export function portraitUrl(id?: string): string {
    if (id && PORTRAIT_URLS[id]) return PORTRAIT_URLS[id];
    return soldierPortrait;
}

/**
 * The portrait key of a character: the override stamped at creation
 * (special characters keep their own picture) or, without one, the
 * held job's portrait — archers show the archer portrait, the healer
 * (the mage class) shows the mage one, everyone else the warrior.
 */
export function portraitIdOf(character: Character): string {
    if (character.portraitId) return character.portraitId;
    const jobId = heldJobOf(character)?.id;
    if (jobId === JOBS_ID.ARCHER_JOB) return 'archer';
    if (jobId === JOBS_ID.MAGE_JOB) return 'mage';
    return 'warrior';
}

/** The portrait key for a job (its class picture: soldier → warrior). */
export function portraitIdOfJob(jobId?: string): string {
    if (jobId === 'archer') return 'archer';
    if (jobId === 'healer') return 'mage';
    return 'warrior';
}

/** The portrait asset URL for a job (the class picture of that job). */
export function portraitUrlOfJob(jobId?: string): string {
    return portraitUrl(portraitIdOfJob(jobId));
}
