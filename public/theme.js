// Runs before the first paint so a saved theme never flashes the other one.
try {
  const theme = localStorage.getItem('tagmoth.theme')
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme
} catch { /* Storage is blocked. Follow the system theme. */ }
