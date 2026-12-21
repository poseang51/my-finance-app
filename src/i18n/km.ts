import type { Translations } from './en'

// Khmer translations.
// The type "Translations" makes TypeScript show an error if a key is missing or misspelled.

export const km: Translations = {
  app: {
    name: 'MY FINANCE APP',
    tagline: 'កម្មវិធីគ្រប់គ្រងហិរញ្ញវត្ថុផ្ទាល់ខ្លួន',
  },
  language: {
    label: 'ភាសា',
    switchTo: 'English',
  },
  welcome: {
    eyebrow: 'ការគ្រប់គ្រងហិរញ្ញវត្ថុផ្ទាល់ខ្លួន',
    title: 'សូមស្វាគមន៍មកកាន់ MY FINANCE APP',
    description:
      'កត់ត្រាចំណូល ចំណាយ និងតាមដានសមតុល្យប្រចាំថ្ងៃ ជាប្រាក់ដុល្លារ (USD) និងប្រាក់រៀល (KHR)។ ទិន្នន័យទាំងអស់រក្សាទុកនៅលើឧបករណ៍របស់អ្នកតែប៉ុណ្ណោះ។',
    offlineFirst: 'ដំណើរការដោយគ្មានអ៊ីនធឺណិត',
    dataOnDevice: 'ទិន្នន័យនៅលើឧបករណ៍នេះតែប៉ុណ្ណោះ',
    currencies: 'USD + KHR',
  },
  summary: {
    totalBalance: 'សមតុល្យសរុប',
    totalIncome: 'ចំណូលសរុប',
    totalExpenses: 'ចំណាយសរុប',
    netSavings: 'សន្សំសុទ្ធ',
  },
  setup: {
    title: 'ការរៀបចំ Development Environment',
    subtitle: 'Phase 2 – Development Environment',
  },
  footer: {
    builtWith: 'បង្កើតដោយ React, TypeScript, Vite និង Tailwind CSS',
  },
}