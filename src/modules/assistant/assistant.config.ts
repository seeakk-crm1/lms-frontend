export type ThemeMode = 'auto' | 'light' | 'dark'
export type SpeechLanguage = 'en-IN' | 'ml-IN'
export type AssistantMode = 'off' | 'mock' | 'live'

export interface AssistantConfig {
  userName: string
  assistantName: string
  welcomeMessage: string
  logoUrl: string
  /** Undefined keeps the standard SEEAKK colours */
  brandColor: string | undefined
  defaultTheme: ThemeMode
  languages: { code: SpeechLanguage; label: string }[]
}

/**
 * off:  the assistant is not shown. Used when VITE_ASSISTANT_MODE is missing.
 * mock: made-up answers for development, without any server.
 * live: the CRM backend.
 */
export const assistantMode: AssistantMode =
  import.meta.env.VITE_ASSISTANT_MODE === 'mock'
    ? 'mock'
    : import.meta.env.VITE_ASSISTANT_MODE === 'live'
      ? 'live'
      : 'off'

// Each company will be able to change these from the CRM's settings.
export const defaultConfig: Omit<AssistantConfig, 'userName'> = {
  assistantName: 'AI Assistant',
  welcomeMessage: "I'm your AI CRM Assistant. How can I help you today?",
  logoUrl: '/assistant/robot-mascot.webp',
  brandColor: undefined,
  defaultTheme: 'auto',
  languages: [
    { code: 'en-IN', label: 'English' },
    { code: 'ml-IN', label: 'Malayalam' },
  ],
}

/** Black or white, whichever is easier to read on the given colour. */
export function readableTextColor(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue

  return luminance > 0.4 ? '#0b1526' : '#ffffff'
}
