import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_ACCOUNTS } from '@/lib/demoSeed';
import {
  addLeadNote,
  addVisit,
  changeLeadStage,
  createLead,
  createMeetingRequest,
  deleteMeeting,
  fetchAppData,
  resetDemoStore,
  saveDO,
  saveLeadSource,
  saveProduct,
  saveSystemSettings,
  updateLead,
  updateMeetingStatus,
  updatePendingMeeting,
  upsertTarget
} from '@/services/dataService';
import { computeIssuedPoliciesForPeriod, isLeadStale, safePercent } from '@/utils/calculations';
import type { Profile } from '@/types';

vi.mock('@/lib/supabase', () => ({
  supabase: null,
  isDemoMode: true
}));

// Minimal in-memory localStorage mock for Node Vitest environment
const memoryStorage = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => memoryStorage.get(k) ?? null,
    setItem: (k: string, v: string) => { memoryStorage.set(k, v); },
    removeItem: (k: string) => { memoryStorage.delete(k); },
    clear: () => { memoryStorage.clear(); }
  },
  configurable: true
});

function profileFor(email: string): Profile {
  const acct = DEMO_ACCOUNTS.find((a) => a.email === email);
  if (!acct) throw new Error(`Missing demo account: ${email}`);
  const now = new Date().toISOString();
  return {
    id: acct.id,
    email: acct.email,
    full_name: acct.full_name,
    role: acct.role,
    is_active: true,
    do_id: acct.do_id ?? null,
    agent_id: acct.agent_id ?? null,
    created_at: now,
    updated_at: now
  };
}

const masterAdmin = profileFor('admin@leadtrack.demo');
const do1 = profileFor('do1@leadtrack.demo');
const do2 = profileFor('do2@leadtrack.demo');
const agent1 = profileFor('agent1@leadtrack.demo');

beforeEach(() => {
  memoryStorage.clear();
  resetDemoStore();
});

describe('Demo Role 1: Master Admin', () => {
  it('sees organization-wide records across both DO teams', async () => {
    const snap = await fetchAppData(masterAdmin);
    expect(snap.dos).toHaveLength(2);
    expect(snap.agents).toHaveLength(3);
    expect(snap.leads).toHaveLength(14);
    expect(snap.targets).toHaveLength(3);
    expect(snap.meetings).toHaveLength(4);
    expect(snap.leads.filter((l) => l.stage === 'Policy Issued')).toHaveLength(4);
    expect(snap.leads.filter((l) => isLeadStale(l, snap.settings.stale_threshold_days))).toHaveLength(3);
  });

  it('backfills actual premiums for issued seed leads from legacy demo storage', async () => {
    const legacyStore = JSON.parse(JSON.stringify(resetDemoStore())) as {
      leads: Array<{ id: string; stage: string; actual_annual_premium?: number | null }>;
    };
    legacyStore.leads.forEach((lead) => {
      delete lead.actual_annual_premium;
    });
    memoryStorage.set('leadtrack_demo_data_v1', JSON.stringify(legacyStore));

    const snap = await fetchAppData(masterAdmin);
    expect(snap.leads.find((lead) => lead.id === 'ld-1')?.actual_annual_premium).toBe(46500);
    expect(snap.leads.find((lead) => lead.id === 'ld-2')?.actual_annual_premium).toBeNull();
  });

  it('enforces uniqueness on DO code, product name, and lead source name', async () => {
    await expect(
      saveDO(masterAdmin, {
        do_code: 'DO-101',
        full_name: 'Dup DO',
        email: 'dup@leadtrack.demo',
        phone: '9876543219',
        branch: 'North',
        region: 'North',
        is_active: true
      })
    ).rejects.toThrow(/already in use/i);

    await expect(
      saveProduct(masterAdmin, { name: 'term shield plus', category: 'Protection', is_active: true })
    ).rejects.toThrow(/already exists/i);

    await expect(
      saveLeadSource(masterAdmin, { name: 'REFERRAL', is_active: true })
    ).rejects.toThrow(/already exists/i);
  });

  it('can update settings and archive a lead without deleting its history or activity', async () => {
    const updated = await saveSystemSettings(masterAdmin, {
      organization_name: 'LeadTrack Eval Org',
      stale_threshold_days: 10,
      currency_symbol: '₹',
      fiscal_year_start_month: 4
    });
    expect(updated.organization_name).toBe('LeadTrack Eval Org');
    expect(updated.stale_threshold_days).toBe(10);

    await changeLeadStage(masterAdmin, 'ld-14', 'Contacted', 'Record stage activity before archiving.');
    const before = await fetchAppData(masterAdmin);
    const historyCount = before.stageHistory.filter((entry) => entry.lead_id === 'ld-14').length;
    const note = await addLeadNote(masterAdmin, 'ld-14', 'History remains available after archiving.');
    const visit = await addVisit(masterAdmin, 'ld-14', {
      visit_date: new Date().toISOString(),
      visit_notes: 'Recorded before lead archiving.',
      outcome: 'Follow-up complete'
    });
    await updateLead(masterAdmin, 'ld-14', { is_archived: true });

    const after = await fetchAppData(masterAdmin);
    expect(after.leads.find((lead) => lead.id === 'ld-14')?.is_archived).toBe(true);
    expect(after.stageHistory.filter((entry) => entry.lead_id === 'ld-14')).toHaveLength(historyCount);
    expect(after.leadNotes.some((entry) => entry.id === note.id)).toBe(true);
    expect(after.visits.some((entry) => entry.id === visit.id)).toBe(true);
  });
});

