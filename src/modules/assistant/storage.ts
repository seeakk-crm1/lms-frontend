// Some mobile WebViews and private windows turn storage off. Settings then
// last until the page is closed, instead of stopping the app from loading.

export function readSetting(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function saveSetting(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Nothing to do: the setting still applies to this visit.
  }
}
