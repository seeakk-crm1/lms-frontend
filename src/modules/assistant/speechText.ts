// Longer texts are spoken in parts: Chrome stops online voices mid-sentence
// after about 15 seconds.
const MAX_PART_LENGTH = 180

/** Splits text into short parts at sentence ends, or spaces if needed. */
export function splitForSpeech(text: string): string[] {
  const parts: string[] = []

  // A number such as "1." belongs to the words after it.
  for (const sentence of text.split(/(?<=[^\d\s][.!?:;])\s+/)) {
    const last = parts.length - 1

    if (last >= 0 && parts[last].length + sentence.length < MAX_PART_LENGTH) {
      parts[last] += ` ${sentence}`
      continue
    }

    let rest = sentence
    while (rest.length > MAX_PART_LENGTH) {
      const space = rest.lastIndexOf(' ', MAX_PART_LENGTH)
      const end = space > 0 ? space : MAX_PART_LENGTH
      parts.push(rest.slice(0, end))
      rest = rest.slice(end).trim()
    }
    if (rest) parts.push(rest)
  }

  return parts
}

/**
 * Joins what the microphone heard. Chrome on Android repeats earlier words
 * in each result ("how", "how do", "how do I"), so those are replaced.
 */
export function joinTranscripts(transcripts: string[]): string {
  const parts: string[] = []

  for (const transcript of transcripts) {
    const text = transcript.trim()
    if (!text) continue

    const previous = parts.at(-1)
    if (
      previous !== undefined &&
      `${text} `.toLowerCase().startsWith(`${previous} `.toLowerCase())
    ) {
      parts[parts.length - 1] = text
    } else {
      parts.push(text)
    }
  }

  return parts.join(' ')
}

/** The English voice cannot read Malayalam script. */
export function hasMalayalam(text: string): boolean {
  return /\p{Script=Malayalam}/u.test(text)
}