describe('Demo Role 2: Development Officer 1', () => {
  it('sees only DO-1 team records and ZERO DO-2 records', async () => {
    const snap = await fetchAppData(do1);
    expect(snap.dos.map((d) => d.id)).toEqual(['do-1']);
    expect(snap.agents.map((a) => a.id).sort()).toEqual(['ag-1', 'ag-2']);
    expect(snap.leads.every((l) => l.do_id === 'do-1')).toBe(true);
    expect(snap.leads).toHaveLength(10);
    expect(snap.leads.some((l) => l.id === 'ld-9')).toBe(false);
    expect(snap.targets.every((t) => t.do_id === 'do-1')).toBe(true);
    expect(snap.meetings.every((m) => m.do_id === 'do-1')).toBe(true);
  });

  it('is blocked from DO-2 records and Master Admin operations', async () => {
    await expect(updateLead(do1, 'ld-9', { notes: 'tamper' })).rejects.toThrow(/cannot modify/i);
    await expect(updateLead(do1, 'ld-9', { is_archived: true })).rejects.toThrow(/cannot modify/i);
    await expect(updateLead(do1, 'ld-2', { agent_id: 'ag-3' })).rejects.toThrow(/own team/i);
    await expect(
      upsertTarget(do1, { agent_id: 'ag-3', month: 12, year: 2026, target_policies: 5, target_premium: 100000 })
    ).rejects.toThrow(/another DO/i);
    await expect(updateMeetingStatus(do1, 'mt-3', { status: 'Rejected' })).rejects.toThrow(/Unauthorized/i);
    await expect(
      saveSystemSettings(do1, { organization_name: 'Hacked', stale_threshold_days: 5, currency_symbol: '$', fiscal_year_start_month: 1 })
    ).rejects.toThrow(/Master Admin/i);
  });

  it('blocks duplicate mobile numbers within a DO team without blocking another team', async () => {
    await expect(
      createLead(do1, {
        customer_name: 'Duplicate Prospect',
        mobile_number: '9900112201',
        city_area: 'Bengaluru',
        product_interest: 'Term Shield Plus',
        lead_source: 'Referral',
        expected_annual_premium: 50000,
        agent_id: 'ag-2',
        stage: 'New'
      })
    ).rejects.toThrow(/already exists in your Development Officer team/i);

    const separateTeamLead = await createLead(do1, {
      customer_name: 'Separate Team Prospect',
      mobile_number: '9900112209',
      city_area: 'Bengaluru',
      product_interest: 'Term Shield Plus',
      lead_source: 'Referral',
      expected_annual_premium: 50000,
      agent_id: 'ag-2',
      stage: 'New'
    });
    expect(separateTeamLead.do_id).toBe('do-1');
  });

  it('can reassign within own team and respond to pending team meetings', async () => {
    const reassigned = await updateLead(do1, 'ld-2', { agent_id: 'ag-2' });
    expect(reassigned.agent_id).toBe('ag-2');
    expect(reassigned.do_id).toBe('do-1');

    const rescheduled = await updateMeetingStatus(do1, 'mt-2', {
      status: 'Rescheduled',
      rescheduled_at: '2026-12-28T11:30',
      do_response_notes: 'Moved to Monday morning.'
    });
    expect(rescheduled.status).toBe('Rescheduled');
    expect(rescheduled.rescheduled_at).toBeTruthy();

    const accepted = await updateMeetingStatus(do1, 'mt-2', { status: 'Accepted' });
    expect(accepted.status).toBe('Accepted');
    expect(accepted.rescheduled_at).toBeNull();
  });
});

describe('Demo Role 3: Development Officer 2', () => {
  it('sees only DO-2 team records and ZERO DO-1 records', async () => {
    const snap = await fetchAppData(do2);
    expect(snap.dos.map((d) => d.id)).toEqual(['do-2']);
    expect(snap.agents.map((a) => a.id)).toEqual(['ag-3']);
    expect(snap.leads.every((l) => l.do_id === 'do-2')).toBe(true);
    expect(snap.leads).toHaveLength(4);
    expect(snap.leads.filter((l) => isLeadStale(l, snap.settings.stale_threshold_days)).map((l) => l.id)).toEqual(['ld-12']);
    expect(snap.targets.every((t) => t.do_id === 'do-2')).toBe(true);
    expect(snap.meetings.every((m) => m.do_id === 'do-2')).toBe(true);
  });

  it('is blocked from accessing or archiving DO-1 leads', async () => {
    await expect(updateLead(do2, 'ld-1', { notes: 'cross-team' })).rejects.toThrow(/cannot modify/i);
    await expect(updateLead(do2, 'ld-1', { is_archived: true })).rejects.toThrow(/cannot modify/i);
    await expect(updateMeetingStatus(do2, 'mt-1', { status: 'Completed' })).rejects.toThrow(/Unauthorized/i);
  });
});

