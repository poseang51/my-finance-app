import { AppearanceCard } from '../../components/settings/AppearanceCard'
import { AppInfoCard } from '../../components/settings/AppInfoCard'
import { PinSettingsCard } from '../../components/security/PinSettingsCard'
import { CurrencySettingsCard } from '../../components/settings/CurrencySettingsCard'
import { BackupReminderCard, DeleteAllDataCard } from '../../components/settings/DataSettingsCards'

export function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <CurrencySettingsCard />
      <AppearanceCard />
      <PinSettingsCard />
      <BackupReminderCard />
      <AppInfoCard />
      <DeleteAllDataCard />
    </div>
  )
}
