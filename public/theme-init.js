// Dark mode before the page is drawn (no white flash). Same rule as src/utils/theme.ts.
// It is a separate file (not inside index.html) so the security policy can forbid inline scripts.
try {
  var theme = localStorage.getItem('myfinance.theme')
  if (theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches))
    document.documentElement.classList.add('dark')
} catch {}
