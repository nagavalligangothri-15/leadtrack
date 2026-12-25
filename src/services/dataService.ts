import { supabase, isDemoMode } from '@/lib/supabase';
import { createDemoSeedData } from '@/lib/demoSeed';
import { canUserAccessLead, canUserArchiveLead, canUserManageAdmin, canUserManageTeam } from '@/utils/calculations';
import type {
  Agent,
  AppDataSnapshot,
  DevelopmentOfficer,
  Lead,
  LeadNote,
  LeadSource,
  LeadStageConfig,
  LeadStageName,
  Meeting,
  MeetingStatus,
  Product,
  Profile,
  StageHistoryEntry,
  SystemSettings,
  Target,
  Visit
} from '@/types';

const DEMO_STORAGE_KEY = 'leadtrack_demo_data_v1';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function assertServiceMode(): void {
  if (!isDemoMode && !supabase) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY before using LeadTrack.');
  }
}

function leadWriteError(error: { code?: string; message: string; details?: string | null }): Error {
  if (error.code === '23505' && error.message.includes('idx_leads_unique_do_mobile')) {
    return new Error('A lead with this mobile number already exists in your Development Officer team.');
  }
  if (error.code === '23514' && error.message.includes('leads_issued_requires_actual_premium')) {
    return new Error('Enter the actual annual premium when issuing a policy.');
  }
  return new Error(error.message);
}

function duplicateLeadInTeam(store: AppDataSnapshot, doId: string, mobile: string, excludeId?: string): boolean {
  return store.leads.some(
    (lead) =>
      lead.id !== excludeId &&
      lead.do_id === doId &&
      lead.mobile_number === mobile
  );
}

function loadDemoStore(): AppDataSnapshot {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const store = JSON.parse(raw) as AppDataSnapshot;
      const seededActuals = new Map(
        createDemoSeedData().leads.map((lead) => [lead.id, lead.actual_annual_premium ?? null])
      );
      store.leads = store.leads.map((lead) => ({
        ...lead,
        actual_annual_premium:
          lead.actual_annual_premium === undefined
            ? lead.stage === 'Policy Issued'
              ? seededActuals.get(lead.id) ?? null
              : null
            : lead.actual_annual_premium
      }));
      return store;
    }
  } catch {
    // Corrupted storage; regenerate fresh demo seed
  }
  const fresh = createDemoSeedData();
  saveDemoStore(fresh);
  return fresh;
}

function saveDemoStore(data: AppDataSnapshot): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
}

export function resetDemoStore(): AppDataSnapshot {
  const fresh = createDemoSeedData();
  saveDemoStore(fresh);
  return fresh;
}

function requireAuthorized(condition: boolean, message = 'You do not have permission to perform this action.'): void {
  if (!condition) {
    throw new Error(message);
  }
}

function scopeSnapshotForUser(data: AppDataSnapshot, user: Profile): AppDataSnapshot {
  if (user.role === 'master_admin') {
    return data;
  }

  if (user.role === 'do') {
    const doId = user.do_id;
    const dos = data.dos.filter((d) => d.id === doId);
    const agents = data.agents.filter((a) => a.do_id === doId);
    const leads = data.leads.filter((l) => l.do_id === doId);
    const leadIds = new Set(leads.map((l) => l.id));
    return {
      ...data,
      dos,
      agents,
      leads,
      stageHistory: data.stageHistory.filter((s) => leadIds.has(s.lead_id)),
      visits: data.visits.filter((v) => leadIds.has(v.lead_id)),
      leadNotes: data.leadNotes.filter((n) => leadIds.has(n.lead_id)),
      targets: data.targets.filter((t) => t.do_id === doId),
      meetings: data.meetings.filter((m) => m.do_id === doId)
    };
  }

  // Agent: ONLY own records and their assigned DO (for meeting display)
  const agentId = user.agent_id;
  const agents = data.agents.filter((a) => a.id === agentId);
  const myDoId = agents[0]?.do_id ?? user.do_id;
  const dos = data.dos.filter((d) => d.id === myDoId);
  const leads = data.leads.filter((l) => l.agent_id === agentId);
  const leadIds = new Set(leads.map((l) => l.id));
  return {
    ...data,
    dos,
    agents,
    leads,
    stageHistory: data.stageHistory.filter((s) => leadIds.has(s.lead_id)),
    visits: data.visits.filter((v) => leadIds.has(v.lead_id)),
    leadNotes: data.leadNotes.filter((n) => leadIds.has(n.lead_id)),
    targets: data.targets.filter((t) => t.agent_id === agentId),
    meetings: data.meetings.filter((m) => m.agent_id === agentId)
  };
}

/**
 * Fetch all authorized data for the signed-in user.
 * In live Supabase mode, RLS policies guarantee row isolation at the database level.
 */
