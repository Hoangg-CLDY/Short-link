import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { daysAgoUtc, fillDays, todayUtc } from './format';

export const PERIODS = ['today', '7days', '30days', 'all'];

/** Gọi lại `fn` mỗi khi có liên kết được tạo / sửa / xóa ở bất kỳ đâu */
export function useLinksChanged(fn) {
  useEffect(() => {
    window.addEventListener('links:changed', fn);
    return () => window.removeEventListener('links:changed', fn);
  }, [fn]);
}

export function useLinks(workspaceId) {
  const [state, setState] = useState({ links: [], loading: true, error: null, key: null });
  const key = workspaceId ?? 'personal';

  const load = useCallback(async () => {
    try {
      const data = await api(`/api/all-links${workspaceId ? `?workspace_id=${workspaceId}` : ''}`);
      setState({ links: Array.isArray(data) ? data : [], loading: false, error: null, key });
    } catch (err) {
      setState({ links: [], loading: false, error: err, key });
    }
  }, [workspaceId, key]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu bất đồng bộ, state chỉ đổi sau await
    load();
  }, [load]);
  useLinksChanged(load);

  // Đang chuyển nhóm: coi như đang tải, không hiện dữ liệu của nhóm cũ
  const stale = state.key !== key;
  return { links: stale ? [] : state.links, loading: stale || state.loading, error: stale ? null : state.error, reload: load };
}

export function useAnalytics(code, period, workspaceId) {
  const [state, setState] = useState({ data: null, loading: true, error: null, sig: null });
  const sig = `${code}|${period}|${workspaceId ?? ''}`;

  const load = useCallback(async () => {
    const q = new URLSearchParams();
    if (period !== 'all') q.set('period', period);
    if (code === 'all' && workspaceId) q.set('workspace_id', workspaceId);
    try {
      const data = await api(`/api/analytics/${encodeURIComponent(code)}${q.toString() ? `?${q}` : ''}`);
      setState({ data, loading: false, error: null, sig });
    } catch (err) {
      setState({ data: null, loading: false, error: err, sig });
    }
  }, [code, period, workspaceId, sig]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu bất đồng bộ, state chỉ đổi sau await
    load();
  }, [load]);
  useLinksChanged(load);

  const stale = state.sig !== sig;
  return { data: stale ? null : state.data, loading: stale || state.loading, error: stale ? null : state.error, reload: load };
}

/** Chuỗi theo ngày cho biểu đồ, đã điền 0 cho ngày không có click */
export function seriesFor(period, clicksOverTime = {}) {
  const keys = Object.keys(clicksOverTime).sort();
  if (period === 'today') return fillDays(clicksOverTime, todayUtc(), todayUtc());
  if (period === '7days') return fillDays(clicksOverTime, daysAgoUtc(6), todayUtc());
  if (period === '30days') return fillDays(clicksOverTime, daysAgoUtc(29), todayUtc());
  if (!keys.length) return fillDays({}, daysAgoUtc(6), todayUtc());
  const start = keys[0] < daysAgoUtc(6) ? keys[0] : daysAgoUtc(6);
  return fillDays(clicksOverTime, start, todayUtc());
}

export const toItems = (obj = {}) => Object.entries(obj).map(([label, value]) => ({ label, value }));

/** Nhãn đứng đầu, bỏ phần giải thích trong ngoặc cho gọn ô tóm tắt: "Mobile (Điện thoại)" -> "Mobile" */
export const topOf = (obj = {}) => {
  const e = Object.entries(obj).sort((a, b) => b[1] - a[1])[0];
  return e ? e[0].replace(/\s*\(.*\)\s*$/, '') : null;
};

/** Mở hộp thoại tạo liên kết (do AppLayout giữ) từ bất kỳ trang nào */
export const openCreateLink = () => window.dispatchEvent(new CustomEvent('links:create'));
