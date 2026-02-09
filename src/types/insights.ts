export interface PainPoint {
  title: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
  quote?: string;  // Original quote from transcript supporting this pain point
}

export interface Process {
  name: string;
  description: string;
  steps: string[];
  inefficiencies: string[];
}

export interface Opportunity {
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  relatedPainPoints: string[];  // References to pain point titles
}

export interface ExtractionResult {
  painPoints: PainPoint[];
  processes: Process[];
  opportunities: Opportunity[];
  summary: string;  // Brief summary of the interview
}

// Server action state types
export interface ExtractionState {
  success?: boolean;
  data?: ExtractionResult;
  errors?: {
    transcript?: string[];
    _form?: string[];
  };
}
