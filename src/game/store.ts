import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { ALL_LEVELS, LEVELS_BY_ID, WORLDS, getNextLevel } from '../data';
import type { GameSettings, LeaderboardEntry } from './types';
import { auth, googleProvider, mapAuthErrorMessage, testConnection } from '../lib/firebase';
import {
  loadCloudProgress,
  saveCloudLevelDoc,
  saveCloudUserAndLeaderboard,
  type CloudLevelDoc,
  type CloudUserProfile,
} from '../lib/cloudSync';

export interface AuthUserSummary {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}

export interface PendingGuestMerge {
  uid: string;
  cloudProfile: CloudUserProfile;
  cloudLevels: Record<string, CloudLevelDoc>;
  guestLevelsCount: number;
  guestXp: number;
}

let cloudSaveTimer: ReturnType<typeof setTimeout> | null = null;

export const MAX_HEARTS = 5;

export function xpForLevel(level: number): number {
  return 250 + (level - 1) * 150;
}

export function getLevelFromXp(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  let needed = xpForLevel(level);
  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = xpForLevel(level);
  }
  return {
    level,
    currentLevelXp: remaining,
    nextLevelXp: needed,
    progressPct: Math.min(100, (remaining / needed) * 100),
  };
}

function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isYesterday(prevDateKey: string, todayKey: string): boolean {
  const [py, pm, pd] = prevDateKey.split('-').map(Number);
  const [ty, tm, td] = todayKey.split('-').map(Number);
  const prev = new Date(py, pm - 1, pd).getTime();
  const today = new Date(ty, tm - 1, td).getTime();
  const diffDays = Math.round((today - prev) / (1000 * 60 * 60 * 24));
  return diffDays === 1;
}

export interface GameState {
  playerName: string;
  xp: number;
  hearts: number;
  streak: number;
  lastActiveDate: string | null;
  currentWorldId: string;
  unlockedLevelIds: string[];
  starsByLevel: Record<string, number>;
  completedLevelIds: string[];
  unlockedBadgeIds: string[];
  unlockedSandboxWorldIds: string[];
  settings: GameSettings;
  leaderboard: LeaderboardEntry[];

  // Auth & Cloud Sync state
  user: AuthUserSummary | null;
  authLoading: boolean;
  authError: string | null;
  isGuest: boolean;
  showOnLeaderboard: boolean;
  cloudSyncStatus: 'idle' | 'saving' | 'saved' | 'offline';
  pendingGuestMerge: PendingGuestMerge | null;

  // Actions
  initAuthListener: () => () => void;
  signInWithGoogle: () => Promise<void>;
  playAsGuest: () => void;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
  acceptGuestMerge: () => Promise<void>;
  declineGuestMerge: () => Promise<void>;
  toggleShowOnLeaderboard: () => Promise<void>;
  setPlayerName: (name: string) => void;
  setCurrentWorld: (worldId: string) => void;
  recordLevelComplete: (
    levelId: string,
    stars: number,
    hintsUsed: number,
    options?: { firstTry?: boolean }
  ) => {
    xpAwarded: number;
    firstTryBonus: number;
    noHintBonus: number;
    bestStars: number;
    newlyUnlockedBadges: string[];
    newlyUnlockedNextLevelId: string | null;
    isNewBestStars: boolean;
  };
  loseHeart: () => void;
  refillHearts: () => void;
  toggleMuted: () => void;
  toggleReduceMotion: () => void;
  toggleDisableHearts: () => void;
  resetProgress: () => void;
}

const DEFAULT_UNLOCKED_LEVELS = ['w1-l1'];

const INITIAL_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'local-player',
    playerName: 'You',
    xp: 0,
    level: 1,
    stars: 0,
    streak: 0,
    badgesCount: 0,
    updatedAt: getLocalDateKey(),
    isCurrentPlayer: true,
  },
];

