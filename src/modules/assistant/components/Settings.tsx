import type { AssistantConfig, SpeechLanguage, ThemeMode } from '../assistant.config'
import { Icon } from './Icon'

const THEMES = [
  { mode: 'light', label: 'Light theme', content: <Icon name="sun" size={14} /> },
  { mode: 'auto', label: 'Automatic theme', content: 'Auto' },
  { mode: 'dark', label: 'Dark theme', content: <Icon name="moon" size={14} /> },
] as const

interface SettingsProps {
  themeMode: ThemeMode
  voiceResponses: boolean
  language: SpeechLanguage
  languages: AssistantConfig['languages']
  onThemeChange: (mode: ThemeMode) => void
  onVoiceResponsesChange: (enabled: boolean) => void
  onLanguageChange: (language: SpeechLanguage) => void
}

export function Settings({
  themeMode,
  voiceResponses,
  language,
  languages,
  onThemeChange,
  onVoiceResponsesChange,
  onLanguageChange,
}: SettingsProps) {
  return (
    <div className="sidebar-settings">
      <p className="section-label">Settings</p>

      <div className="settings-row">
        <span>Appearance</span>

        <div className="theme-switch">
          {THEMES.map(({ mode, label, content }) => (
            <button
              key={mode}
              type="button"
              className={themeMode === mode ? 'selected' : ''}
              onClick={() => onThemeChange(mode)}
              aria-pressed={themeMode === mode}
              aria-label={label}
              title={label}
            >
              {content}
            </button>
          ))}
        </div>
      </div>

      <div className="settings-row">
        <span>Voice responses</span>

        <button
          type="button"
          className={`voice-toggle ${voiceResponses ? 'enabled' : ''}`}
          onClick={() => onVoiceResponsesChange(!voiceResponses)}
          role="switch"
          aria-checked={voiceResponses}
          aria-label="Voice responses"
        >
          <span></span>
        </button>
      </div>

      {languages.length > 1 && (
        <label className="settings-row voice-language-setting">
          <span>Voice language</span>

          <select
            value={language}
            onChange={(event) =>
              onLanguageChange(event.target.value as SpeechLanguage)
            }
          >
            {languages.map(({ code, label }) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  )
}
