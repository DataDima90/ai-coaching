export interface InsightConnection {
  painPointTitle: string;
  processName: string;
  relationship: string;
  severity: 'critical' | 'significant' | 'minor';
}

export interface ThemePainPoint {
  title: string;
  severity: 'high' | 'medium' | 'low';
  businessImpact: string;
}

export interface ThemeProcess {
  name: string;
  howAffected: string;
}

export interface ThemeOpportunity {
  title: string;
  potentialValue: string;
}

export interface StrategicTheme {
  theme: string;
  priority: 1 | 2 | 3;
  executiveSummary: string;
  painPoints: ThemePainPoint[];
  affectedProcesses: ThemeProcess[];
  opportunities: ThemeOpportunity[];
  soWhat: string;
  recommendation: string;
}

export interface StrategicSynthesis {
  themes: StrategicTheme[];
  executiveBrief: string;
  keyFindings: string[];
  connectionMatrix: InsightConnection[];
}
