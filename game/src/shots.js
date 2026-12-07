// Fixed scenes behind ?shot=start|play|puzzle|end.
// Each one sets the real game state to a moment a player could actually
// reach, then freezes the animation clock, so the frame is exactly what a
// short game really looks like — and the same every time.
import { state, say } from './main.js';

const DIALOGUE = {
  play: 'Maren: “The chest by the cottage holds the oil. The key is yours — I trust you with it.”',
  puzzle: 'You cup the match against the sea wind. The oiled wick is waiting…',
  end: 'The beam sweeps out across the bay — and far below, the fishing boats turn for home.',
};

export function applyShot(shot) {
  // A fixed clock keeps waves, smoke, fireflies and the beam still.
  state.t = 12.4;
  if (shot === 'start') {
    state.screen = 'title';
    return;
  }
  state.screen = 'play';
  state.startedAt = 0;
  if (shot === 'play') {
    state.flags.chestOpen = true;
    state.flags.metMaren = true;
    state.inventory = ['key', 'matches', 'oil'];
    state.selected = 'oil';
    say(DIALOGUE.play);
    return;
  }
  if (shot === 'puzzle') {
    state.flags.chestOpen = true;
    state.flags.lampOiled = true;
    state.inventory = ['key', 'matches'];
    state.selected = 'matches';
    state.hover = 'lamp';
    say(DIALOGUE.puzzle);
    return;
  }
  if (shot === 'end') {
    state.flags.chestOpen = true;
    state.flags.lampOiled = true;
    state.flags.lampLit = true;
    state.flags.won = true;
    state.inventory = ['key', 'matches'];
    state.screen = 'won';
    state.winAt = 12.4;
    state.clicks = 14;
    say(DIALOGUE.end);
  }
}
