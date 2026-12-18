import { useEffect, useState } from 'react'
import { readSetting, saveSetting } from './storage'
import type {
  AssistantConfig,
  SpeechLanguage,
  ThemeMode,
} from './assistant.config'

function getAutomaticTheme() {
  const hour = new Date().getHours()
  return hour >= 6 && hour < 18 ? 'light' : 'dark'
}

/** Assistant settings, remembered in this browser. */
export function useSettings(config: AssistantConfig) {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = readSetting('assistant-theme')
    return saved === 'light' || saved === 'dark' || saved === 'auto'
      ? saved
      : config.defaultTheme
  })
  const [automaticTheme, setAutomaticTheme] = useState(getAutomaticTheme)
  const [voiceResponses, setVoiceResponses] = useState(
    () => readSetting('assistant-voice-responses') !== 'false'
  )
  const [language, setLanguage] = useState<SpeechLanguage>(() => {
    const saved = readSetting('assistant-speech-language')
    const match = config.languages.find(({ code }) => code === saved)
    return (match ?? config.languages[0]).code
  })

  useEffect(() => {
    const timer = window.setInterval(
      () => setAutomaticTheme(getAutomaticTheme()),
      60_000
    )
    return () => window.clearInterval(timer)
  }, [])

  return {
    theme: themeMode === 'auto' ? automaticTheme : themeMode,
    themeMode,
    voiceResponses,
    language,
    setThemeMode(mode: ThemeMode) {
      saveSetting('assistant-theme', mode)
      setThemeMode(mode)
    },
    setVoiceResponses(enabled: boolean) {
      saveSetting('assistant-voice-responses', String(enabled))
      setVoiceResponses(enabled)
    },
    setLanguage(value: SpeechLanguage) {
      saveSetting('assistant-speech-language', value)
      setLanguage(value)
    },
  }
}