export async function fetchAppData(user: Profile): Promise<AppDataSnapshot> {
  assertServiceMode();
  if (isDemoMode || !supabase) {
    const raw = loadDemoStore();
    return scopeSnapshotForUser(raw, user);
  }

  const [
    dosRes,
    agentsRes,
    productsRes,
    sourcesRes,
    stagesRes,
    settingsRes,
    leadsRes,
    historyRes,
    visitsRes,
    notesRes,
    targetsRes,
    meetingsRes
  ] = await Promise.all([
    supabase.from('dos').select('*').order('full_name'),
    supabase.from('agents').select('*').order('full_name'),
    supabase.from('products').select('*').order('name'),
    supabase.from('lead_sources').select('*').order('name'),
    supabase.from('lead_stages').select('*').order('sort_order'),
    supabase.from('system_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('leads').select('*').order('created_at', { ascending: false }),
    supabase.from('stage_history').select('*').order('changed_at', { ascending: false }),
    supabase.from('visits').select('*').order('visit_date', { ascending: false }),
    supabase.from('lead_notes').select('*').order('created_at', { ascending: false }),
    supabase.from('targets').select('*').order('year', { ascending: false }).order('month', { ascending: false }),
    supabase.from('meetings').select('*').order('preferred_at', { ascending: false })
  ]);

  const firstError =
    dosRes.error || agentsRes.error || productsRes.error || sourcesRes.error ||
    stagesRes.error || settingsRes.error || leadsRes.error || historyRes.error ||
    visitsRes.error || notesRes.error || targetsRes.error || meetingsRes.error;

  if (firstError) {
    throw new Error(firstError.message);
  }

  return {
    dos: (dosRes.data ?? []) as DevelopmentOfficer[],
    agents: (agentsRes.data ?? []) as Agent[],
    products: (productsRes.data ?? []) as Product[],
    leadSources: (sourcesRes.data ?? []) as LeadSource[],
    leadStages: (stagesRes.data ?? []) as LeadStageConfig[],
    settings: (settingsRes.data as SystemSettings | null) ?? {
      id: 1,
      organization_name: 'LeadTrack Insurance Advisory',
      stale_threshold_days: 14,
      currency_symbol: '₹',
      fiscal_year_start_month: 4,
      updated_at: new Date().toISOString()
    },
    leads: (leadsRes.data ?? []) as Lead[],
    stageHistory: (historyRes.data ?? []) as StageHistoryEntry[],
    visits: (visitsRes.data ?? []) as Visit[],
    leadNotes: (notesRes.data ?? []) as LeadNote[],
    targets: (targetsRes.data ?? []) as Target[],
    meetings: (meetingsRes.data ?? []) as Meeting[]
  };
}

// -----------------------------------------------------------------------------
// LEADS
// -----------------------------------------------------------------------------
export interface CreateLeadInput {
  customer_name: string;
  mobile_number: string;
  email?: string;
  address?: string;
  city_area: string;
  occupation?: string;
  product_interest: string;
  lead_source: string;
  expected_annual_premium: number;
  actual_annual_premium?: number;
  agent_id: string;
  stage: LeadStageName;
  next_follow_up_date?: string;
  notes?: string;
}

export async function createLead(user: Profile, input: CreateLeadInput): Promise<Lead> {
  assertServiceMode();
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const targetAgentId = user.role === 'agent' ? (user.agent_id ?? input.agent_id) : input.agent_id;
    const agent = store.agents.find((a) => a.id === targetAgentId);
    requireAuthorized(Boolean(agent), 'Assigned agent does not exist.');
    if (input.stage === 'Policy Issued' && input.actual_annual_premium === undefined) {
      throw new Error('Enter the actual annual premium when issuing a policy.');
    }
    if (user.role === 'do') {
      requireAuthorized(agent!.do_id === user.do_id, 'Cannot create a lead for another DO team.');
    }
    if (user.role === 'agent') {
      requireAuthorized(targetAgentId === user.agent_id, 'Agents can only create leads assigned to themselves.');
    }
    if (duplicateLeadInTeam(store, agent!.do_id, input.mobile_number.trim())) {
      throw new Error('A lead with this mobile number already exists in your Development Officer team.');
    }

    const nextNum =
      store.leads.reduce((max, l) => {
        const parsed = parseInt(l.lead_code.replace(/\D/g, ''), 10);
        return Number.isFinite(parsed) && parsed > max ? parsed : max;
      }, 1000) + 1;

    const newLead: Lead = {
      id: generateId('ld'),
      lead_code: `LD-${nextNum}`,
      customer_name: input.customer_name.trim(),
      mobile_number: input.mobile_number.trim(),
      email: input.email?.trim() || null,
      address: input.address?.trim() || null,
      city_area: input.city_area.trim(),
      occupation: input.occupation?.trim() || null,
      product_interest: input.product_interest,
      lead_source: input.lead_source,
      expected_annual_premium: Number(input.expected_annual_premium) || 0,
      actual_annual_premium: input.stage === 'Policy Issued' ? Number(input.actual_annual_premium) : null,
      agent_id: agent!.id,
      do_id: agent!.do_id,
      stage: input.stage,
      next_follow_up_date: input.next_follow_up_date || null,
      notes: input.notes?.trim() || '',
      is_archived: false,
      policy_issued_at: input.stage === 'Policy Issued' ? nowIso : null,
      last_activity_at: nowIso,
      created_by: user.id,
      created_at: nowIso,
      updated_at: nowIso
    };

    store.leads.unshift(newLead);
    store.stageHistory.unshift({
      id: generateId('sh'),
      lead_id: newLead.id,
      previous_stage: null,
      new_stage: newLead.stage,
      changed_by: user.id,
      changed_by_name: user.full_name,
      notes: 'Lead created.',
      changed_at: nowIso
    });
    saveDemoStore(store);
    return newLead;
  }

  const { data: created, error } = await supabase!.rpc('create_lead', {
    p_customer_name: input.customer_name.trim(),
    p_mobile_number: input.mobile_number.trim(),
    p_email: input.email?.trim() || null,
    p_address: input.address?.trim() || null,
    p_city_area: input.city_area.trim(),
    p_occupation: input.occupation?.trim() || null,
    p_product_interest: input.product_interest,
    p_lead_source: input.lead_source,
    p_expected_annual_premium: Number(input.expected_annual_premium) || 0,
    p_actual_annual_premium: input.stage === 'Policy Issued' ? Number(input.actual_annual_premium) : null,
    p_agent_id: user.role === 'agent' ? user.agent_id : input.agent_id,
    p_stage: input.stage,
    p_next_follow_up_date: input.next_follow_up_date || null,
    p_notes: input.notes?.trim() || ''
  });
  if (error) throw leadWriteError(error);
  return created as Lead;
}

