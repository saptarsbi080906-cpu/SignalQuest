import worldsRaw from './worlds.json';
import badgesRaw from './badges.json';
import world1Levels from './levels/world1.json';
import world2Levels from './levels/world2.json';
import world3Levels from './levels/world3.json';
import world4Levels from './levels/world4.json';
import world5Levels from './levels/world5.json';
import world6Levels from './levels/world6.json';
import world7Levels from './levels/world7.json';
import type { BadgeDefinition, LevelDefinition, WorldDefinition } from '../game/types';

export const WORLDS: WorldDefinition[] = worldsRaw as WorldDefinition[];
export const BADGES: BadgeDefinition[] = badgesRaw as BadgeDefinition[];

export const ALL_LEVELS: LevelDefinition[] = [
  ...(world1Levels as LevelDefinition[]),
  ...(world2Levels as LevelDefinition[]),
  ...(world3Levels as LevelDefinition[]),
  ...(world4Levels as LevelDefinition[]),
  ...(world5Levels as LevelDefinition[]),
  ...(world6Levels as LevelDefinition[]),
  ...(world7Levels as LevelDefinition[]),
];

export const LEVELS_BY_ID: Record<string, LevelDefinition> = Object.fromEntries(
  ALL_LEVELS.map((l) => [l.id, l])
);

export const WORLDS_BY_ID: Record<string, WorldDefinition> = Object.fromEntries(
  WORLDS.map((w) => [w.id, w])
);

export function getLevelsForWorld(worldId: string): LevelDefinition[] {
  return ALL_LEVELS.filter((l) => l.worldId === worldId).sort((a, b) => a.order - b.order);
}

export function getNextLevel(levelId: string): LevelDefinition | null {
  const idx = ALL_LEVELS.findIndex((l) => l.id === levelId);
  if (idx === -1 || idx + 1 >= ALL_LEVELS.length) return null;
  return ALL_LEVELS[idx + 1];
}
