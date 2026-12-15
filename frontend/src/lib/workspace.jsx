/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';

const WorkspaceContext = createContext(null);
const KEY = 'workspace';

const readSaved = () => {
  try {
    const v = localStorage.getItem(KEY);
    return v && v !== 'personal' ? Number(v) : null;
  } catch {
    return null;
  }
};

export function WorkspaceProvider({ children }) {
  const { user } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [currentId, setCurrentId] = useState(readSaved);

  const refresh = useCallback(async () => {
    try {
      const data = await api('/api/workspaces');
      setWorkspaces(data.workspaces || []);
    } catch {
      setWorkspaces([]);
    } finally {
      setLoaded(true);
    }
  }, []);

  // Nạp danh sách nhóm ngay khi đăng nhập (trước đây chỉ nạp khi tải lại trang)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu bất đồng bộ, state chỉ đổi sau await
    if (user) refresh();
  }, [user, refresh]);

  const select = useCallback((id) => {
    setCurrentId(id);
    try {
      localStorage.setItem(KEY, id ? String(id) : 'personal');
    } catch {
      /* bỏ qua */
    }
  }, []);

  // Nhóm đã lưu không còn (bị xóa / bị mời ra) thì quay về "Cá nhân"
  const current = loaded ? workspaces.find((w) => w.id === currentId) || null : null;
  const effectiveId = current ? current.id : null;

  const value = useMemo(
    () => ({
      workspaces,
      loaded,
      current,
      currentId: effectiveId,
      // Vai trò trong ngữ cảnh hiện tại: link cá nhân luôn là của chính mình
      canEdit: !current || current.role === 'owner' || current.role === 'editor',
      select,
      refresh,
    }),
    [workspaces, loaded, current, effectiveId, select, refresh],
  );
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export const useWorkspace = () => useContext(WorkspaceContext);
