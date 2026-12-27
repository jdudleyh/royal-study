/** Stands in for the PWA plugin's virtual module, which only exists in a real build. */
export const update = { ready: false, install: () => Promise.resolve() };

export function useRegisterSW() {
  return { needRefresh: [update.ready], updateServiceWorker: () => update.install() };
}
