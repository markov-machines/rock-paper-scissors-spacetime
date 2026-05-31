import { credit } from "./credits";
import type { GameConfig } from "./types";

export const defaultConfig: GameConfig = {
  width: 4,
  height: 4,
  playerCount: 2,
  startingCredits: credit(2),
  creditsPerTurn: credit(1),
  maxDeferral: 2,
};

export const normalizeConfig = (config: Partial<GameConfig> = {}): GameConfig => ({
  ...defaultConfig,
  ...config,
  width: Math.max(2, Math.floor(config.width ?? defaultConfig.width)),
  height: Math.max(2, Math.floor(config.height ?? defaultConfig.height)),
  playerCount: Math.max(2, Math.floor(config.playerCount ?? defaultConfig.playerCount)),
  maxDeferral: Math.max(0, Math.floor(config.maxDeferral ?? defaultConfig.maxDeferral)),
});