export async function updateLead(
  user: Profile,
  leadId: string,
  updates: Partial<CreateLeadInput> & { is_archived?: boolean; stageChangeNotes?: string }
): Promise<Lead> {
  assertServiceMode();
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const index = store.leads.findIndex((l) => l.id === leadId);
    requireAuthorized(index !== -1, 'Lead not found.');
    const existing = store.leads[index];
    requireAuthorized(canUserAccessLead(user, existing), 'You cannot modify this lead.');
    if (
      updates.is_archived !== undefined &&
      updates.is_archived !== existing.is_archived
    ) {
      requireAuthorized(
        canUserArchiveLead(user, existing),
        'Only Development Officers and Master Admin can archive or restore leads.'
      );
    }

    let nextAgentId = existing.agent_id;
    let nextDoId = existing.do_id;
    if (updates.agent_id && updates.agent_id !== existing.agent_id) {
      requireAuthorized(canUserManageTeam(user), 'Only DO or Master Admin can reassign leads.');
      const newAgent = store.agents.find((a) => a.id === updates.agent_id);
      requireAuthorized(Boolean(newAgent), 'Target agent not found.');
      if (user.role === 'do') {
        requireAuthorized(newAgent!.do_id === user.do_id, 'DO can only reassign leads within their own team.');
      }
      if (duplicateLeadInTeam(store, newAgent!.do_id, existing.mobile_number, leadId)) {
        throw new Error('A lead with this mobile number already exists in the target Development Officer team.');
      }
      nextAgentId = newAgent!.id;
      nextDoId = newAgent!.do_id;
    }

    const nextStage = (updates.stage ?? existing.stage) as LeadStageName;
    const stageChanged = nextStage !== existing.stage;
    const actualPremium = updates.actual_annual_premium !== undefined
      ? Number(updates.actual_annual_premium)
      : existing.actual_annual_premium;
    if (nextStage === 'Policy Issued' && (actualPremium === null || actualPremium === undefined)) {
      throw new Error('Enter the actual annual premium when issuing a policy.');
    }
    if (actualPremium !== null && actualPremium !== undefined && (!Number.isFinite(actualPremium) || actualPremium < 0)) {
      throw new Error('Enter a valid actual annual premium amount.');
    }
    if (
      updates.mobile_number !== undefined &&
      duplicateLeadInTeam(store, nextDoId, updates.mobile_number.trim(), leadId)
    ) {
      throw new Error('A lead with this mobile number already exists in your Development Officer team.');
    }
    const notesChanged = updates.notes !== undefined && updates.notes.trim() !== existing.notes;
    const followUpChanged =
      updates.next_follow_up_date !== undefined &&
      (updates.next_follow_up_date || null) !== existing.next_follow_up_date;

    let policyIssuedAt = existing.policy_issued_at;
    if (nextStage === 'Policy Issued' && existing.stage !== 'Policy Issued') {
      policyIssuedAt = nowIso;
    } else if (nextStage !== 'Policy Issued') {
      policyIssuedAt = null;
    }

    const updated: Lead = {
      ...existing,
      customer_name: updates.customer_name?.trim() ?? existing.customer_name,
      mobile_number: updates.mobile_number?.trim() ?? existing.mobile_number,
      email: updates.email !== undefined ? updates.email.trim() || null : existing.email,
      address: updates.address !== undefined ? updates.address.trim() || null : existing.address,
      city_area: updates.city_area?.trim() ?? existing.city_area,
      occupation: updates.occupation !== undefined ? updates.occupation.trim() || null : existing.occupation,
      product_interest: updates.product_interest ?? existing.product_interest,
      lead_source: updates.lead_source ?? existing.lead_source,
      expected_annual_premium:
        updates.expected_annual_premium !== undefined
          ? Number(updates.expected_annual_premium) || 0
          : existing.expected_annual_premium,
      actual_annual_premium: nextStage === 'Policy Issued' ? actualPremium : null,
      agent_id: nextAgentId,
      do_id: nextDoId,
      stage: nextStage,
      next_follow_up_date:
        updates.next_follow_up_date !== undefined
          ? updates.next_follow_up_date || null
          : existing.next_follow_up_date,
      notes: updates.notes !== undefined ? updates.notes.trim() : existing.notes,
      is_archived: updates.is_archived ?? existing.is_archived,
      policy_issued_at: policyIssuedAt,
      last_activity_at: stageChanged || notesChanged || followUpChanged ? nowIso : existing.last_activity_at,
      updated_at: nowIso
    };

    store.leads[index] = updated;

    if (stageChanged) {
      store.stageHistory.unshift({
        id: generateId('sh'),
        lead_id: leadId,
        previous_stage: existing.stage,
        new_stage: nextStage,
        changed_by: user.id,
        changed_by_name: user.full_name,
        notes: updates.stageChangeNotes?.trim() || null,
        changed_at: nowIso
      });
    }

    saveDemoStore(store);
    return updated;
  }

  const { data: existing, error: fetchErr } = await supabase.from('leads').select('*').eq('id', leadId).single();
  if (fetchErr || !existing) throw new Error('Lead not found or access denied.');

  const payload: Record<string, unknown> = {};
  if (updates.customer_name !== undefined) payload.customer_name = updates.customer_name.trim();
  if (updates.mobile_number !== undefined) payload.mobile_number = updates.mobile_number.trim();
  if (updates.email !== undefined) payload.email = updates.email.trim() || null;
  if (updates.address !== undefined) payload.address = updates.address.trim() || null;
  if (updates.city_area !== undefined) payload.city_area = updates.city_area.trim();
  if (updates.occupation !== undefined) payload.occupation = updates.occupation.trim() || null;
  if (updates.product_interest !== undefined) payload.product_interest = updates.product_interest;
  if (updates.lead_source !== undefined) payload.lead_source = updates.lead_source;
  if (updates.expected_annual_premium !== undefined) payload.expected_annual_premium = Number(updates.expected_annual_premium) || 0;
  if (updates.actual_annual_premium !== undefined) payload.actual_annual_premium = updates.actual_annual_premium;
  if (updates.agent_id !== undefined) payload.agent_id = updates.agent_id;
  if (updates.stage !== undefined) payload.stage = updates.stage;
  if (updates.next_follow_up_date !== undefined) payload.next_follow_up_date = updates.next_follow_up_date || null;
  if (updates.notes !== undefined) payload.notes = updates.notes.trim();
  if (updates.is_archived !== undefined) payload.is_archived = updates.is_archived;

  const { data: updated, error } = await supabase
    .from('leads')
    .update(payload)
    .eq('id', leadId)
    .select()
    .single();
  if (error) throw leadWriteError(error);

  return updated as Lead;
}

