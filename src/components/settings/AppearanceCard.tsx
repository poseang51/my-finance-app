import { useState } from 'react'
import { useLanguage } from '../../hooks/useLanguage'
import { getThemeChoice, setThemeChoice, type ThemeChoice } from '../../utils/theme'
import { SectionCard } from '../common/SectionCard'
import { SegmentedControl } from '../common/SegmentedControl'

// Settings: Light / Dark / Automatic (follows the device).
export function AppearanceCard() {
  const { t } = useLanguage()
  const [choice, setChoice] = useState<ThemeChoice>(getThemeChoice)

  const change = (next: ThemeChoice) => {
    setChoice(next)
    setThemeChoice(next)
  }

  return (
    <SectionCard title={t.appearance.title} subtitle={t.appearance.subtitle}>
      <SegmentedControl
        ariaLabel={t.appearance.title}
        value={choice}
        onChange={change}
        options={[
          { value: 'light', label: t.appearance.light },
          { value: 'dark', label: t.appearance.dark },
          { value: 'system', label: t.appearance.system },
        ]}
      />
    </SectionCard>
  )
}
