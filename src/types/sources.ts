export type SourceType = 'transcript' | 'questionnaire' | 'research' | 'document' | 'other';

export interface ClientSource {
  id: string;
  client_id: string;
  type: SourceType;
  name: string;
  content: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

/** Lightweight version for the frontend — no raw content */
export interface ClientSourceSummary {
  id: string;
  client_id: string;
  type: SourceType;
  name: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

// ── Structured interview metadata (stored in metadata JSONB) ──

export interface InterviewSpeaker {
  name: string;
  role: string | null;
  department: string | null;
  perspective: 'operativ' | 'strategisch' | 'technisch' | 'kaufmännisch' | null;
}

export interface TranscriptMetadataFields {
  // Wer?
  interviewee: InterviewSpeaker | null;
  interviewer: string | null;
  additional_participants: string[];
  // Wann?
  interview_date: string | null;
  estimated_duration_minutes: number | null;
  explicit_duration: string | null;
  // Worüber?
  summary: string | null;
  topics: string[];
  // Was kam raus?
  status: 'pending' | 'analyzing' | 'completed';
  extraction_results?: {
    pain_points: number;
    processes: number;
    opportunities: number;
    summary: string;
  };
  ausgangslage_results?: {
    total_findings: number;
    created: number;
    updated: number;
    contested: number;
    by_dimension: Record<string, number>;
    source_summary: string;
  };
  // Meta
  language: 'de' | 'en' | 'unknown';
}