export async function changeLeadStage(
  user: Profile,
  leadId: string,
  newStage: LeadStageName,
  notes?: string,
  actualAnnualPremium?: number
): Promise<Lead> {
  assertServiceMode();
  if (!isDemoMode && supabase) {
    const { data, error } = await supabase.rpc('change_lead_stage', {
      p_lead_id: leadId,
      p_new_stage: newStage,
      p_notes: notes?.trim() || null,
      p_actual_annual_premium: newStage === 'Policy Issued' ? actualAnnualPremium ?? null : null
    });
    if (error) throw leadWriteError(error);
    return data as Lead;
  }
  return updateLead(user, leadId, {
    stage: newStage,
    stageChangeNotes: notes,
    actual_annual_premium: actualAnnualPremium
  });
}

// -----------------------------------------------------------------------------
// VISITS & NOTES
// -----------------------------------------------------------------------------
export async function addVisit(
  user: Profile,
  leadId: string,
  input: { visit_date: string; visit_notes: string; outcome: string; next_follow_up_date?: string }
): Promise<Visit> {
  assertServiceMode();
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const lead = store.leads.find((l) => l.id === leadId);
    requireAuthorized(Boolean(lead) && canUserAccessLead(user, lead!), 'Unauthorized lead access.');
    const visit: Visit = {
      id: generateId('vs'),
      lead_id: leadId,
      visit_date: new Date(input.visit_date).toISOString(),
      visit_notes: input.visit_notes.trim(),
      outcome: input.outcome.trim(),
      next_follow_up_date: input.next_follow_up_date || null,
      created_by: user.id,
      created_by_name: user.full_name,
      created_at: nowIso
    };
    store.visits.unshift(visit);
    lead!.last_activity_at = nowIso;
    lead!.updated_at = nowIso;
    if (input.next_follow_up_date) {
      lead!.next_follow_up_date = input.next_follow_up_date;
    }
    saveDemoStore(store);
    return visit;
  }

  const { data, error } = await supabase
    .from('visits')
    .insert({
      lead_id: leadId,
      visit_date: new Date(input.visit_date).toISOString(),
      visit_notes: input.visit_notes.trim(),
      outcome: input.outcome.trim(),
      next_follow_up_date: input.next_follow_up_date || null,
      created_by: user.id,
      created_by_name: user.full_name
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Visit;
}

export async function addLeadNote(user: Profile, leadId: string, content: string): Promise<LeadNote> {
  assertServiceMode();
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const lead = store.leads.find((l) => l.id === leadId);
    requireAuthorized(Boolean(lead) && canUserAccessLead(user, lead!), 'Unauthorized lead access.');
    const note: LeadNote = {
      id: generateId('ln'),
      lead_id: leadId,
      content: content.trim(),
      created_by: user.id,
      created_by_name: user.full_name,
      created_at: nowIso
    };
    store.leadNotes.unshift(note);
    lead!.last_activity_at = nowIso;
    lead!.updated_at = nowIso;
    saveDemoStore(store);
    return note;
  }

  const { data, error } = await supabase
    .from('lead_notes')
    .insert({
      lead_id: leadId,
      content: content.trim(),
      created_by: user.id,
      created_by_name: user.full_name
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as LeadNote;
}

// -----------------------------------------------------------------------------
// TARGETS
// -----------------------------------------------------------------------------
export async function upsertTarget(
  user: Profile,
  input: { agent_id: string; month: number; year: number; target_policies: number; target_premium: number; notes?: string }
): Promise<Target> {
  assertServiceMode();
  requireAuthorized(canUserManageTeam(user), 'Only Development Officers and Master Admin can set targets.');
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const agent = store.agents.find((a) => a.id === input.agent_id);
    requireAuthorized(Boolean(agent), 'Agent not found.');
    if (user.role === 'do') {
      requireAuthorized(agent!.do_id === user.do_id, 'Cannot set target for an agent in another DO team.');
    }

    const existingIdx = store.targets.findIndex(
      (t) => t.agent_id === input.agent_id && t.month === input.month && t.year === input.year
    );

    if (existingIdx !== -1) {
      store.targets[existingIdx] = {
        ...store.targets[existingIdx],
        target_policies: Number(input.target_policies),
        target_premium: Number(input.target_premium),
        notes: input.notes?.trim() || null,
        updated_at: nowIso
      };
      saveDemoStore(store);
      return store.targets[existingIdx];
    }

    const created: Target = {
      id: generateId('tg'),
      agent_id: agent!.id,
      do_id: agent!.do_id,
      month: input.month,
      year: input.year,
      target_policies: Number(input.target_policies),
      target_premium: Number(input.target_premium),
      notes: input.notes?.trim() || null,
      created_by: user.id,
      created_at: nowIso,
      updated_at: nowIso
    };
    store.targets.unshift(created);
    saveDemoStore(store);
    return created;
  }

  const { data: agentRow, error: agErr } = await supabase.from('agents').select('id, do_id').eq('id', input.agent_id).single();
  if (agErr || !agentRow) throw new Error('Agent not found or unauthorized.');

  const { data, error } = await supabase
    .from('targets')
    .upsert(
      {
        agent_id: agentRow.id,
        do_id: agentRow.do_id,
        month: input.month,
        year: input.year,
        target_policies: Number(input.target_policies),
        target_premium: Number(input.target_premium),
        notes: input.notes?.trim() || null,
        created_by: user.id
      },
      { onConflict: 'agent_id,month,year' }
    )
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Target;
}

export async function deleteTarget(user: Profile, targetId: string): Promise<void> {
  assertServiceMode();
  requireAuthorized(canUserManageTeam(user), 'Unauthorized.');

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const target = store.targets.find((t) => t.id === targetId);
    requireAuthorized(Boolean(target), 'Target not found.');
    if (user.role === 'do') {
      requireAuthorized(target!.do_id === user.do_id, 'Unauthorized.');
    }
    store.targets = store.targets.filter((t) => t.id !== targetId);
    saveDemoStore(store);
    return;
  }

  const { error } = await supabase.from('targets').delete().eq('id', targetId);
  if (error) throw new Error(error.message);
}

