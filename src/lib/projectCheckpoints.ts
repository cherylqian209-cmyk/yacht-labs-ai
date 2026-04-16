import {
  addDoc,
  auth,
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from '../firebase';
import type { AppSpec, ProjectCheckpoint, ProjectSpecVersion } from './appSpec';
import {
  CHECKPOINT_DOC_PATH,
  CHECKPOINTS_COLLECTION,
  SPEC_DOC_PATH,
  SPEC_VERSION_DOC_PATH,
  SPEC_VERSIONS_COLLECTION,
} from './appSpec';

export type CreateCheckpointInput = {
  projectId: string;
  versionId: string;
  versionNumber: number;
  name: string;
  description?: string;
  pinned?: boolean;
};

export async function createCheckpoint(input: CreateCheckpointInput): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in to create a checkpoint.');

  const createdAt = new Date().toISOString();
  const payload: Omit<ProjectCheckpoint, 'id'> = {
    projectId: input.projectId,
    versionId: input.versionId,
    versionNumber: input.versionNumber,
    name: input.name.trim(),
    description: input.description?.trim() ?? '',
    createdAt,
    createdBy: user.uid,
    pinned: Boolean(input.pinned),
  };

  const ref = await addDoc(collection(db, CHECKPOINTS_COLLECTION(input.projectId)), payload);
  return ref.id;
}

export async function listCheckpoints(projectId: string): Promise<ProjectCheckpoint[]> {
  const q = query(collection(db, CHECKPOINTS_COLLECTION(projectId)), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectCheckpoint, 'id'>) }));
}

export async function restoreCheckpoint(projectId: string, checkpoint: ProjectCheckpoint): Promise<AppSpec> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in to restore a checkpoint.');

  const versionRef = doc(db, SPEC_VERSION_DOC_PATH(projectId, checkpoint.versionId));
  const versionSnap = await getDoc(versionRef);
  if (!versionSnap.exists()) {
    throw new Error('The selected checkpoint version could not be found.');
  }

  const version = versionSnap.data() as ProjectSpecVersion;
  const currentSnap = await getDoc(doc(db, SPEC_DOC_PATH(projectId)));
  if (!currentSnap.exists()) {
    throw new Error('Current project spec is missing.');
  }

  const currentSpec = currentSnap.data() as AppSpec;
  const now = new Date().toISOString();
  const restoredSpec: AppSpec = {
    ...version.spec,
    version: currentSpec.version + 1,
    updatedAt: now,
    source: {
      ...version.spec.source,
      lastModifiedBy: 'playground',
    },
  };

  const newVersionId = `v${restoredSpec.version}`;
  const versionRecord: ProjectSpecVersion = {
    id: newVersionId,
    projectId,
    versionNumber: restoredSpec.version,
    spec: restoredSpec,
    createdAt: now,
    createdBy: 'playground',
    sourceVersionId: checkpoint.versionId,
  };

  await setDoc(doc(db, SPEC_DOC_PATH(projectId)), restoredSpec, { merge: false });
  await setDoc(doc(db, SPEC_VERSION_DOC_PATH(projectId, newVersionId)), versionRecord, { merge: false });

  return restoredSpec;
}

export async function deleteCheckpoint(projectId: string, checkpointId: string): Promise<void> {
  await deleteDoc(doc(db, CHECKPOINT_DOC_PATH(projectId, checkpointId)));
}

export async function renameCheckpoint(
  projectId: string,
  checkpointId: string,
  name: string,
  description?: string,
): Promise<void> {
  await updateDoc(doc(db, CHECKPOINT_DOC_PATH(projectId, checkpointId)), {
    name: name.trim(),
    description: description?.trim() ?? '',
  });
}

export async function setCheckpointPinned(
  projectId: string,
  checkpointId: string,
  pinned: boolean,
): Promise<void> {
  await updateDoc(doc(db, CHECKPOINT_DOC_PATH(projectId, checkpointId)), { pinned });
}

export async function listSpecVersions(projectId: string): Promise<ProjectSpecVersion[]> {
  const q = query(collection(db, SPEC_VERSIONS_COLLECTION(projectId)), orderBy('versionNumber', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectSpecVersion, 'id'>) }));
}
