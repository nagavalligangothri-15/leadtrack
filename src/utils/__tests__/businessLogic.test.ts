import { describe, it, expect } from 'vitest';
import {
  canUserAccessLead,
  canUserArchiveLead,
  canUserManageAdmin,
  canUserManageTeam,
  computeIssuedPoliciesForPeriod,
  escapeCsvCell,
  isFollowUpDue,
  isLeadStale,
  safePercent
} from '@/utils/calculations';
import { leadSchema, loginSchema, targetSchema } from '@/utils/validation';
import type { Lead, Profile } from '@/types';

const now = new Date('2026-12-23T12:00:00Z');

function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: 'ld-test-1',
    lead_code: 'LD-9001',
    customer_name: 'Test Customer',
    mobile_number: '9876543210',
    email: 'test@example.test',
    address: '10 Main Road',
    city_area: 'Indiranagar',
    occupation: 'Engineer',
    product_interest: 'Term Shield Plus',
    lead_source: 'Referral',
    expected_annual_premium: 50000,
    agent_id: 'ag-1',
    do_id: 'do-1',
    stage: 'New',
    next_follow_up_date: null,
    notes: '',
    is_archived: false,
    policy_issued_at: null,
    last_activity_at: '2026-12-20T12:00:00Z',
    created_at: '2026-12-01T12:00:00Z',
    updated_at: '2026-12-20T12:00:00Z',
    ...overrides
  };
}

const adminProfile: Profile = {
  id: 'u-admin',
  email: 'admin@leadtrack.demo',
  full_name: 'Admin User',
  role: 'master_admin',
  is_active: true,
  created_at: now.toISOString(),
  updated_at: now.toISOString()
};

const do1Profile: Profile = {
  id: 'u-do1',
  email: 'do1@leadtrack.demo',
  full_name: 'DO One',
  role: 'do',
  do_id: 'do-1',
  is_active: true,
  created_at: now.toISOString(),
  updated_at: now.toISOString()
};

const do2Profile: Profile = {
  id: 'u-do2',
  email: 'do2@leadtrack.demo',
  full_name: 'DO Two',
  role: 'do',
  do_id: 'do-2',
  is_active: true,
  created_at: now.toISOString(),
  updated_at: now.toISOString()
};

const agent1Profile: Profile = {
  id: 'u-ag1',
  email: 'agent1@leadtrack.demo',
  full_name: 'Agent One',
  role: 'agent',
  agent_id: 'ag-1',
  do_id: 'do-1',
  is_active: true,
  created_at: now.toISOString(),
  updated_at: now.toISOString()
};

const agent2Profile: Profile = {
  id: 'u-ag2',
  email: 'agent2@leadtrack.demo',
  full_name: 'Agent Two',
  role: 'agent',
  agent_id: 'ag-2',
  do_id: 'do-1',
  is_active: true,
  created_at: now.toISOString(),
  updated_at: now.toISOString()
};

describe('safePercent (Zero target & NaN safety)', () => {
  it('computes standard achievement percentage', () => {
    expect(safePercent(1, 4)).toBe(25);
    expect(safePercent(3, 4)).toBe(75);
    expect(safePercent(5, 4)).toBe(125);
  });

  it('returns 0 instead of NaN or Infinity when denominator is 0', () => {
    expect(safePercent(2, 0)).toBe(0);
    expect(safePercent(0, 0)).toBe(0);
    expect(safePercent(1, -5)).toBe(0);
  });
});

describe('isLeadStale (14-day rule)', () => {
  it('marks active lead inactive for >= 14 days as stale', () => {
    const lead = makeLead({ stage: 'Contacted', last_activity_at: '2026-12-09T10:00:00Z' });
    expect(isLeadStale(lead, 14, now)).toBe(true);
  });

  it('does not mark lead inactive for 13 days as stale', () => {
    const lead = makeLead({ stage: 'Contacted', last_activity_at: '2026-12-10T10:00:00Z' });
    expect(isLeadStale(lead, 14, now)).toBe(false);
  });

  it('never marks Policy Issued or Lost leads as stale', () => {
    const won = makeLead({ stage: 'Policy Issued', last_activity_at: '2026-10-01T10:00:00Z' });
    const lost = makeLead({ stage: 'Lost', last_activity_at: '2026-10-01T10:00:00Z' });
    expect(isLeadStale(won, 14, now)).toBe(false);
    expect(isLeadStale(lost, 14, now)).toBe(false);
  });

  it('does not mark archived leads as stale', () => {
    const archived = makeLead({ is_archived: true, last_activity_at: '2026-10-01T10:00:00Z' });
    expect(isLeadStale(archived, 14, now)).toBe(false);
  });
});