// -----------------------------------------------------------------------------
// MEETINGS
// -----------------------------------------------------------------------------
export async function createMeetingRequest(
  user: Profile,
  input: { lead_id?: string; purpose: string; preferred_at: string; agent_id?: string }
): Promise<Meeting> {
  assertServiceMode();
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const targetAgentId = user.role === 'agent' ? user.agent_id : input.agent_id;
    const agent = store.agents.find((a) => a.id === targetAgentId);
    requireAuthorized(Boolean(agent), 'Agent not found.');
    if (user.role === 'do') {
      requireAuthorized(agent!.do_id === user.do_id, 'Cannot schedule meeting outside your team.');
    }
    if (input.lead_id) {
      const lead = store.leads.find((item) => item.id === input.lead_id);
      requireAuthorized(
        Boolean(lead && lead.agent_id === agent!.id && lead.do_id === agent!.do_id),
        'Meeting must be linked to a lead owned by the same agent and DO team.'
      );
    }

    const meeting: Meeting = {
      id: generateId('mt'),
      agent_id: agent!.id,
      do_id: agent!.do_id,
      lead_id: input.lead_id || null,
      purpose: input.purpose.trim(),
      preferred_at: new Date(input.preferred_at).toISOString(),
      rescheduled_at: null,
      status: 'Pending',
      do_response_notes: null,
      outcome: null,
      created_at: nowIso,
      updated_at: nowIso
    };
    store.meetings.unshift(meeting);
    saveDemoStore(store);
    return meeting;
  }

  const targetAgentId = user.role === 'agent' ? user.agent_id : input.agent_id;
  const { data: agentRow, error: agErr } = await supabase.from('agents').select('id, do_id').eq('id', targetAgentId).single();
  if (agErr || !agentRow) throw new Error('Agent not found.');

  const { data, error } = await supabase
    .from('meetings')
    .insert({
      agent_id: agentRow.id,
      do_id: agentRow.do_id,
      lead_id: input.lead_id || null,
      purpose: input.purpose.trim(),
      preferred_at: new Date(input.preferred_at).toISOString(),
      status: 'Pending'
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Meeting;
}

export async function updatePendingMeeting(
  user: Profile,
  meetingId: string,
  input: { lead_id?: string; purpose: string; preferred_at: string }
): Promise<Meeting> {
  assertServiceMode();
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const idx = store.meetings.findIndex((m) => m.id === meetingId);
    requireAuthorized(idx !== -1, 'Meeting not found.');
    const existing = store.meetings[idx];
    requireAuthorized(existing.status === 'Pending', 'Only pending meetings can be edited by the requester.');
    if (user.role === 'agent') {
      requireAuthorized(existing.agent_id === user.agent_id, 'Unauthorized meeting access.');
    } else if (user.role === 'do') {
      requireAuthorized(existing.do_id === user.do_id, 'Unauthorized meeting access.');
    }
    if (input.lead_id) {
      const lead = store.leads.find((item) => item.id === input.lead_id);
      requireAuthorized(
        Boolean(lead && lead.agent_id === existing.agent_id && lead.do_id === existing.do_id),
        'Meeting must be linked to a lead owned by the same agent and DO team.'
      );
    }
    const updated: Meeting = {
      ...existing,
      lead_id: input.lead_id || null,
      purpose: input.purpose.trim(),
      preferred_at: new Date(input.preferred_at).toISOString(),
      updated_at: nowIso
    };
    store.meetings[idx] = updated;
    saveDemoStore(store);
    return updated;
  }

  const { data, error } = await supabase
    .from('meetings')
    .update({
      lead_id: input.lead_id || null,
      purpose: input.purpose.trim(),
      preferred_at: new Date(input.preferred_at).toISOString()
    })
    .eq('id', meetingId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Meeting;
}

export async function deleteMeeting(user: Profile, meetingId: string): Promise<void> {
  assertServiceMode();
  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const existing = store.meetings.find((m) => m.id === meetingId);
    requireAuthorized(Boolean(existing), 'Meeting not found.');
    if (user.role === 'agent') {
      requireAuthorized(existing!.agent_id === user.agent_id && existing!.status === 'Pending', 'Agents can only withdraw their own pending requests.');
    } else if (user.role === 'do') {
      requireAuthorized(existing!.do_id === user.do_id, 'Unauthorized meeting access.');
    }
    store.meetings = store.meetings.filter((m) => m.id !== meetingId);
    saveDemoStore(store);
    return;
  }

  const { error } = await supabase.from('meetings').delete().eq('id', meetingId);
  if (error) throw new Error(error.message);
}

