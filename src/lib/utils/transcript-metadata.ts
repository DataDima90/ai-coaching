/**
 * Extracts berater-relevant metadata from interview transcripts.
 * Detects speakers, estimates duration, identifies language and date.
 */

export interface TranscriptMetadata {
  speakers: string[];
  estimated_duration_minutes: number | null;
  explicit_duration: string | null;
  interview_date: string | null;
  language: 'de' | 'en' | 'unknown';
}

// Common speaker patterns in interview transcripts
const SPEAKER_PATTERNS = [
  // "Interviewer:" / "Interviewpartner:" style
  /^(Interviewer|Interviewpartner|Moderator|Gesprächspartner|Befragter|Befragte)\s*:/m,
  // "Name (Role):" — e.g. "Hans Mueller (CEO):"
  /^([A-ZÄÖÜ][a-zäöüß]+(?:\s[A-ZÄÖÜ][a-zäöüß]+){0,2})\s*\([^)]+\)\s*:/gm,
  // "Name:" at start of line — e.g. "Hans Mueller:"
  /^([A-ZÄÖÜ][a-zäöüß]+(?:\s[A-ZÄÖÜ][a-zäöüß]+){0,2})\s*:/gm,
  // "[Name]:" — e.g. "[Hans Mueller]:"
  /^\[([^\]]+)\]\s*:/gm,
  // "Speaker 1:" / "Sprecher 1:" style
  /^(Speaker|Sprecher)\s*\d+\s*:/gm,
];

// Duration patterns
const DURATION_PATTERNS = [
  /(?:Dauer|Duration|Interviewdauer|Gesprächsdauer)\s*[:=]\s*(.+)/i,
  /(\d+)\s*(?:Minuten|minutes|min)/i,
  /(\d{1,2}):(\d{2})\s*(?:h|Stunden|hours)?/i,
];

// Date patterns (German and English)
const DATE_PATTERNS = [
  /(?:Datum|Date|Interviewdatum)\s*[:=]\s*(\d{1,2}[./]\d{1,2}[./]\d{2,4})/i,
  /(\d{1,2})\.\s*(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s*(\d{4})/i,
  /(\d{1,2})\s*(January|February|March|April|May|June|July|August|September|October|November|December)\s*(\d{4})/i,
];

// Average speech rate: ~130 words/min German, ~150 words/min English
const SPEECH_RATE = { de: 130, en: 150, unknown: 140 };

export function parseTranscriptMetadata(content: string): TranscriptMetadata {
  const wordCount = content.split(/\s+/).filter(Boolean).length;
  const language = detectLanguage(content);
  const speakers = extractSpeakers(content);
  const { explicit, minutes } = extractDuration(content);
  const estimatedMinutes = minutes ?? Math.round(wordCount / SPEECH_RATE[language]);
  const interviewDate = extractDate(content);

  return {
    speakers,
    estimated_duration_minutes: estimatedMinutes > 0 ? estimatedMinutes : null,
    explicit_duration: explicit,
    interview_date: interviewDate,
    language,
  };
}

function extractSpeakers(content: string): string[] {
  const speakers = new Set<string>();

  // Check first 20 lines for header-style metadata
  const headerLines = content.split('\n').slice(0, 20);
  for (const line of headerLines) {
    const participantMatch = line.match(
      /(?:Teilnehmer|Participants|Gesprächsteilnehmer|Interviewpartner|Sprecher|Anwesend)\s*[:=]\s*(.+)/i
    );
    if (participantMatch) {
      const names = participantMatch[1].split(/[,;]|\s+und\s+|\s+and\s+/);
      for (const name of names) {
        const trimmed = name.trim();
        if (trimmed && trimmed.length > 1 && trimmed.length < 60) {
          speakers.add(trimmed);
        }
      }
    }
  }

  // Find speaker patterns in the body
  for (const pattern of SPEAKER_PATTERNS) {
    const regex = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
    let match;
    while ((match = regex.exec(content)) !== null) {
      const speaker = match[1]?.trim();
      if (speaker && speaker.length > 1 && speaker.length < 50) {
        const lower = speaker.toLowerCase();
        if (!['hinweis', 'anmerkung', 'note', 'beispiel', 'example', 'frage', 'antwort', 'zusammenfassung'].includes(lower)) {
          speakers.add(speaker);
        }
      }
    }
  }

  return Array.from(speakers);
}

function extractDuration(content: string): { explicit: string | null; minutes: number | null } {
  for (const pattern of DURATION_PATTERNS) {
    const match = content.match(pattern);
    if (match) {
      if (match[0].match(/\d+\s*(?:Minuten|minutes|min)/i)) {
        const mins = parseInt(match[1]);
        if (mins > 0 && mins < 600) {
          return { explicit: match[0].trim(), minutes: mins };
        }
      }
      if (match[2]) {
        const hours = parseInt(match[1]);
        const mins = parseInt(match[2]);
        const total = hours * 60 + mins;
        if (total > 0 && total < 600) {
          return { explicit: match[0].trim(), minutes: total };
        }
      }
      return { explicit: match[1]?.trim() ?? match[0].trim(), minutes: null };
    }
  }
  return { explicit: null, minutes: null };
}

function extractDate(content: string): string | null {
  const header = content.split('\n').slice(0, 30).join('\n');
  for (const pattern of DATE_PATTERNS) {
    const match = header.match(pattern);
    if (match) {
      return match[0].replace(/(?:Datum|Date|Interviewdatum)\s*[:=]\s*/i, '').trim();
    }
  }
  return null;
}

function detectLanguage(content: string): 'de' | 'en' | 'unknown' {
  const sample = content.slice(0, 2000).toLowerCase();
  const germanMarkers = ['und', 'der', 'die', 'das', 'ist', 'wir', 'nicht', 'auch', 'für', 'mit', 'dann'];
  const englishMarkers = ['the', 'and', 'that', 'this', 'with', 'for', 'not', 'are', 'but', 'have', 'from'];
  const germanCount = germanMarkers.filter((w) => sample.includes(` ${w} `)).length;
  const englishCount = englishMarkers.filter((w) => sample.includes(` ${w} `)).length;
  if (germanCount > englishCount + 2) return 'de';
  if (englishCount > germanCount + 2) return 'en';
  return germanCount >= englishCount ? 'de' : 'en';
}
