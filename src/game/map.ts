import type {
  GameConfig,
  GameMap,
  MapBounds,
  MapKind,
  Point,
  TileDefinition,
  TileGeometry,
  TileId,
  TileOccupancy,
} from "./types";

export type PolygonTileDefinition = {
  id: TileId;
  x: number;
  y: number;
  points: Point[];
};

type BuiltTileMap = {
  map: GameMap;
  tiles: Record<TileId, TileOccupancy>;
};

type TileDraft = Omit<PolygonTileDefinition, "points"> & {
  geometry: TileGeometry;
};

const triangleHeight = Math.sqrt(3) / 2;
const hexRadius = 0.56;

export const tileId = (x: number, y: number): TileId => `${x},${y}`;
export const triangleTileId = (x: number, y: number, half: "a" | "b"): TileId =>
  `tri:${x},${y},${half}`;
export const hexTileId = (x: number, y: number): TileId => `hex:${x},${y}`;

const polygonCenter = (points: Point[]): Point => ({
  x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
  y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
});

const pointsToGeometry = (points: Point[]): TileGeometry => ({
  center: polygonCenter(points),
  points,
});

const tileFromDraft = (draft: TileDraft): TileDefinition => ({
  ...draft,
  neighbors: [],
});

const numberKey = (value: number): string => {
  const rounded = Math.round(value * 1_000_000) / 1_000_000;
  return Object.is(rounded, -0) ? "0" : String(rounded);
};

const pointKey = (point: Point): string => `${numberKey(point.x)},${numberKey(point.y)}`;

const edgeKey = (first: Point, second: Point): string => {
  const edge = [pointKey(first), pointKey(second)].sort();
  return `${edge[0]}|${edge[1]}`;
};

const connectSharedEdges = (
  tiles: Record<TileId, TileDefinition>,
): Record<TileId, TileDefinition> => {
  const edgeOwners = new Map<string, TileId[]>();

  for (const tile of Object.values(tiles)) {
    tile.geometry.points.forEach((point, index, points) => {
      const nextPoint = points[(index + 1) % points.length];
      const key = edgeKey(point, nextPoint);
      edgeOwners.set(key, [...(edgeOwners.get(key) ?? []), tile.id]);
    });
  }

  const neighborsByTile = new Map<TileId, Set<TileId>>();
  for (const tileId of Object.keys(tiles)) {
    neighborsByTile.set(tileId, new Set());
  }

  for (const owners of edgeOwners.values()) {
    for (const owner of owners) {
      const ownerNeighbors = neighborsByTile.get(owner);
      for (const neighbor of owners) {
        if (neighbor !== owner) {
          ownerNeighbors?.add(neighbor);
        }
      }
    }
  }

  return Object.fromEntries(
    Object.entries(tiles).map(([id, tile]) => [
      id,
      {
        ...tile,
        neighbors: Array.from(neighborsByTile.get(id) ?? []).sort(),
      },
    ]),
  );
};

const boundsFromTiles = (tiles: Record<TileId, TileDefinition>): MapBounds => {
  const points = Object.values(tiles).flatMap((tile) => tile.geometry.points);
  return {
    minX: Math.min(...points.map((point) => point.x)),
    minY: Math.min(...points.map((point) => point.y)),
    maxX: Math.max(...points.map((point) => point.x)),
    maxY: Math.max(...points.map((point) => point.y)),
  };
};

const squaredDistance = (first: Point, second: Point): number =>
  (first.x - second.x) ** 2 + (first.y - second.y) ** 2;

const cornerStartTileIds = (
  tiles: Record<TileId, TileDefinition>,
  bounds: MapBounds,
): TileId[] => {
  const targets: Point[] = [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY },
  ];
  const unused = new Set(Object.keys(tiles));

  return targets.flatMap((target) => {
    const closest = Array.from(unused).sort(
      (first, second) =>
        squaredDistance(tiles[first].geometry.center, target) -
          squaredDistance(tiles[second].geometry.center, target) ||
        first.localeCompare(second),
    )[0];

    if (!closest) {
      return [];
    }
    unused.delete(closest);
    return closest;
  });
};