function computeTotalStars(starsByLevel: Record<string, number>): number {
  return Object.values(starsByLevel).reduce((sum, s) => sum + s, 0);
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      playerName: 'You',
      xp: 0,
      hearts: MAX_HEARTS,
      streak: 0,
      lastActiveDate: null,
      currentWorldId: 'world-1',
      unlockedLevelIds: DEFAULT_UNLOCKED_LEVELS,
      starsByLevel: {},
      completedLevelIds: [],
      unlockedBadgeIds: [],
      unlockedSandboxWorldIds: [],
      settings: {
        muted: false,
        reduceMotion: false,
        disableHearts: false,
      },
      leaderboard: INITIAL_LEADERBOARD,
      user: null,
      authLoading: Boolean(auth),
      authError: null,
      isGuest: false,
      showOnLeaderboard: true,
      cloudSyncStatus: 'idle',
      pendingGuestMerge: null,

      initAuthListener: () => {
        if (!auth) {
          set({ authLoading: false });
          return () => undefined;
        }
        void testConnection();
        const unsub = onAuthStateChanged(auth, async (fbUser) => {
          if (!fbUser) {
            set({ user: null, authLoading: false, pendingGuestMerge: null });
            return;
          }
          const summary: AuthUserSummary = {
            uid: fbUser.uid,
            displayName: fbUser.displayName || 'Player',
            email: fbUser.email || '',
            photoURL: fbUser.photoURL || '',
          };
          set({ user: summary, authLoading: true, isGuest: false, authError: null });
          try {
            const { profile, levels } = await loadCloudProgress(fbUser.uid);
            const cur = get();
            if (!profile) {
              // First time signing in — push current local progress seamlessly or start fresh
              const newProfile: CloudUserProfile = {
                displayName: summary.displayName,
                photoURL: summary.photoURL,
                xp: cur.xp,
                streak: cur.streak,
                lastPlayedDate: cur.lastActiveDate || getLocalDateKey(),
                hearts: cur.hearts,
                badges: cur.unlockedBadgeIds,
                showOnLeaderboard: cur.showOnLeaderboard,
              };
              await saveCloudUserAndLeaderboard(fbUser.uid, newProfile);
              for (const lvlId of cur.completedLevelIds) {
                await saveCloudLevelDoc(fbUser.uid, lvlId, {
                  stars: cur.starsByLevel[lvlId] ?? 1,
                  bestScore: cur.starsByLevel[lvlId] ?? 1,
                  completedAt: new Date().toISOString(),
                  hintsUsed: 0,
                });
              }
              set({
                playerName: summary.displayName,
                authLoading: false,
                cloudSyncStatus: 'saved',
              });
            } else {
              // Existing cloud user: check if local guest has progress to merge
              if (cur.completedLevelIds.length > 0 && cur.xp > 0) {
                const hasNewerLocal =
                  cur.xp > profile.xp ||
                  cur.completedLevelIds.some(
                    (id) => (cur.starsByLevel[id] ?? 0) > (levels[id]?.stars ?? 0)
                  );
                if (hasNewerLocal) {
                  set({
                    pendingGuestMerge: {
                      uid: fbUser.uid,
                      cloudProfile: profile,
                      cloudLevels: levels,
                      guestLevelsCount: cur.completedLevelIds.length,
                      guestXp: cur.xp,
                    },
                    authLoading: false,
                  });
                  return;
                }
              }
              // Load cloud progress directly into store
              const nextStars: Record<string, number> = {};
              const nextCompleted = new Set<string>();
              const nextUnlocked = new Set<string>(DEFAULT_UNLOCKED_LEVELS);
              Object.entries(levels).forEach(([lvlId, docData]) => {
                nextStars[lvlId] = docData.stars;
                nextCompleted.add(lvlId);
                nextUnlocked.add(lvlId);
                const nextLvl = getNextLevel(lvlId);
                if (nextLvl) nextUnlocked.add(nextLvl.id);
              });
              set({
                playerName: profile.displayName || summary.displayName,
                xp: profile.xp,
                streak: profile.streak,
                lastActiveDate: profile.lastPlayedDate || null,
                hearts: profile.hearts ?? MAX_HEARTS,
                unlockedBadgeIds: profile.badges ?? [],
                showOnLeaderboard: profile.showOnLeaderboard !== false,
                starsByLevel: nextStars,
                completedLevelIds: Array.from(nextCompleted),
                unlockedLevelIds: Array.from(nextUnlocked),
                authLoading: false,
                cloudSyncStatus: 'saved',
              });
            }
          } catch {
            set({ authLoading: false, cloudSyncStatus: 'offline' });
          }
        });
        return unsub;
      },

      signInWithGoogle: async () => {
        if (!auth) {
          set({ authError: 'Firebase Auth is not configured in this environment.' });
          return;
        }
        set({ authError: null });
        try {
          await signInWithPopup(auth, googleProvider);
        } catch (err) {
          set({ authError: mapAuthErrorMessage(err) });
        }
      },

      playAsGuest: () => {
        set({ isGuest: true, authError: null });
      },

      signOutUser: async () => {
        if (auth) {
          await signOut(auth).catch(() => undefined);
        }
        set({ user: null, isGuest: false, cloudSyncStatus: 'idle', pendingGuestMerge: null });
      },

      clearAuthError: () => set({ authError: null }),

      acceptGuestMerge: async () => {
        const cur = get();
        const merge = cur.pendingGuestMerge;
        if (!merge) return;
        const mergedXp = Math.max(cur.xp, merge.cloudProfile.xp);
        const mergedStreak = Math.max(cur.streak, merge.cloudProfile.streak);
        const mergedBadges = Array.from(
          new Set([...(merge.cloudProfile.badges ?? []), ...cur.unlockedBadgeIds])
        );
        const mergedStars: Record<string, number> = {};
        const mergedCompleted = new Set<string>([
          ...cur.completedLevelIds,
          ...Object.keys(merge.cloudLevels),
        ]);
        const mergedUnlocked = new Set<string>(DEFAULT_UNLOCKED_LEVELS);
        mergedCompleted.forEach((lvlId) => {
          mergedStars[lvlId] = Math.max(
            cur.starsByLevel[lvlId] ?? 0,
            merge.cloudLevels[lvlId]?.stars ?? 0
          );
          mergedUnlocked.add(lvlId);
          const nextLvl = getNextLevel(lvlId);
          if (nextLvl) mergedUnlocked.add(nextLvl.id);
        });
        set({
          xp: mergedXp,
          streak: mergedStreak,
          unlockedBadgeIds: mergedBadges,
          starsByLevel: mergedStars,
          completedLevelIds: Array.from(mergedCompleted),
          unlockedLevelIds: Array.from(mergedUnlocked),
          pendingGuestMerge: null,
          cloudSyncStatus: 'saving',
        });
        try {
          await saveCloudUserAndLeaderboard(merge.uid, {
            displayName: cur.user?.displayName || merge.cloudProfile.displayName,
            photoURL: cur.user?.photoURL || merge.cloudProfile.photoURL,
            xp: mergedXp,
            streak: mergedStreak,
            lastPlayedDate: getLocalDateKey(),
            hearts: cur.hearts,
            badges: mergedBadges,
            showOnLeaderboard: cur.showOnLeaderboard,
          });
          for (const lvlId of mergedCompleted) {
            await saveCloudLevelDoc(merge.uid, lvlId, {
              stars: mergedStars[lvlId] ?? 1,
              bestScore: mergedStars[lvlId] ?? 1,
              completedAt: new Date().toISOString(),
              hintsUsed: merge.cloudLevels[lvlId]?.hintsUsed ?? 0,
            });
          }
          set({ cloudSyncStatus: 'saved' });
        } catch {
          set({ cloudSyncStatus: 'offline' });
        }
      },

      declineGuestMerge: async () => {
        const merge = get().pendingGuestMerge;
        if (!merge) return;
        const nextStars: Record<string, number> = {};
        const nextCompleted = new Set<string>();
        const nextUnlocked = new Set<string>(DEFAULT_UNLOCKED_LEVELS);
        Object.entries(merge.cloudLevels).forEach(([lvlId, docData]) => {
          nextStars[lvlId] = docData.stars;
          nextCompleted.add(lvlId);
          nextUnlocked.add(lvlId);
          const nextLvl = getNextLevel(lvlId);
          if (nextLvl) nextUnlocked.add(nextLvl.id);
        });
        set({
          xp: merge.cloudProfile.xp,
          streak: merge.cloudProfile.streak,
          hearts: merge.cloudProfile.hearts ?? MAX_HEARTS,
          unlockedBadgeIds: merge.cloudProfile.badges ?? [],
          showOnLeaderboard: merge.cloudProfile.showOnLeaderboard !== false,
          starsByLevel: nextStars,
          completedLevelIds: Array.from(nextCompleted),
          unlockedLevelIds: Array.from(nextUnlocked),
          pendingGuestMerge: null,
          cloudSyncStatus: 'saved',
        });
      },

      toggleShowOnLeaderboard: async () => {
        const cur = get();
        const nextVal = !cur.showOnLeaderboard;
        set({ showOnLeaderboard: nextVal });
        if (cur.user) {
          try {
            await saveCloudUserAndLeaderboard(cur.user.uid, {
              displayName: cur.user.displayName,
              photoURL: cur.user.photoURL,
              xp: cur.xp,
              streak: cur.streak,
              lastPlayedDate: cur.lastActiveDate || getLocalDateKey(),
              hearts: cur.hearts,
              badges: cur.unlockedBadgeIds,
              showOnLeaderboard: nextVal,
            });
            set({ cloudSyncStatus: 'saved' });
          } catch {
            set({ cloudSyncStatus: 'offline' });
          }
        }
      },

      setPlayerName: (name) => {
        const cleaned = name.trim().slice(0, 24) || 'You';
        set((state) => ({
          playerName: cleaned,
          leaderboard: state.leaderboard.map((entry) =>
            entry.isCurrentPlayer ? { ...entry, playerName: cleaned } : entry
          ),
        }));
      },

      setCurrentWorld: (worldId) => {
        if (WORLDS.some((w) => w.id === worldId)) {
          set({ currentWorldId: worldId });
        }
      },

      recordLevelComplete: (levelId, rawStars, hintsUsed, options) => {
        const levelDef = LEVELS_BY_ID[levelId];
        if (!levelDef) {
          return {
            xpAwarded: 0,
            firstTryBonus: 0,
            noHintBonus: 0,
            bestStars: 0,
            newlyUnlockedBadges: [],
            newlyUnlockedNextLevelId: null,
            isNewBestStars: false,
          };
        }

        const state = get();
        const stars = Math.max(1, Math.min(3, rawStars));
        const prevStars = state.starsByLevel[levelId] ?? 0;
        const isFirstCompletion = !state.completedLevelIds.includes(levelId);
        const isNewBestStars = stars > prevStars;

        // First completion earns full reward scaled gently by stars; replays only earn bonus for new star gains
        const starMultiplier = stars === 3 ? 1 : stars === 2 ? 0.85 : 0.7;
        const baseXp = isFirstCompletion
          ? Math.round(levelDef.xpReward * starMultiplier)
          : isNewBestStars
            ? (stars - prevStars) * 25
            : 15;

        const firstTryBonus = isFirstCompletion && options?.firstTry ? 40 : 0;
        const noHintBonus = isFirstCompletion && hintsUsed === 0 ? 30 : 0;
        const xpAwarded = baseXp + firstTryBonus + noHintBonus;

        const bestStars = Math.max(prevStars, stars);
        const nextStarsByLevel = {
          ...state.starsByLevel,
          [levelId]: bestStars,
        };

        const nextCompleted = isFirstCompletion
          ? [...state.completedLevelIds, levelId]
          : state.completedLevelIds;

        // Unlock next level AND if this is a world boss, explicitly unlock the next world's entry level
        const nextLevel = getNextLevel(levelId);
        let newlyUnlockedNextLevelId: string | null = null;
        const nextUnlocked = new Set(state.unlockedLevelIds);
        if (nextLevel && !nextUnlocked.has(nextLevel.id)) {
          nextUnlocked.add(nextLevel.id);
          newlyUnlockedNextLevelId = nextLevel.id;
        }
        if (levelDef.isBoss) {
          const nextWorld = WORLDS.find((w) => w.unlockRequirementWorldId === levelDef.worldId);
          if (nextWorld && nextWorld.levelIds[0]) {
            nextUnlocked.add(nextWorld.levelIds[0]);
            if (!newlyUnlockedNextLevelId) {
              newlyUnlockedNextLevelId = nextWorld.levelIds[0];
            }
          }
        }

        // Daily streak update
        const todayKey = getLocalDateKey();
        let nextStreak = state.streak;
        if (!state.lastActiveDate) {
          nextStreak = 1;
        } else if (state.lastActiveDate === todayKey) {
          nextStreak = Math.max(1, state.streak);
        } else if (isYesterday(state.lastActiveDate, todayKey)) {
          nextStreak = state.streak + 1;
        } else {
          nextStreak = 1;
        }

        // Unlock world sandbox when boss is cleared
        const nextSandboxes = new Set(state.unlockedSandboxWorldIds);
        if (levelDef.isBoss) {
          nextSandboxes.add(levelDef.worldId);
        }

        // Evaluate badge unlocks
        const totalStars = computeTotalStars(nextStarsByLevel);
        const nextBadges = new Set(state.unlockedBadgeIds);
        const newlyUnlockedBadges: string[] = [];

        const tryUnlockBadge = (badgeId: string) => {
          if (!nextBadges.has(badgeId)) {
            nextBadges.add(badgeId);
            newlyUnlockedBadges.push(badgeId);
          }
        };

        if (nextCompleted.length >= 1) tryUnlockBadge('first-lock');
        if (stars === 3 && hintsUsed === 0) tryUnlockBadge('perfectionist');
        if (nextStreak >= 3) tryUnlockBadge('streak-3');
        if (totalStars >= 15) tryUnlockBadge('star-collector');
        if (levelId === 'w1-l5') tryUnlockBadge('world-1-boss');
        if (levelId === 'w2-l5') tryUnlockBadge('world-2-boss');
        if (levelId === 'w3-l5') tryUnlockBadge('world-3-boss');
        if (levelId === 'w4-l5') tryUnlockBadge('convolution-master');
        if (levelId === 'w5-l5' || levelId === 'w5-b2') tryUnlockBadge('alias-slayer');
        if (levelId === 'w6-l5') tryUnlockBadge('pole-zero-architect');
        if (levelId === 'w7-l8') tryUnlockBadge('signal-restorer');

        const nextXp = state.xp + xpAwarded;
        const { level: playerLevel } = getLevelFromXp(nextXp);

        const updatedLeaderboard: LeaderboardEntry[] = [
          {
            id: 'local-player',
            playerName: state.playerName,
            xp: nextXp,
            level: playerLevel,
            stars: totalStars,
            streak: nextStreak,
            badgesCount: nextBadges.size,
            updatedAt: todayKey,
            isCurrentPlayer: true,
          },
          ...state.leaderboard.filter((e) => !e.isCurrentPlayer),
        ].sort((a, b) => b.xp - a.xp);

        set({
          xp: nextXp,
          streak: nextStreak,
          lastActiveDate: todayKey,
          currentWorldId: levelDef.worldId,
          starsByLevel: nextStarsByLevel,
          completedLevelIds: nextCompleted,
          unlockedLevelIds: Array.from(nextUnlocked),
          unlockedBadgeIds: Array.from(nextBadges),
          unlockedSandboxWorldIds: Array.from(nextSandboxes),
          leaderboard: updatedLeaderboard,
        });

        // Debounced cloud sync if signed in
        const activeUser = get().user;
        if (activeUser) {
          set({ cloudSyncStatus: 'saving' });
          if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
          cloudSaveTimer = setTimeout(() => {
            const latest = get();
            Promise.all([
              saveCloudUserAndLeaderboard(activeUser.uid, {
                displayName: activeUser.displayName,
                photoURL: activeUser.photoURL,
                xp: latest.xp,
                streak: latest.streak,
                lastPlayedDate: latest.lastActiveDate || todayKey,
                hearts: latest.hearts,
                badges: latest.unlockedBadgeIds,
                showOnLeaderboard: latest.showOnLeaderboard,
              }),
              saveCloudLevelDoc(activeUser.uid, levelId, {
                stars: bestStars,
                bestScore: bestStars,
                completedAt: new Date().toISOString(),
                hintsUsed,
              }),
            ])
              .then(() => set({ cloudSyncStatus: 'saved' }))
              .catch(() => set({ cloudSyncStatus: 'offline' }));
          }, 1200);
        }

        return {
          xpAwarded,
          firstTryBonus,
          noHintBonus,
          bestStars,
          newlyUnlockedBadges,
          newlyUnlockedNextLevelId,
          isNewBestStars,
        };
      },

      loseHeart: () => {
        const { settings, hearts } = get();
        if (settings.disableHearts) return;
        set({ hearts: Math.max(0, hearts - 1) });
      },

      refillHearts: () => set({ hearts: MAX_HEARTS }),

      toggleMuted: () =>
        set((state) => ({
          settings: { ...state.settings, muted: !state.settings.muted },
        })),

      toggleReduceMotion: () =>
        set((state) => ({
          settings: { ...state.settings, reduceMotion: !state.settings.reduceMotion },
        })),

      toggleDisableHearts: () =>
        set((state) => ({
          settings: { ...state.settings, disableHearts: !state.settings.disableHearts },
        })),

      resetProgress: () =>
        set((state) => ({
          xp: 0,
          hearts: MAX_HEARTS,
          streak: 0,
          lastActiveDate: null,
          currentWorldId: 'world-1',
          unlockedLevelIds: DEFAULT_UNLOCKED_LEVELS,
          starsByLevel: {},
          completedLevelIds: [],
          unlockedBadgeIds: [],
          unlockedSandboxWorldIds: [],
          leaderboard: [
            {
              id: 'local-player',
              playerName: state.playerName,
              xp: 0,
              level: 1,
              stars: 0,
              streak: 0,
              badgesCount: 0,
              updatedAt: getLocalDateKey(),
              isCurrentPlayer: true,
            },
          ],
        })),
    }),
    {
      name: 'signalquest-save-v1',
      partialize: (state) => ({
        playerName: state.playerName,
        xp: state.xp,
        hearts: state.hearts,
        streak: state.streak,
        lastActiveDate: state.lastActiveDate,
        currentWorldId: state.currentWorldId,
        unlockedLevelIds: state.unlockedLevelIds,
        starsByLevel: state.starsByLevel,
        completedLevelIds: state.completedLevelIds,
        unlockedBadgeIds: state.unlockedBadgeIds,
        unlockedSandboxWorldIds: state.unlockedSandboxWorldIds,
        settings: state.settings,
        showOnLeaderboard: state.showOnLeaderboard,
        isGuest: state.isGuest,
        leaderboard: state.leaderboard,
      }),
    }
  )
);

export function selectTotalStars(state: GameState): number {
  return computeTotalStars(state.starsByLevel);
}

export function selectMaxPossibleStars(): number {
  return ALL_LEVELS.length * 3;
}

export function isWorldUnlocked(worldId: string, unlockedLevelIds: string[]): boolean {
  const world = WORLDS.find((w) => w.id === worldId);
  if (!world) return false;
  return world.levelIds.some((id) => unlockedLevelIds.includes(id));
}
