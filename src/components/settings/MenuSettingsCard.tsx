import { useLiveQuery } from 'dexie-react-hooks'
import { useLanguage } from '../../hooks/useLanguage'
import { getSetting, setSetting } from '../../services/settingsService'
import { SectionCard } from '../common/SectionCard'
import { SegmentedControl } from '../common/SegmentedControl'

// Settings: show or hide the Sales menu (for people who do not sell anything).
// Hiding it deletes nothing: your quotations and invoices stay, and come back when you show it again.
export function MenuSettingsCard() {
  const { t } = useLanguage()
  const show = useLiveQuery(() => getSetting('showSalesMenu'))
  if (show === undefined) return null

  return (
    <SectionCard title={t.menuSettings.title} subtitle={t.menuSettings.subtitle}>
      <SegmentedControl
        ariaLabel={t.menuSettings.title}
        value={show ? 'show' : 'hide'}
        onChange={(value) => void setSetting('showSalesMenu', value === 'show')}
        options={[
          { value: 'show', label: t.menuSettings.show },
          { value: 'hide', label: t.menuSettings.hide },
        ]}
      />
      <p className="mt-3 text-xs text-slate-500">{t.menuSettings.hint}</p>
    </SectionCard>
  )
}
