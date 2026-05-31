import type { RpsObject } from "./types";

const beatsMap: Record<RpsObject, RpsObject> = {
  rock: "scissors",
  paper: "rock",
  scissors: "paper",
};

export const rpsObjects: RpsObject[] = ["rock", "paper", "scissors"];

export const objectLabel = (object: RpsObject): string =>
  object.charAt(0).toUpperCase() + object.slice(1);

export const beats = (attacker: RpsObject, defender: RpsObject): boolean =>
  beatsMap[attacker] === defender;

export const winningObject = (first: RpsObject, second: RpsObject): RpsObject | null => {
  if (first === second) {
    return null;
  }
  return beats(first, second) ? first : second;
};