export async function updateMeetingStatus(
  user: Profile,
  meetingId: string,
  input: { status: MeetingStatus; rescheduled_at?: string; do_response_notes?: string; outcome?: string }
): Promise<Meeting> {
  assertServiceMode();
  requireAuthorized(canUserManageTeam(user), 'Only DO or Master Admin can respond to meeting requests.');
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const idx = store.meetings.findIndex((m) => m.id === meetingId);
    requireAuthorized(idx !== -1, 'Meeting not found.');
    const existing = store.meetings[idx];
    if (user.role === 'do') {
      requireAuthorized(existing.do_id === user.do_id, 'Unauthorized meeting access.');
    }
    const updated: Meeting = {
      ...existing,
      status: input.status,
      rescheduled_at:
        input.status === 'Rescheduled' && input.rescheduled_at
          ? new Date(input.rescheduled_at).toISOString()
          : input.status === 'Rescheduled'
            ? existing.rescheduled_at
            : null,
      do_response_notes: input.do_response_notes?.trim() ?? existing.do_response_notes,
      outcome: input.outcome?.trim() ?? existing.outcome,
      updated_at: nowIso
    };
    store.meetings[idx] = updated;
    saveDemoStore(store);
    return updated;
  }

  const { data, error } = await supabase
    .from('meetings')
    .update({
      status: input.status,
      rescheduled_at: input.status === 'Rescheduled' && input.rescheduled_at ? new Date(input.rescheduled_at).toISOString() : null,
      do_response_notes: input.do_response_notes?.trim() || null,
      outcome: input.outcome?.trim() || null
    })
    .eq('id', meetingId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Meeting;
}

