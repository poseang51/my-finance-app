import { PinSettingsCard } from '../../components/security/PinSettingsCard'
import { BackupReminderCard, DeleteAllDataCard } from '../../components/settings/DataSettingsCards'

export function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PinSettingsCard />
      <BackupReminderCard />
      <DeleteAllDataCard />
    </div>
  )
}