describe('Demo Role 4: Agent 1 (Ravi Kumar)', () => {
  it('sees only own leads and computes current-month target achievement accurately (1/4 = 25%)', async () => {
    const snap = await fetchAppData(agent1);
    expect(snap.agents.map((a) => a.id)).toEqual(['ag-1']);
    expect(snap.dos.map((d) => d.id)).toEqual(['do-1']);
    expect(snap.leads.every((l) => l.agent_id === 'ag-1')).toBe(true);
    expect(snap.leads).toHaveLength(6);
    expect(snap.leads.some((l) => l.id === 'ld-6')).toBe(false); // Sneha's lead hidden
    expect(snap.leads.some((l) => l.id === 'ld-9')).toBe(false); // Vikram's lead hidden

    const now = new Date();
    const target = snap.targets.find((t) => t.month === now.getMonth() + 1 && t.year === now.getFullYear());
    expect(target).toBeDefined();
    const issued = computeIssuedPoliciesForPeriod(snap.leads, 'ag-1', target!.month, target!.year);
    expect(issued.count).toBe(1);
    expect(safePercent(issued.count, target!.target_policies)).toBe(25);
  });

  it('decrements issued count & saves stage_history when moving away from Policy Issued', async () => {
    await changeLeadStage(agent1, 'ld-1', 'Lost', 'Policy cancelled during free-look.');
    const snap = await fetchAppData(agent1);
    expect(snap.leads.find((l) => l.id === 'ld-1')?.actual_annual_premium).toBeNull();
    const now = new Date();
    const issued = computeIssuedPoliciesForPeriod(snap.leads, 'ag-1', now.getMonth() + 1, now.getFullYear());
    expect(issued.count).toBe(0);
    const hist = snap.stageHistory.find((h) => h.lead_id === 'ld-1' && h.new_stage === 'Lost');
    expect(hist?.previous_stage).toBe('Policy Issued');
    expect(hist?.notes).toBe('Policy cancelled during free-look.');
  });

  it('refreshes stale lead status when logging a visit or adding a note', async () => {
    let snap = await fetchAppData(agent1);
    const before = snap.leads.find((l) => l.id === 'ld-4')!;
    expect(isLeadStale(before, 14)).toBe(true);

    await addLeadNote(agent1, 'ld-4', 'Called customer; agreed to meet Friday.');
    snap = await fetchAppData(agent1);
    expect(isLeadStale(snap.leads.find((l) => l.id === 'ld-4')!, 14)).toBe(false);

    await addVisit(agent1, 'ld-4', {
      visit_date: new Date().toISOString(),
      visit_notes: 'Shared endowment benefit summary.',
      outcome: 'Very Interested',
      next_follow_up_date: '2026-12-29'
    });
    snap = await fetchAppData(agent1);
    expect(snap.visits.some((v) => v.lead_id === 'ld-4')).toBe(true);
    expect(snap.leads.find((l) => l.id === 'ld-4')!.next_follow_up_date).toBe('2026-12-29');
  });

  it('can create, edit, and withdraw own Pending meeting request, and is blocked from admin actions', async () => {
    const req = await createMeetingRequest(agent1, {
      lead_id: 'ld-2',
      purpose: 'Discuss underwriting docs',
      preferred_at: '2026-12-27T10:00'
    });
    expect(req.status).toBe('Pending');

    const edited = await updatePendingMeeting(agent1, req.id, {
      lead_id: 'ld-2',
      purpose: 'Updated underwriting review',
      preferred_at: '2026-12-27T14:00'
    });
    expect(edited.purpose).toBe('Updated underwriting review');

    await deleteMeeting(agent1, req.id);
    const afterDelete = await fetchAppData(agent1);
    expect(afterDelete.meetings.some((m) => m.id === req.id)).toBe(false);

    // Blocked actions for Agent 1
    await expect(updateMeetingStatus(agent1, 'mt-1', { status: 'Completed' })).rejects.toThrow(/Only DO/i);
    await expect(updateLead(agent1, 'ld-5', { is_archived: true })).rejects.toThrow(/Only Development Officers/i);
    await expect(updateLead(agent1, 'ld-5', { agent_id: 'ag-2' })).rejects.toThrow(/reassign/i);
    await expect(
      upsertTarget(agent1, { agent_id: 'ag-1', month: 12, year: 2026, target_policies: 1, target_premium: 1000 })
    ).rejects.toThrow(/Only Development Officers/i);
    await expect(
      createLead(agent1, {
        customer_name: 'New Prospect',
        mobile_number: '9876543210',
        city_area: 'Indiranagar',
        product_interest: 'Term Shield Plus',
        lead_source: 'Referral',
        expected_annual_premium: 35000,
        agent_id: 'ag-2', // Service overrides to self for agents
        stage: 'New'
      }).then((l) => l.agent_id)
    ).resolves.toBe('ag-1');
  });
});