export const buildPolygonMap = (
  kind: MapKind,
  name: string,
  width: number,
  height: number,
  definitions: PolygonTileDefinition[],
  sideLength: number | null = null,
): BuiltTileMap => {
  const drafts = definitions.map((definition) => ({
    id: definition.id,
    x: definition.x,
    y: definition.y,
    geometry: pointsToGeometry(definition.points),
  }));
  const mapTiles = connectSharedEdges(
    Object.fromEntries(drafts.map((draft) => [draft.id, tileFromDraft(draft)])),
  );
  const bounds = boundsFromTiles(mapTiles);
  const startTileIds = cornerStartTileIds(mapTiles, bounds);
  const tiles = Object.fromEntries(
    Object.keys(mapTiles).map((id) => [id, { id, owner: null, object: null }]),
  );

  return {
    map: {
      kind,
      name,
      width,
      height,
      sideLength,
      bounds,
      startTileIds,
      tiles: mapTiles,
    },
    tiles,
  };
};

export const generateSquareMap = (width: number, height: number): BuiltTileMap => {
  const definitions: PolygonTileDefinition[] = [];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      definitions.push({
        id: tileId(x, y),
        x,
        y,
        points: [
          { x, y },
          { x: x + 1, y },
          { x: x + 1, y: y + 1 },
          { x, y: y + 1 },
        ],
      });
    }
  }

  return buildPolygonMap("square", "Square", width, height, definitions);
};

const trianglePoint = (sideLength: number, row: number, col: number): Point => ({
  x: (sideLength - row) / 2 + col,
  y: row * triangleHeight,
});

export const generateTriangleMap = (sideLength: number): BuiltTileMap => {
  const definitions: PolygonTileDefinition[] = [];

  for (let row = 0; row < sideLength; row += 1) {
    for (let col = 0; col <= row; col += 1) {
      definitions.push({
        id: triangleTileId(col, row, "a"),
        x: col * 2,
        y: row,
        points: [
          trianglePoint(sideLength, row, col),
          trianglePoint(sideLength, row + 1, col + 1),
          trianglePoint(sideLength, row + 1, col),
        ],
      });
    }

    for (let col = 0; col < row; col += 1) {
      definitions.push({
        id: triangleTileId(col, row, "b"),
        x: col * 2 + 1,
        y: row,
        points: [
          trianglePoint(sideLength, row, col),
          trianglePoint(sideLength, row, col + 1),
          trianglePoint(sideLength, row + 1, col + 1),
        ],
      });
    }
  }

  return buildPolygonMap("triangle", "Triangle", sideLength, sideLength, definitions, sideLength);
};

const hexCorner = (center: Point, index: number): Point => {
  const angle = (Math.PI / 180) * (60 * index);
  return {
    x: center.x + hexRadius * Math.cos(angle),
    y: center.y + hexRadius * Math.sin(angle),
  };
};

export const generateHexagonMap = (sideLength: number): BuiltTileMap => {
  const definitions: PolygonTileDefinition[] = [];
  const hexHeight = Math.sqrt(3) * hexRadius;
  const radius = sideLength - 1;

  for (let q = -radius; q <= radius; q += 1) {
    const minR = Math.max(-radius, -q - radius);
    const maxR = Math.min(radius, -q + radius);

    for (let r = minR; r <= maxR; r += 1) {
      const center = {
        x: hexRadius * 1.5 * q,
        y: hexHeight * (r + q / 2),
      };

      definitions.push({
        id: hexTileId(q, r),
        x: q,
        y: r,
        points: Array.from({ length: 6 }, (_, index) => hexCorner(center, index)),
      });
    }
  }

  const diameter = sideLength * 2 - 1;
  return buildPolygonMap("hexagon", "Hexagon", diameter, diameter, definitions, sideLength);
};

export const generateTileMap = (
  config: Pick<GameConfig, "mapKind" | "width" | "height" | "sideLength">,
): BuiltTileMap => {
  switch (config.mapKind) {
    case "triangle":
      return generateTriangleMap(config.sideLength);
    case "hexagon":
      return generateHexagonMap(config.sideLength);
    case "square":
    default:
      return generateSquareMap(config.width, config.height);
  }
};

export const countOwnedTiles = (
  tiles: Record<TileId, TileOccupancy>,
  playerId: string,
): number => Object.values(tiles).filter((tile) => tile.owner === playerId).length;
