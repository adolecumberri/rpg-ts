// Fixed values of the story chats: missions trigger chats by id, the
// story engine pushes them through its pushChat effect, and arrival
// events queue them with their battles.
import type { DialogueLine } from '../dialogue';

export type ChatDefinition = {
    id: string;
    lines: DialogueLine[];
};

export const CHATS: Record<string, ChatDefinition> = {

    caza_arrival: {
        id: 'caza_arrival',
        lines: [
            { speaker: 'Arturo', text: 'The east field... the captain was right, the grass is tall and something is moving in it.' },
            { speaker: 'Arturo', text: 'Three of them! Boars! Watch the flanks!' },
        ],
    },

    // The squad chose to leave the spectral boar alone.
    caza_spectral_left: {
        id: 'caza_spectral_left',
        lines: [
            {
                speaker: 'Captain Rodrigo', text: 'A wise call. The Order does not waste recruits on ghosts. ' +
                    'Back to camp — the hunt is over.',
            },
        ],
    },
};
