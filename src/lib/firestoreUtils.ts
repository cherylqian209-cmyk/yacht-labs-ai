import { 
  doc, 
  getDoc as firestoreGetDoc, 
  getDocs as firestoreGetDocs, 
  onSnapshot as firestoreOnSnapshot,
  DocumentReference,
  Query,
  DocumentSnapshot,
  QuerySnapshot,
  FirestoreError,
  DocumentData
} from 'firebase/firestore';

// Basic cache for one-time reads
const readCache = new Map<string, { data: any, timestamp: number }>();
const CACHE_TTL = 30000; // 30 seconds cache for one-time reads

// instrumentation state
let readCountMinute = 0;
let lastResetTime = Date.now();
const activeListeners = new Map<string, { unsubscribe: () => void, count: number }>();

function trackRead(type: string, path: string) {
  const now = Date.now();
  if (now - lastResetTime > 60000) {
    if (readCountMinute > 0) {
      console.log(`[Firestore Status] Read volume in last minute: ${readCountMinute}`);
    }
    readCountMinute = 0;
    lastResetTime = now;
  }
  
  readCountMinute++;
  console.count(`FIRESTORE_READ:${type}`);
  console.log(`[Firestore Read] ${new Date().toISOString()} | ${type} | ${path}`);
  
  if (readCountMinute > 100) {
    console.warn(`[Firestore Warning] High read volume! ${readCountMinute} reads in the last minute. This may exhaust quota quickly.`);
  }
}

// Helper to get a stable key for queries
function getQueryKey(q: any): string {
  if (q.path) return q.path;
  // Fallback for complex queries - this is simplified
  try {
    return JSON.stringify(q._query || q);
  } catch (e) {
    return 'complex-query';
  }
}

export async function getDocCached<T = DocumentData>(docRef: DocumentReference<T>): Promise<DocumentSnapshot<T>> {
  const path = docRef.path;
  const now = Date.now();
  const cached = readCache.get(path);
  
  if (cached && (now - cached.timestamp < CACHE_TTL)) {
    return cached.data;
  }
  
  trackRead('getDoc', path);
  const snapshot = await firestoreGetDoc(docRef);
  readCache.set(path, { data: snapshot, timestamp: now });
  return snapshot;
}

export async function getDocsLimited<T = DocumentData>(q: Query<T>): Promise<QuerySnapshot<T>> {
  const path = getQueryKey(q);
  trackRead('getDocs', path);
  return await firestoreGetDocs(q);
}

export function onSnapshotTracked<T = DocumentData>(
  ref: DocumentReference<T> | Query<T>,
  onNext: (snapshot: any) => void,
  onError?: (error: FirestoreError) => void
) {
  const path = getQueryKey(ref as any);
  
  // Basic deduplication wouldn't work easily here because onNext callbacks are different.
  // But we can at least log and track how many listeners are active.
  trackRead('onSnapshot_init', path);
  
  const unsubscribe = firestoreOnSnapshot(ref as any, (snapshot: any) => {
    onNext(snapshot);
  }, onError);

  return () => {
    unsubscribe();
  };
}
