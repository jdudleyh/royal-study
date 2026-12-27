import { useRegisterSW } from 'virtual:pwa-register/react';

/** An installed app can stay open for days, so also look for updates when it comes back. */
function checkOnReturn(registration: ServiceWorkerRegistration | undefined): void {
  if (!registration) return;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration.update().catch(() => undefined);
  });
}

/** Makes the game work offline, and offers new versions. Shown outside play only. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_url, registration) => checkOnReturn(registration) });
  if (!needRefresh) return null;
  return (
    <div className="update" role="status">
      <span>A new version is ready.</span>
      <button type="button" className="primary" onClick={() => void updateServiceWorker()}>
        Update
      </button>
    </div>
  );
}
