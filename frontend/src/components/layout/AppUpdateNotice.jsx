/* global __APP_BUILD_VERSION__ */
import { useEffect, useState } from 'react';

const checkInterval = 60_000;

export default function AppUpdateNotice() {
  const [availableVersion, setAvailableVersion] = useState(null);
  const [dismissedVersion, setDismissedVersion] = useState(null);

  useEffect(() => {
    if (!import.meta.env.PROD) return;

    const controller = new AbortController();
    let checking = false;

    const checkForUpdate = async () => {
      if (document.hidden || checking) return;
      checking = true;
      try {
        const url = new URL(`${import.meta.env.BASE_URL}version.json`, window.location.origin);
        url.searchParams.set('check', Date.now());
        const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) return;
        const { version } = await response.json();
        if (controller.signal.aborted || typeof version !== 'string' || !version) return;
        setAvailableVersion(version === __APP_BUILD_VERSION__ ? null : version);
      } catch {
        // A later check can recover from offline or an incomplete deployment.
      } finally {
        checking = false;
      }
    };

    checkForUpdate();
    const timer = window.setInterval(checkForUpdate, checkInterval);
    document.addEventListener('visibilitychange', checkForUpdate);
    window.addEventListener('focus', checkForUpdate);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkForUpdate);
      window.removeEventListener('focus', checkForUpdate);
    };
  }, []);

  if (!availableVersion || availableVersion === dismissedVersion) return null;

  return (
    <div className="fixed inset-x-3 top-[calc(theme(spacing.header)+0.5rem)] z-[110] mx-auto flex max-w-md flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white p-3 text-sm text-slate-900 shadow-lg">
      <p role="status" className="font-semibold">새 버전이 나왔어요</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-lg px-2 py-2 text-slate-600 hover:bg-slate-100"
          onClick={() => setDismissedVersion(availableVersion)}
        >
          나중에
        </button>
        <button
          type="button"
          className="rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white hover:bg-emerald-800"
          onClick={() => window.location.reload()}
        >
          최신 버전 불러오기
        </button>
      </div>
    </div>
  );
}
