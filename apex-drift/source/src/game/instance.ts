import type { Game } from './Game';

let game: Game | null = null;

export function setGame(g: Game) {
  game = g;
}

export function getGame(): Game | null {
  return game;
}