// -----------------------------------------------------------------------------
// DEVELOPMENT OFFICERS (Master Admin only)
// -----------------------------------------------------------------------------
export async function saveDO(
  user: Profile,
  input: Omit<DevelopmentOfficer, 'id' | 'created_at' | 'updated_at' | 'profile_id' | 'joined_date'> & { joined_date?: string },
  existingId?: string
): Promise<DevelopmentOfficer> {
  assertServiceMode();
  requireAuthorized(canUserManageAdmin(user), 'Only Master Admin can manage Development Officers.');
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const dupCode = store.dos.some((d) => d.id !== existingId && d.do_code.toLowerCase() === input.do_code.trim().toLowerCase());
    if (dupCode) throw new Error(`DO code "${input.do_code}" is already in use.`);
    const dupEmail = store.dos.some((d) => d.id !== existingId && d.email.toLowerCase() === input.email.trim().toLowerCase());
    if (dupEmail) throw new Error(`Email "${input.email}" is already assigned to another DO.`);

    if (existingId) {
      const idx = store.dos.findIndex((d) => d.id === existingId);
      requireAuthorized(idx !== -1, 'Development Officer not found.');
      store.dos[idx] = { ...store.dos[idx], ...input, updated_at: nowIso };
      saveDemoStore(store);
      return store.dos[idx];
    }
    const created: DevelopmentOfficer = {
      id: generateId('do'),
      profile_id: null,
      ...input,
      joined_date: input.joined_date ?? nowIso.slice(0, 10),
      created_at: nowIso,
      updated_at: nowIso
    };
    store.dos.push(created);
    saveDemoStore(store);
    return created;
  }

  if (existingId) {
    const { data, error } = await supabase.from('dos').update(input).eq('id', existingId).select().single();
    if (error) throw new Error(error.message);
    return data as DevelopmentOfficer;
  }
  const { data, error } = await supabase.from('dos').insert(input).select().single();
  if (error) throw new Error(error.message);
  return data as DevelopmentOfficer;
}

// -----------------------------------------------------------------------------
// AGENTS (Master Admin or DO for own team)
// -----------------------------------------------------------------------------
export async function saveAgent(
  user: Profile,
  input: Omit<Agent, 'id' | 'created_at' | 'updated_at' | 'profile_id' | 'joined_date'> & { joined_date?: string },
  existingId?: string
): Promise<Agent> {
  assertServiceMode();
  requireAuthorized(canUserManageTeam(user), 'Only DO or Master Admin can manage agents.');
  const effectiveDoId = user.role === 'do' ? user.do_id! : input.do_id;
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const dupCode = store.agents.some((a) => a.id !== existingId && a.agent_code.toLowerCase() === input.agent_code.trim().toLowerCase());
    if (dupCode) throw new Error(`Agent code "${input.agent_code}" is already in use.`);
    const dupEmail = store.agents.some((a) => a.id !== existingId && a.email.toLowerCase() === input.email.trim().toLowerCase());
    if (dupEmail) throw new Error(`Email "${input.email}" is already assigned to another agent.`);

    if (existingId) {
      const idx = store.agents.findIndex((a) => a.id === existingId);
      requireAuthorized(idx !== -1, 'Agent not found.');
      if (user.role === 'do') {
        requireAuthorized(store.agents[idx].do_id === user.do_id, 'Cannot edit agent from another team.');
      }
      store.agents[idx] = { ...store.agents[idx], ...input, do_id: effectiveDoId, updated_at: nowIso };
      saveDemoStore(store);
      return store.agents[idx];
    }
    const created: Agent = {
      id: generateId('ag'),
      profile_id: null,
      ...input,
      do_id: effectiveDoId,
      joined_date: input.joined_date ?? nowIso.slice(0, 10),
      created_at: nowIso,
      updated_at: nowIso
    };
    store.agents.push(created);
    saveDemoStore(store);
    return created;
  }

  const payload = { ...input, do_id: effectiveDoId };
  if (existingId) {
    const { data, error } = await supabase.from('agents').update(payload).eq('id', existingId).select().single();
    if (error) throw new Error(error.message);
    return data as Agent;
  }
  const { data, error } = await supabase.from('agents').insert(payload).select().single();
  if (error) throw new Error(error.message);
  return data as Agent;
}

