// quest.js — each seed sets exactly one quest, and the clue on the panel
// is always true: it names the region and the gear the quest demands.

import { Rng } from './rng.js';

export const QUESTS = {
  relic: {
    title: 'RECOVER THE RELIC',
    glyph: '$',
    targetRegion: 2,
    need: null,
    clue: 'True clue: the clapper ($) rests at the Summit, region 3. Any hand may lift it.',
    doneText: 'You lift the clapper. Below, every bell in the pass answers once.',
  },
  curse: {
    title: 'BREAK THE CURSE',
    glyph: 'O',
    targetRegion: 5,
    need: 'salt',
    clue: 'True clue: the curse seal (O) is in region 6. Only SALT breaks it.',
    doneText: 'Salt hisses on the seal. The ring cracks, and the gallery exhales.',
  },
  beast: {
    title: 'DRIVE OUT THE BEAST',
    glyph: 'M',
    targetRegion: 8,
    need: 'snare',
    clue: 'True clue: the beast (M) dens in region 9. SNARE holds it, OIL burns it.',
    doneText: 'Snared and burning, the beast crashes down the scree and is gone.',
  },
};

export function questForSeed(seed) {
  const rng = new Rng(seed + ':quest');
  const kind = ['relic', 'curse', 'beast'][rng.int(3)];
  const base = QUESTS[kind];
  return {
    kind,
    title: base.title,
    glyph: base.glyph,
    targetRegion: base.targetRegion,
    need: base.need,
    clue: base.clue,
    doneText: base.doneText,
    done: false,
    // The quest mark stands at a fixed, findable spot in its region.
    x: 19, y: 4,
  };
}
