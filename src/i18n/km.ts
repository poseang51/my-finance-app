import type { Translations } from './en'

// Khmer translations.
// The type "Translations" makes TypeScript show an error if a key is missing or misspelled.

export const km: Translations = {
  app: {
    name: 'MY FINANCE APP',
    tagline: 'កម្មវិធីគ្រប់គ្រងហិរញ្ញវត្ថុផ្ទាល់ខ្លួន',
    version: 'កំណែ',
    offlineReady: 'ដំណើរការដោយគ្មានអ៊ីនធឺណិត',
  },
  language: {
    label: 'ភាសា',
    switchTo: 'English',
  },
  nav: {
    mainMenu: 'ម៉ឺនុយមេ',
    dashboard: 'ផ្ទាំងគ្រប់គ្រង',
    transactions: 'ប្រតិបត្តិការ',
    transfer: 'ផ្ទេរប្រាក់',
    accounts: 'គណនី',
    categories: 'ប្រភេទ',
    budgets: 'ថវិកា',
    savings: 'គោលដៅសន្សំ',
    reports: 'របាយការណ៍',
    backup: 'បម្រុងទុក និងស្ដារ',
    settings: 'ការកំណត់',
    addIncome: 'បន្ថែមចំណូល',
    addExpense: 'បន្ថែមចំណាយ',
    more: 'ច្រើនទៀត',
    quickAdd: 'បន្ថែមរហ័ស',
    moreMenu: 'ទំព័រផ្សេងទៀត',
    close: 'បិទ',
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
  comingSoon: {
    title: 'ទំព័រនេះកំពុងត្រូវបានបង្កើត',
    description: 'យើងនឹងបង្កើតទំព័រនេះនៅ',
    backToDashboard: 'ត្រឡប់ទៅផ្ទាំងគ្រប់គ្រង',
  },
  notFound: {
    title: 'រកមិនឃើញទំព័រ',
    description: 'ទំព័រដែលអ្នកកំពុងស្វែងរកមិនមានទេ។',
  },
}