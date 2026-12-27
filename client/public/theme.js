// Runs before the first paint, so a chosen theme never flashes in the other one. Without a choice the system decides, in CSS.
try {
  const theme = localStorage.getItem('theme')
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme
} catch {}
