import type { Character } from '@rpg';
import { heldJobOf, JOBS_ID } from '@core';
import type { PortraitId } from '@core';
import archerPortrait from '../../../assets/portraits/archer.webp';
import magePortrait from '../../../assets/portraits/mage.webp';
import soldierPortrait from '../../../assets/portraits/soldier.webp';
import captainPortrait from '../../../assets/portraits/captain_camp.webp';
import merchantMicePortrait from '../../../assets/portraits/comerciante_raton.webp';

export const PORTRAIT_URLS: Readonly<Record<PortraitId, string>> = {
    warrior: soldierPortrait,
    archer: archerPortrait,
    mage: magePortrait,
    captain: captainPortrait,
    merchant_mice: merchantMicePortrait,
};

function isPortraitId(id: string): id is PortraitId {
    return Object.prototype.hasOwnProperty.call(PORTRAIT_URLS, id);
}

export function resolvePortraitUrl(raw?: string): string {
    if (!raw) return '';
    return isPortraitId(raw) ? PORTRAIT_URLS[raw] : raw;
}

export function portraitUrl(id?: string): string {
    if (id && isPortraitId(id)) return PORTRAIT_URLS[id];
    return soldierPortrait;
}

export function portraitIdOf(character: Character): string {
    if (character.portraitId) return character.portraitId;
    const jobId = heldJobOf(character)?.id;
    if (jobId === JOBS_ID.ARCHER_JOB) return 'archer';
    if (jobId === JOBS_ID.MAGE_JOB) return 'mage';
    return 'warrior';
}

export function portraitIdOfJob(jobId?: string): string {
    if (jobId === JOBS_ID.ARCHER_JOB || jobId === 'archer') return 'archer';
    if (jobId === JOBS_ID.MAGE_JOB || jobId === 'healer') return 'mage';
    return 'warrior';
}

export function portraitUrlOfJob(jobId?: string): string {
    return portraitUrl(portraitIdOfJob(jobId));
}
