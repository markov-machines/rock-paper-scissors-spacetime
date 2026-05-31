import { credit } from "./credits";
import type { BuiltInMapKind, GameConfig, MapKind } from "./types";

const mapKinds: BuiltInMapKind[] = ["square", "triangle", "hexagon"];

const normalizeMapKind = (mapKind: MapKind | undefined): MapKind =>
  mapKind && mapKinds.includes(mapKind as BuiltInMapKind)
    ? mapKind
    : defaultConfig.mapKind;

export const defaultConfig: GameConfig = {
  mapKind: "square",
  width: 4,
  height: 4,
  sideLength: 4,
  playerCount: 2,
  startingCredits: credit(2),
  creditsPerTurn: credit(1),
  maxDeferral: 2,
};

export const normalizeConfig = (config: Partial<GameConfig> = {}): GameConfig => ({
  ...defaultConfig,
  ...config,
  mapKind: normalizeMapKind(config.mapKind),
  width: Math.max(2, Math.floor(config.width ?? defaultConfig.width)),
  height: Math.max(2, Math.floor(config.height ?? defaultConfig.height)),
  sideLength: Math.max(2, Math.floor(config.sideLength ?? defaultConfig.sideLength)),
  playerCount: Math.max(2, Math.floor(config.playerCount ?? defaultConfig.playerCount)),
  maxDeferral: Math.max(0, Math.floor(config.maxDeferral ?? defaultConfig.maxDeferral)),
});
