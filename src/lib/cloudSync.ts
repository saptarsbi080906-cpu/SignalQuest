import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface CloudUserProfile {
  displayName: string;
  photoURL: string;
  xp: number;
  streak: number;
  lastPlayedDate: string;
  hearts: number;
  badges: string[];
  showOnLeaderboard: boolean;
}

export interface CloudLevelDoc {
  stars: number;
  bestScore: number;
  completedAt: string;
  hintsUsed: number;
}

export interface CloudLeaderboardDoc {
  uid: string;
  displayName: string;
  photoURL: string;
  xp: number;
}

export async function loadCloudProgress(uid: string): Promise<{
  profile: CloudUserProfile | null;
  levels: Record<string, CloudLevelDoc>;
}> {
  if (!db) return { profile: null, levels: {} };
  const userPath = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    const profile = snap.exists() ? (snap.data() as CloudUserProfile) : null;

    const levelsSnap = await getDocs(collection(db, 'users', uid, 'levels'));
    const levels: Record<string, CloudLevelDoc> = {};
    levelsSnap.forEach((d) => {
      levels[d.id] = d.data() as CloudLevelDoc;
    });
    return { profile, levels };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export async function saveCloudUserAndLeaderboard(
  uid: string,
  profile: CloudUserProfile
): Promise<void> {
  if (!db) return;
  const userPath = `users/${uid}`;
  try {
    await setDoc(doc(db, 'users', uid), {
      displayName: profile.displayName.slice(0, 64),
      photoURL: (profile.photoURL || '').slice(0, 512),
      xp: Math.max(0, Math.round(profile.xp)),
      streak: Math.max(0, Math.round(profile.streak)),
      lastPlayedDate: (profile.lastPlayedDate || '').slice(0, 32),
      hearts: Math.max(0, Math.min(5, Math.round(profile.hearts))),
      badges: profile.badges.slice(0, 50),
      showOnLeaderboard: profile.showOnLeaderboard,
    });

    if (profile.showOnLeaderboard) {
      await setDoc(doc(db, 'leaderboard', uid), {
        displayName: profile.displayName.slice(0, 64),
        photoURL: (profile.photoURL || '').slice(0, 512),
        xp: Math.max(0, Math.round(profile.xp)),
      });
    } else {
      await deleteDoc(doc(db, 'leaderboard', uid)).catch(() => undefined);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveCloudLevelDoc(
  uid: string,
  levelId: string,
  data: CloudLevelDoc
): Promise<void> {
  if (!db) return;
  const path = `users/${uid}/levels/${levelId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'levels', levelId), {
      stars: Math.max(0, Math.min(3, Math.round(data.stars))),
      bestScore: Math.max(0, Math.round(data.bestScore)),
      completedAt: data.completedAt.slice(0, 64),
      hintsUsed: Math.max(0, Math.min(3, Math.round(data.hintsUsed))),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchTopLeaderboard(): Promise<CloudLeaderboardDoc[]> {
  if (!db) return [];
  try {
    const q = query(collection(db, 'leaderboard'), orderBy('xp', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as { displayName?: string; photoURL?: string; xp?: number };
      return {
        uid: d.id,
        displayName: data.displayName ?? 'Player',
        photoURL: data.photoURL ?? '',
        xp: typeof data.xp === 'number' ? data.xp : 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}
