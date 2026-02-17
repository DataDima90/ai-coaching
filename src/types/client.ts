// Consulting process milestones: Onboarding -> WS1 -> WS2 -> WS3 -> Umsetzung
export type MilestoneStep = 'onboarding' | 'ws1' | 'ws2' | 'ws3' | 'umsetzung';

export const MILESTONE_STEPS: MilestoneStep[] = [
  'onboarding', 'ws1', 'ws2', 'ws3', 'umsetzung'
];

export const MILESTONE_LABELS: Record<MilestoneStep, string> = {
  onboarding: 'Onboarding',
  ws1: 'WS1',
  ws2: 'WS2',
  ws3: 'WS3',
  umsetzung: 'Umsetzung',
};

// Status of each milestone step
export type MilestoneStatus = 'done' | 'current' | 'future';

export interface Client {
  id: string;               // UUID from Supabase
  name: string;             // Company/client name
  industry: string | null;   // Industry sector (optional)
  current_milestone: MilestoneStep;  // Which step is current
  is_active: boolean;       // For DASH-03: active vs inactive card styling
  assigned_berater_id: string | null; // Assigned consultant
  created_at: string;       // ISO timestamp
  updated_at: string;       // ISO timestamp
}

export interface ClientWithBerater extends Client {
  berater_name?: string;    // Resolved berater name for display
  contact_name?: string;    // Primary contact name
  contact_role?: string;    // Primary contact role
  contact_email?: string;   // Primary contact email
}

// Primary contact info for client creation
export interface PrimaryContactInput {
  name: string;
  role: string;
  email: string;
}

// Input for creating a new client
export interface CreateClientInput {
  name: string;
  industry: string;
  primaryContact?: PrimaryContactInput;
}
