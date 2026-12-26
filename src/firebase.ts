import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { SaveState } from './game/types';
import { createDefaultSave, sanitizeSaveState } from './game/saveSystem';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  await ensureUserProfile(user, 'arafat');
  return user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(user: User, selectedCharacter: 'arafat' | 'rafi'): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const displayName = (user.displayName || 'Dhaka Player').slice(0, 80);
      const email = (user.email || '').slice(0, 120);
      if (!email) return;
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        selectedCharacter,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudSave(user: User): Promise<SaveState | null> {
  const path = `users/${user.uid}/saves/main`;
  try {
    const ref = doc(db, 'users', user.uid, 'saves', 'main');
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const d = snap.data();
    const def = createDefaultSave();
    return sanitizeSaveState({
      ...def,
      selectedCharacter: d.selectedCharacter,
      selectedVehicle: d.selectedVehicle,
      position: { x: d.posX, y: d.posY, z: d.posZ },
      rotationY: d.rotationY,
      health: d.health,
      stamina: d.stamina,
      money: d.money,
      activeMissionIndex: d.activeMissionIndex,
      completedMissions: d.completedMissions,
      visitedDistricts: d.visitedDistricts,
      gameTimeHours: d.gameTimeHours,
      weather: d.weather,
      cinematicCompleted: d.cinematicCompleted,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncCloudSave(user: User, state: SaveState): Promise<void> {
  const clean = sanitizeSaveState(state);
  const path = `users/${user.uid}/saves/main`;
  try {
    await ensureUserProfile(user, clean.selectedCharacter);
    const ref = doc(db, 'users', user.uid, 'saves', 'main');
    await setDoc(ref, {
      ownerId: user.uid,
      version: 1,
      selectedCharacter: clean.selectedCharacter,
      selectedVehicle: clean.selectedVehicle,
      posX: Number(clean.position.x.toFixed(2)),
      posY: Number(clean.position.y.toFixed(2)),
      posZ: Number(clean.position.z.toFixed(2)),
      rotationY: Number(clean.rotationY.toFixed(3)),
      health: Math.round(clean.health),
      stamina: Math.round(clean.stamina),
      money: Math.round(clean.money),
      activeMissionIndex: Math.round(clean.activeMissionIndex),
      completedMissions: clean.completedMissions.slice(0, 20),
      visitedDistricts: clean.visitedDistricts.slice(0, 32),
      gameTimeHours: Number(clean.gameTimeHours.toFixed(2)),
      weather: clean.weather,
      cinematicCompleted: Boolean(clean.cinematicCompleted),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
