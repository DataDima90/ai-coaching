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
