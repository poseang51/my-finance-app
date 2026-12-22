import { Cloud, Database, Info, ShieldCheck, SlidersHorizontal, type LucideIcon } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { PinSettingsCard } from '../../components/security/PinSettingsCard'
import { AppearanceCard } from '../../components/settings/AppearanceCard'
import { AppInfoCard } from '../../components/settings/AppInfoCard'
import { SyncCard } from '../../components/settings/SyncCard'
import { MenuSettingsCard } from '../../components/settings/MenuSettingsCard'
import { CurrencySettingsCard } from '../../components/settings/CurrencySettingsCard'
import { BackupReminderCard, DeleteAllDataCard } from '../../components/settings/DataSettingsCards'
import { useLanguage } from '../../hooks/useLanguage'

type SettingsTab = 'general' | 'sync' | 'security' | 'data' | 'about'

const TABS: { id: SettingsTab; icon: LucideIcon }[] = [
  { id: 'general', icon: SlidersHorizontal },
  { id: 'sync', icon: Cloud },
  { id: 'security', icon: ShieldCheck },
  { id: 'data', icon: Database },
  { id: 'about', icon: Info },
]

// Settings are split into tabs, so each one fits on the screen without long scrolling.
// The open tab is in the address (#/settings?tab=security), so reload keeps it.
export function SettingsPage() {
  const { t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const asked = searchParams.get('tab')
  const tab: SettingsTab = TABS.find((item) => item.id === asked)?.id ?? 'general'

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 lg:flex-row lg:items-start">
      {/* Tabs: a row on phones, a list on the left on computers */}
      <nav
        aria-label={t.nav.settings}
        className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:sticky lg:top-24 lg:w-56 lg:shrink-0 lg:flex-col"
      >
        {TABS.map(({ id, icon: Icon }) => {
          const selected = id === tab
          return (
            <button
              key={id}
              type="button"
              aria-current={selected ? 'page' : undefined}
              onClick={() => setSearchParams({ tab: id }, { replace: true })}
              className={`flex shrink-0 items-center gap-2 rounded-xl last:col-span-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition ${
                selected
                  ? 'bg-primary text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary lg:border-transparent lg:bg-transparent'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.settingsTabs[id]}
            </button>
          )
        })}
      </nav>

      <div className="min-w-0 flex-1 space-y-6">
        {tab === 'general' && (
          <>
            <CurrencySettingsCard />
            <AppearanceCard />
            <MenuSettingsCard />
          </>
        )}
        {tab === 'sync' && <SyncCard />}
        {tab === 'security' && <PinSettingsCard />}
        {tab === 'data' && (
          <>
            <BackupReminderCard />
            <DeleteAllDataCard />
          </>
        )}
        {tab === 'about' && <AppInfoCard />}
      </div>
    </div>
  )
}
