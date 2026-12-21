import { CloudOff, RefreshCw, X } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useLanguage } from '../../hooks/useLanguage'

// Registers the service worker and shows a small message:
// - "works offline" the first time the app is saved on the device;
// - "new version ready" when you have built a new version. The new version is
//   used only after you press "Update now", so nothing changes in the middle of your work.
export function UpdatePrompt() {
  const { t } = useLanguage()
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    // The browser checks for a new version only when the app is opened fresh.
    // An installed app on iPhone/iPad is often just "woken up" from the background,
    // so we also check each time the app comes back to the screen, and every hour.
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => {})
      }
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
      setInterval(check, 60 * 60 * 1000)
    },
  })

  if (!offlineReady && !needRefresh) return null

  const close = () => {
    setOfflineReady(false)
    setNeedRefresh(false)
  }

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl bg-navy p-4 text-sm text-white shadow-xl lg:bottom-6 print:hidden"
    >
      {needRefresh ? <RefreshCw className="mt-0.5 h-5 w-5 shrink-0" /> : <CloudOff className="mt-0.5 h-5 w-5 shrink-0" />}
      <div className="min-w-0 flex-1">
        <p>{needRefresh ? t.pwa.updateReady : t.pwa.offlineReady}</p>
        {needRefresh && (
          <button
            type="button"
            onClick={() => void updateServiceWorker(true)}
            className="mt-2 rounded-lg bg-primary px-3 py-1.5 font-semibold transition hover:bg-blue-700"
          >
            {t.pwa.reload}
          </button>
        )}
      </div>
      <button type="button" onClick={close} aria-label={t.pwa.close} className="text-slate-400 hover:text-white">
        <X className="h-5 w-5" />
      </button>
    </div>
  )
}
