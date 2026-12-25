export type UserRole = 'master_admin' | 'do' | 'agent';

export type LeadStageName =
  | 'New'
  | 'Contacted'
  | 'Met'
  | 'Canvassing'
  | 'DO Meeting'
  | 'Proposal Submitted'
  | 'Policy Issued'
  | 'Lost';

export type MeetingStatus =
  | 'Pending'
  | 'Accepted'
  | 'Rejected'
  | 'Rescheduled'
  | 'Completed';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone?: string | null;
  role: UserRole;
  is_active: boolean;
  avatar_url?: string | null;
  do_id?: string | null;
  agent_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DevelopmentOfficer {
  id: string;
  profile_id?: string | null;
  do_code: string;
  full_name: string;
  email: string;
  phone: string;
  branch: string;
  region: string;
  is_active: boolean;
  joined_date: string;
  created_at: string;
  updated_at: string;
}

export interface Agent {
  id: string;
  profile_id?: string | null;
  do_id: string;
  agent_code: string;
  full_name: string;
  email: string;
  phone: string;
  city: string;
  is_active: boolean;
  joined_date: string;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  description?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LeadSource {
  id: string;
  name: string;
  description?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LeadStageConfig {
  id: string;
  name: string;
  sort_order: number;
  color: string;
  is_terminal: boolean;
  is_won: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SystemSettings {
  id: number;
  organization_name: string;
  stale_threshold_days: number;
  currency_symbol: string;
  fiscal_year_start_month: number;
  updated_by?: string | null;
  updated_at: string;
}

export interface Lead {
  id: string;
  lead_code: string;
  customer_name: string;
  mobile_number: string;
  email?: string | null;
  address?: string | null;
  city_area: string;
  occupation?: string | null;
  product_interest: string;
  lead_source: string;
  expected_annual_premium: number;
  actual_annual_premium?: number | null;
  agent_id: string;
  do_id: string;
  stage: LeadStageName;
  next_follow_up_date?: string | null;
  notes: string;
  is_archived: boolean;
  policy_issued_at?: string | null;
  last_activity_at: string;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StageHistoryEntry {
  id: string;
  lead_id: string;
  previous_stage: string | null;
  new_stage: string;
  changed_by?: string | null;
  changed_by_name?: string | null;
  notes?: string | null;
  changed_at: string;
}

export interface Visit {
  id: string;
  lead_id: string;
  visit_date: string;
  visit_notes: string;
  outcome: string;
  next_follow_up_date?: string | null;
  created_by?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface LeadNote {
  id: string;
  lead_id: string;
  content: string;
  created_by?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface Target {
  id: string;
  agent_id: string;
  do_id: string;
  month: number;
  year: number;
  target_policies: number;
  target_premium: number;
  notes?: string | null;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TargetWithProgress extends Target {
  policies_issued: number;
  issued_premium: number;
  achievement_pct: number;
  premium_achievement_pct: number;
  agent_name?: string;
  do_name?: string;
}

export interface Meeting {
  id: string;
  agent_id: string;
  do_id: string;
  lead_id?: string | null;
  purpose: string;
  preferred_at: string;
  rescheduled_at?: string | null;
  status: MeetingStatus;
  do_response_notes?: string | null;
  outcome?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppDataSnapshot {
  dos: DevelopmentOfficer[];
  agents: Agent[];
  products: Product[];
  leadSources: LeadSource[];
  leadStages: LeadStageConfig[];
  settings: SystemSettings;
  leads: Lead[];
  stageHistory: StageHistoryEntry[];
  visits: Visit[];
  leadNotes: LeadNote[];
  targets: Target[];
  meetings: Meeting[];
}

export interface LeadFilters {
  search: string;
  stage: string;
  agentId: string;
  doId: string;
  source: string;
  dateFrom: string;
  dateTo: string;
  showArchived: boolean;
  staleOnly: boolean;
  sortBy: 'created_at' | 'last_activity_at' | 'expected_annual_premium' | 'customer_name' | 'next_follow_up_date';
  sortDir: 'asc' | 'desc';
}
