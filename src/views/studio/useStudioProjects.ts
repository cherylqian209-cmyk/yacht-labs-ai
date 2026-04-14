import { useEffect, useRef, useState } from 'react';
import { auth, collection, db, onSnapshot, query, where } from '../../firebase';

type Params = {
  projectId: string | null;
  setSearchParams: (params: { project: string }) => void;
};

export const useStudioProjects = ({ projectId, setSearchParams }: Params) => {
  const hasAutoSelectedRef = useRef(false);
  const [projects, setProjects] = useState<any[]>([]);
  const [currentProject, setCurrentProject] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth.currentUser) {
      setLoading(false);
      return;
    }

    const loadTimeout = window.setTimeout(() => {
      setLoading(false);
      setLoadError('Project sync took too long. Please refresh or try again in a moment.');
    }, 12000);

    const q = query(collection(db, 'projects'), where('ownerId', '==', auth.currentUser.uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const loaded = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        setProjects(loaded);
        setLoadError(null);

        if (projectId) {
          const found = loaded.find((proj) => proj.id === projectId);
          setCurrentProject(found || null);
        } else if (loaded.length > 0 && !hasAutoSelectedRef.current) {
          hasAutoSelectedRef.current = true;
          const sorted = [...loaded].sort((a: any, b: any) => {
            const timeA = a.updatedAt?.seconds || a.createdAt?.seconds || 0;
            const timeB = b.updatedAt?.seconds || b.createdAt?.seconds || 0;
            return timeB - timeA;
          });
          setSearchParams({ project: sorted[0].id });
        } else {
          setCurrentProject(null);
        }

        setLoading(false);
        clearTimeout(loadTimeout);
      },
      () => {
        setLoading(false);
        setLoadError('Unable to load projects right now. Please refresh and try again.');
        clearTimeout(loadTimeout);
      }
    );

    return () => {
      clearTimeout(loadTimeout);
      unsubscribe();
    };
  }, [projectId, setSearchParams]);

  return { projects, currentProject, loading, loadError };
};