describe('computeIssuedPoliciesForPeriod (Target accuracy & deduplication)', () => {
  it('counts only unique Policy Issued leads in the matching month/year', () => {
    const l1 = makeLead({ id: 'l1', stage: 'Policy Issued', policy_issued_at: '2026-12-10T10:00:00Z', expected_annual_premium: 40000, actual_annual_premium: 38500 });
    const l2 = makeLead({ id: 'l2', stage: 'Proposal Submitted', policy_issued_at: null, expected_annual_premium: 60000 });
    const l3 = makeLead({ id: 'l3', stage: 'Policy Issued', policy_issued_at: '2026-11-28T10:00:00Z', expected_annual_premium: 30000, actual_annual_premium: 29000 });
    const l4 = makeLead({ id: 'l4', stage: 'Policy Issued', is_archived: true, policy_issued_at: '2026-12-12T10:00:00Z', expected_annual_premium: 25000, actual_annual_premium: 24000 });
    // Duplicate entry with same id should never double-count
    const result = computeIssuedPoliciesForPeriod([l1, l1, l2, l3, l4], 'ag-1', 12, 2026);
    expect(result.count).toBe(1);
    expect(result.premium).toBe(38500);
  });

  it('reduces count when a lead moves away from Policy Issued', () => {
    const moved = makeLead({ id: 'l1', stage: 'Lost', policy_issued_at: null });
    const result = computeIssuedPoliciesForPeriod([moved], 'ag-1', 12, 2026);
    expect(result.count).toBe(0);
    expect(result.premium).toBe(0);
  });
});

describe('RBAC Authorization Scoping', () => {
  const do1Agent1Lead = makeLead({ agent_id: 'ag-1', do_id: 'do-1' });
  const do2Agent3Lead = makeLead({ agent_id: 'ag-3', do_id: 'do-2' });

  it('allows Master Admin to access all leads and admin actions', () => {
    expect(canUserAccessLead(adminProfile, do1Agent1Lead)).toBe(true);
    expect(canUserAccessLead(adminProfile, do2Agent3Lead)).toBe(true);
    expect(canUserManageAdmin(adminProfile)).toBe(true);
    expect(canUserArchiveLead(adminProfile, do2Agent3Lead)).toBe(true);
  });

  it('restricts DO-1 from accessing or deleting DO-2 leads', () => {
    expect(canUserAccessLead(do1Profile, do1Agent1Lead)).toBe(true);
    expect(canUserAccessLead(do1Profile, do2Agent3Lead)).toBe(false);
    expect(canUserAccessLead(do2Profile, do1Agent1Lead)).toBe(false);
    expect(canUserArchiveLead(do1Profile, do1Agent1Lead)).toBe(true);
    expect(canUserArchiveLead(do1Profile, do2Agent3Lead)).toBe(false);
    expect(canUserManageTeam(do1Profile)).toBe(true);
    expect(canUserManageAdmin(do1Profile)).toBe(false);
  });

  it('restricts Agent-1 from accessing Agent-2 or admin/delete actions', () => {
    expect(canUserAccessLead(agent1Profile, do1Agent1Lead)).toBe(true);
    expect(canUserAccessLead(agent2Profile, do1Agent1Lead)).toBe(false);
    expect(canUserArchiveLead(agent1Profile, do1Agent1Lead)).toBe(false);
    expect(canUserManageTeam(agent1Profile)).toBe(false);
    expect(canUserManageAdmin(agent1Profile)).toBe(false);
  });
});

describe('Follow-up date detection', () => {
  it('detects today and overdue follow-ups', () => {
    expect(isFollowUpDue('2026-12-23', now)).toBe(true);
    expect(isFollowUpDue('2026-12-20', now)).toBe(true);
    expect(isFollowUpDue('2026-12-25', now)).toBe(false);
    expect(isFollowUpDue(null, now)).toBe(false);
  });

  it('uses the supplied reference date rather than the system date', () => {
    const referenceDate = new Date('2026-12-23T12:00:00Z');
    expect(isFollowUpDue('2026-12-23', referenceDate)).toBe(true);
    expect(isFollowUpDue('2026-12-24', referenceDate)).toBe(false);
  });
});

describe('CSV export injection protection', () => {
  it('neutralizes formula prefixes and escapes quotes', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+12345')).toBe('"\'+12345"');
    expect(escapeCsvCell('Normal Name')).toBe('"Normal Name"');
  });
});

describe('Zod validation schemas', () => {
  it('accepts valid lead and rejects invalid mobile number', () => {
    const valid = leadSchema.safeParse({
      customer_name: 'Riya Kapoor',
      mobile_number: '9876543210',
      email: 'riya@example.test',
      city_area: 'Koramangala',
      product_interest: 'Term Shield Plus',
      lead_source: 'Referral',
      expected_annual_premium: 55000,
      agent_id: 'ag-1',
      stage: 'New'
    });

    expect(valid.success).toBe(true);

    const invalid = leadSchema.safeParse({
      customer_name: 'R',
      mobile_number: '12345',
      city_area: '',
      product_interest: '',
      lead_source: '',
      expected_annual_premium: -100,
      agent_id: 'ag-1',
      stage: 'New'
    });
    expect(invalid.success).toBe(false);
  });

  it('requires an actual annual premium when a lead is moved to Policy Issued', () => {
    const lead = {
      customer_name: 'Riya Kapoor',
      mobile_number: '9876543210',
      city_area: 'Koramangala',
      product_interest: 'Term Shield Plus',
      lead_source: 'Referral',
      expected_annual_premium: 55000,
      agent_id: 'ag-1',
      stage: 'Policy Issued'
    };
    expect(leadSchema.safeParse(lead).success).toBe(false);
    expect(leadSchema.safeParse({ ...lead, actual_annual_premium: 51000 }).success).toBe(true);
  });

  it('rejects short passwords and negative targets', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '123' }).success).toBe(false);
    expect(
      targetSchema.safeParse({
        agent_id: 'ag-1',
        month: 12,
        year: 2026,
        target_policies: -1,
        target_premium: 100000
      }).success
    ).toBe(false);
  });
});
