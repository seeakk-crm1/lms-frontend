import { useEffect, useRef, useState } from 'react'
import { hasMalayalam, joinTranscripts, splitForSpeech } from './speechText'
import { toSpokenText } from './text'
import type { SpeechLanguage } from './assistant.config'

interface SpeechRecognitionEventLike {
  results: ArrayLike<{ [index: number]: { transcript: string } }>
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike
  webkitSpeechRecognition?: new () => SpeechRecognitionLike
}

// The question is sent after this much silence.
const SILENCE_MS = 2000

const MICROPHONE_ERRORS: Record<string, string> = {
  'not-allowed':
    'Microphone access is blocked. Please allow it in your browser settings.',
  'audio-capture': 'No microphone was found.',
  'no-speech': 'No speech was heard. Please try again.',
  network: 'Speech recognition needs an internet connection.',
}

interface SpeechOptions {
  language: SpeechLanguage
  voiceResponses: boolean
  onTranscript: (text: string) => void
  onQuestion: (text: string) => void
}

/** Many computers have no Malayalam voice. Edge and some phones do. */
function findMalayalamVoice(): SpeechSynthesisVoice | undefined {
  return window.speechSynthesis
    ?.getVoices?.()
    .find(({ lang }) => /^ml\b/i.test(lang))
}

export function useSpeech(options: SpeechOptions) {
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speechError, setSpeechError] = useState('')

  const optionsRef = useRef(options)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const silenceTimerRef = useRef<number | undefined>(undefined)
  const transcriptRef = useRef('')
  const playbackRef = useRef(0) // Changes whenever speaking starts or stops.

  useEffect(() => {
    optionsRef.current = options
  })

  useEffect(() => {
    // Browsers load their voices after the first request for them
    findMalayalamVoice()
  }, [])

  function stopSpeaking() {
    playbackRef.current += 1
    window.speechSynthesis?.cancel()
    setIsSpeaking(false)
  }

  // Malayalam is read aloud only if the browser has a voice for it.
  function speak(answer: string) {
    const { voiceResponses } = optionsRef.current
    const text = toSpokenText(answer)

    if (!voiceResponses || !text) return
    const malayalam = hasMalayalam(text) ? findMalayalamVoice() : undefined
    if (hasMalayalam(text) && !malayalam) return

    if (!('speechSynthesis' in window)) {
      setSpeechError('Voice playback is not supported in this browser.')
      return
    }

    window.speechSynthesis.cancel()

    // Events from an earlier answer must not affect this one.
    const playback = ++playbackRef.current
    const isCurrent = () => playback === playbackRef.current
    const parts = splitForSpeech(text)

    function speakPart(index: number) {
      const utterance = new SpeechSynthesisUtterance(parts[index])
      utterance.lang = malayalam?.lang ?? 'en-IN'
      if (malayalam) utterance.voice = malayalam
      utterance.onstart = () => {
        if (isCurrent()) setIsSpeaking(true)
      }
      utterance.onend = () => {
        if (!isCurrent()) return
        if (index + 1 < parts.length) speakPart(index + 1)
        else setIsSpeaking(false)
      }
      utterance.onerror = (event) => {
        if (!isCurrent()) return
        setIsSpeaking(false)
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
          setSpeechError('Could not play the voice response.')
        }
      }
      window.speechSynthesis.speak(utterance)
    }

    speakPart(0)
  }

  function startListening() {
    if (recognitionRef.current) return

    const speechWindow = window as SpeechRecognitionWindow
    const Recognition =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition

    if (!Recognition) {
      setSpeechError(
        'Voice input is not available in this browser. You can type your question instead.'
      )
      return
    }

    // Don't let the microphone record the assistant's own voice.
    stopSpeaking()
    setSpeechError('')
    transcriptRef.current = ''

    const recognition = new Recognition()
    recognition.lang = optionsRef.current.language
    recognition.continuous = true
    recognition.interimResults = true

    recognition.onresult = (event) => {
      transcriptRef.current = joinTranscripts(
        Array.from(event.results, (result) => result[0].transcript)
      )
      optionsRef.current.onTranscript(transcriptRef.current)

      window.clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = window.setTimeout(
        () => recognition.stop(),
        SILENCE_MS
      )
    }

    recognition.onerror = (event) => {
      transcriptRef.current = ''
      setSpeechError(
        MICROPHONE_ERRORS[event.error] ?? `Microphone error: ${event.error}`
      )
    }

    recognition.onend = () => {
      window.clearTimeout(silenceTimerRef.current)
      recognitionRef.current = null
      setIsListening(false)

      const question = transcriptRef.current
      transcriptRef.current = ''
      if (question) optionsRef.current.onQuestion(question)
    }

    try {
      recognition.start()
      recognitionRef.current = recognition
      setIsListening(true)
    } catch {
      setSpeechError('Could not start microphone. Please try again.')
    }
  }

  /** Finishes listening and sends what was heard. */
  function stopListening() {
    recognitionRef.current?.stop()
  }

  /** Stops the microphone without sending. The text stays in the input box. */
  function cancelListening() {
    const recognition = recognitionRef.current
    if (!recognition) return

    // Chrome can still deliver words after stopping; they must not be sent.
    recognition.onresult = null
    recognition.onerror = null
    recognition.onend = null
    recognition.abort()

    window.clearTimeout(silenceTimerRef.current)
    recognitionRef.current = null
    transcriptRef.current = ''
    setIsListening(false)
  }

  // Never keep listening in a hidden tab or a mobile app in the background.
  const cancelRef = useRef(cancelListening)
  useEffect(() => {
    cancelRef.current = cancelListening
  })
  useEffect(() => {
    function handleVisibility() {
      if (document.hidden) cancelRef.current()
    }

    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      cancelRef.current()
      window.speechSynthesis?.cancel()
    }
  }, [])

  return {
    isListening,
    isSpeaking,
    speechError,
    clearSpeechError: () => setSpeechError(''),
    speak,
    stopSpeaking,
    startListening,
    stopListening,
    cancelListening,
  }
}