// -----------------------------------------------------------------------------
// MASTER DATA (Master Admin only)
// -----------------------------------------------------------------------------
export async function saveProduct(
  user: Profile,
  input: { name: string; category: string; description?: string; is_active: boolean },
  existingId?: string
): Promise<Product> {
  assertServiceMode();
  requireAuthorized(canUserManageAdmin(user), 'Only Master Admin can manage products.');
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const dupName = store.products.some((p) => p.id !== existingId && p.name.toLowerCase() === input.name.trim().toLowerCase());
    if (dupName) throw new Error(`Product "${input.name}" already exists.`);
    if (existingId) {
      const idx = store.products.findIndex((p) => p.id === existingId);
      requireAuthorized(idx !== -1, 'Product not found.');
      store.products[idx] = { ...store.products[idx], ...input, description: input.description || null, updated_at: nowIso };
      saveDemoStore(store);
      return store.products[idx];
    }
    const created: Product = {
      id: generateId('pr'),
      name: input.name,
      category: input.category,
      description: input.description || null,
      is_active: input.is_active,
      created_at: nowIso,
      updated_at: nowIso
    };
    store.products.push(created);
    saveDemoStore(store);
    return created;
  }

  if (existingId) {
    const { data, error } = await supabase.from('products').update(input).eq('id', existingId).select().single();
    if (error) throw new Error(error.message);
    return data as Product;
  }
  const { data, error } = await supabase.from('products').insert(input).select().single();
  if (error) throw new Error(error.message);
  return data as Product;
}

export async function saveLeadSource(
  user: Profile,
  input: { name: string; description?: string; is_active: boolean },
  existingId?: string
): Promise<LeadSource> {
  assertServiceMode();
  requireAuthorized(canUserManageAdmin(user), 'Only Master Admin can manage lead sources.');
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const dupName = store.leadSources.some((s) => s.id !== existingId && s.name.toLowerCase() === input.name.trim().toLowerCase());
    if (dupName) throw new Error(`Lead source "${input.name}" already exists.`);
    if (existingId) {
      const idx = store.leadSources.findIndex((s) => s.id === existingId);
      requireAuthorized(idx !== -1, 'Lead source not found.');
      store.leadSources[idx] = { ...store.leadSources[idx], ...input, description: input.description || null, updated_at: nowIso };
      saveDemoStore(store);
      return store.leadSources[idx];
    }
    const created: LeadSource = {
      id: generateId('ls'),
      name: input.name,
      description: input.description || null,
      is_active: input.is_active,
      created_at: nowIso,
      updated_at: nowIso
    };
    store.leadSources.push(created);
    saveDemoStore(store);
    return created;
  }

  if (existingId) {
    const { data, error } = await supabase.from('lead_sources').update(input).eq('id', existingId).select().single();
    if (error) throw new Error(error.message);
    return data as LeadSource;
  }
  const { data, error } = await supabase.from('lead_sources').insert(input).select().single();
  if (error) throw new Error(error.message);
  return data as LeadSource;
}

export async function saveLeadStage(
  user: Profile,
  input: { color: string; is_active: boolean },
  existingId: string
): Promise<LeadStageConfig> {
  assertServiceMode();
  requireAuthorized(canUserManageAdmin(user), 'Only Master Admin can manage lead stages.');
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    const idx = store.leadStages.findIndex((s) => s.id === existingId);
    requireAuthorized(idx !== -1, 'Stage not found.');
    store.leadStages[idx] = {
      ...store.leadStages[idx],
      color: input.color,
      is_active: input.is_active,
      updated_at: nowIso
    };
    saveDemoStore(store);
    return store.leadStages[idx];
  }

  const { data, error } = await supabase
    .from('lead_stages')
    .update({ color: input.color, is_active: input.is_active })
    .eq('id', existingId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as LeadStageConfig;
}

export async function saveSystemSettings(
  user: Profile,
  input: Pick<SystemSettings, 'organization_name' | 'stale_threshold_days' | 'currency_symbol' | 'fiscal_year_start_month'>
): Promise<SystemSettings> {
  assertServiceMode();
  requireAuthorized(canUserManageAdmin(user), 'Only Master Admin can update system settings.');
  const nowIso = new Date().toISOString();

  if (isDemoMode || !supabase) {
    const store = loadDemoStore();
    store.settings = { ...store.settings, ...input, updated_by: user.id, updated_at: nowIso };
    saveDemoStore(store);
    return store.settings;
  }

  const { data, error } = await supabase
    .from('system_settings')
    .upsert({ id: 1, ...input, updated_by: user.id })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as SystemSettings;
}
