import { subDays, addDays, formatISO, format } from 'date-fns';
import type { AppDataSnapshot, Profile } from '@/types';

const now = new Date();
const isoDaysAgo = (d: number) => formatISO(subDays(now, d));
const isoDaysAhead = (d: number) => formatISO(addDays(now, d));
const dateDaysAgo = (d: number) => format(subDays(now, d), 'yyyy-MM-dd');
const dateDaysAhead = (d: number) => format(addDays(now, d), 'yyyy-MM-dd');

export interface DemoAccount {
  id: string;
  email: string;
  role: Profile['role'];
  full_name: string;
  label: string;
  subtitle: string;
  do_id?: string | null;
  agent_id?: string | null;
}

/**
 * Fictional demonstration accounts (passwordless role switcher in Local Demo Mode).
 * NO production passwords are stored or hardcoded anywhere in source code.
 */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@leadtrack.demo',
    role: 'master_admin',
    full_name: 'Meenakshi Sundaram',
    label: 'Master Admin',
    subtitle: 'Full organization-wide visibility',
    do_id: null,
    agent_id: null
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'do1@leadtrack.demo',
    role: 'do',
    full_name: 'Arjun Mehta',
    label: 'Development Officer 1',
    subtitle: 'Indiranagar Branch (Ravi & Sneha)',
    do_id: 'do-1',
    agent_id: null
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'do2@leadtrack.demo',
    role: 'do',
    full_name: 'Kavitha Nair',
    label: 'Development Officer 2',
    subtitle: 'Koramangala Branch (Vikram)',
    do_id: 'do-2',
    agent_id: null
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    email: 'agent1@leadtrack.demo',
    role: 'agent',
    full_name: 'Ravi Kumar',
    label: 'Agent 1 (Ravi)',
    subtitle: 'Reports to Arjun Mehta (DO 1)',
    do_id: 'do-1',
    agent_id: 'ag-1'
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    email: 'agent2@leadtrack.demo',
    role: 'agent',
    full_name: 'Sneha Reddy',
    label: 'Agent 2 (Sneha)',
    subtitle: 'Reports to Arjun Mehta (DO 1)',
    do_id: 'do-1',
    agent_id: 'ag-2'
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    email: 'agent3@leadtrack.demo',
    role: 'agent',
    full_name: 'Vikram Joshi',
    label: 'Agent 3 (Vikram)',
    subtitle: 'Reports to Kavitha Nair (DO 2)',
    do_id: 'do-2',
    agent_id: 'ag-3'
  }
];

export function createDemoSeedData(): AppDataSnapshot {
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  return {
    settings: {
      id: 1,
      organization_name: 'LeadTrack Insurance Advisory',
      stale_threshold_days: 14,
      currency_symbol: '₹',
      fiscal_year_start_month: 4,
      updated_at: isoDaysAgo(10)
    },
    dos: [
      {
        id: 'do-1',
        profile_id: '00000000-0000-4000-8000-000000000002',
        do_code: 'DO-101',
        full_name: 'Arjun Mehta',
        email: 'do1@leadtrack.demo',
        phone: '9845011101',
        branch: 'Indiranagar Branch',
        region: 'South Region',
        is_active: true,
        joined_date: '2022-04-12',
        created_at: isoDaysAgo(300),
        updated_at: isoDaysAgo(15)
      },
      {
        id: 'do-2',
        profile_id: '00000000-0000-4000-8000-000000000003',
        do_code: 'DO-102',
        full_name: 'Kavitha Nair',
        email: 'do2@leadtrack.demo',
        phone: '9845011102',
        branch: 'Koramangala Branch',
        region: 'South Region',
        is_active: true,
        joined_date: '2023-01-20',
        created_at: isoDaysAgo(240),
        updated_at: isoDaysAgo(20)
      }
    ],
    agents: [
      {
        id: 'ag-1',
        profile_id: '00000000-0000-4000-8000-000000000004',
        do_id: 'do-1',
        agent_code: 'AG-201',
        full_name: 'Ravi Kumar',
        email: 'agent1@leadtrack.demo',
        phone: '9845022201',
        city: 'Bengaluru',
        is_active: true,
        joined_date: '2023-06-05',
        created_at: isoDaysAgo(200),
        updated_at: isoDaysAgo(8)
      },
      {
        id: 'ag-2',
        profile_id: '00000000-0000-4000-8000-000000000005',
        do_id: 'do-1',
        agent_code: 'AG-202',
        full_name: 'Sneha Reddy',
        email: 'agent2@leadtrack.demo',
        phone: '9845022202',
        city: 'Bengaluru',
        is_active: true,
        joined_date: '2024-02-14',
        created_at: isoDaysAgo(160),
        updated_at: isoDaysAgo(5)
      },
      {
        id: 'ag-3',
        profile_id: '00000000-0000-4000-8000-000000000006',
        do_id: 'do-2',
        agent_code: 'AG-203',
        full_name: 'Vikram Joshi',
        email: 'agent3@leadtrack.demo',
        phone: '9845022203',
        city: 'Mysuru',
        is_active: true,
        joined_date: '2024-05-01',
        created_at: isoDaysAgo(120),
        updated_at: isoDaysAgo(3)
      }
    ],
    products: [
      { id: 'pr-1', name: 'Term Shield Plus', category: 'Protection', description: 'Pure term life protection with flexible riders.', is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'pr-2', name: 'Future Wealth Endowment', category: 'Savings', description: 'Guaranteed maturity savings plan with life cover.', is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'pr-3', name: 'Bright Child Education', category: 'Child Plan', description: 'Milestone-based higher education funding plan.', is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'pr-4', name: 'RetireEase Annuity', category: 'Retirement', description: 'Guaranteed regular pension income post-retirement.', is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'pr-5', name: 'Family Health Secure', category: 'Health', description: 'Comprehensive family floater health coverage.', is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) }
    ],
    leadSources: [
      { id: 'ls-1', name: 'Referral', description: 'Referred by an existing policyholder.', is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'ls-2', name: 'Cold Call', description: 'Direct outbound phone outreach.', is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'ls-3', name: 'Social Media', description: 'Inbound lead from social channels.', is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'ls-4', name: 'Walk-in', description: 'Direct branch visit inquiry.', is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'ls-5', name: 'Community Event', description: 'Financial literacy seminar or workshop.', is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'ls-6', name: 'Website Inquiry', description: 'Submitted via web inquiry form.', is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) }
    ],
    leadStages: [
      { id: 'st-1', name: 'New', sort_order: 1, color: '#64748B', is_terminal: false, is_won: false, is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'st-2', name: 'Contacted', sort_order: 2, color: '#0284C7', is_terminal: false, is_won: false, is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'st-3', name: 'Met', sort_order: 3, color: '#4F46E5', is_terminal: false, is_won: false, is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'st-4', name: 'Canvassing', sort_order: 4, color: '#7C3AED', is_terminal: false, is_won: false, is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'st-5', name: 'DO Meeting', sort_order: 5, color: '#D97706', is_terminal: false, is_won: false, is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'st-6', name: 'Proposal Submitted', sort_order: 6, color: '#0D9488', is_terminal: false, is_won: false, is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'st-7', name: 'Policy Issued', sort_order: 7, color: '#059669', is_terminal: true, is_won: true, is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) },
      { id: 'st-8', name: 'Lost', sort_order: 8, color: '#DC2626', is_terminal: true, is_won: false, is_active: true, created_at: isoDaysAgo(250), updated_at: isoDaysAgo(50) }
    ],
    leads: [
      {
        id: 'ld-1', lead_code: 'LD-1001', customer_name: 'Ananya Sharma', mobile_number: '9900112201',
        email: 'ananya.s@example.test', address: '14, 2nd Main, Indiranagar', city_area: 'Indiranagar',
        occupation: 'Software Architect', product_interest: 'Term Shield Plus', lead_source: 'Referral',
        expected_annual_premium: 48000, actual_annual_premium: 46500, agent_id: 'ag-1', do_id: 'do-1', stage: 'Policy Issued',
        next_follow_up_date: null, notes: 'Medical cleared and policy bond delivered.',
        is_archived: false, policy_issued_at: isoDaysAgo(3), last_activity_at: isoDaysAgo(3),
        created_by: '00000000-0000-4000-8000-000000000004', created_at: isoDaysAgo(28), updated_at: isoDaysAgo(3)
      },
      {
        id: 'ld-2', lead_code: 'LD-1002', customer_name: 'Rohan Deshmukh', mobile_number: '9900112202',
        email: 'rohan.d@example.test', address: '88, 12th Cross, HSR Layout', city_area: 'HSR Layout',
        occupation: 'Product Manager', product_interest: 'Bright Child Education', lead_source: 'Social Media',
        expected_annual_premium: 72000, agent_id: 'ag-1', do_id: 'do-1', stage: 'Proposal Submitted',
        next_follow_up_date: dateDaysAhead(2), notes: 'Proposal submitted, awaiting underwriting review.',
        is_archived: false, policy_issued_at: null, last_activity_at: isoDaysAgo(2),
        created_by: '00000000-0000-4000-8000-000000000004', created_at: isoDaysAgo(18), updated_at: isoDaysAgo(2)
      },
      {
        id: 'ld-3', lead_code: 'LD-1003', customer_name: 'Priya Menon', mobile_number: '9900112203',
        email: 'priya.m@example.test', address: '22, Lakeview Road, Ulsoor', city_area: 'Ulsoor',
        occupation: 'Dentist', product_interest: 'RetireEase Annuity', lead_source: 'Community Event',
        expected_annual_premium: 120000, agent_id: 'ag-1', do_id: 'do-1', stage: 'DO Meeting',
        next_follow_up_date: dateDaysAhead(1), notes: 'Joint meeting scheduled with DO to compare payout options.',
        is_archived: false, policy_issued_at: null, last_activity_at: isoDaysAgo(1),
        created_by: '00000000-0000-4000-8000-000000000004', created_at: isoDaysAgo(14), updated_at: isoDaysAgo(1)
      },
      {
        id: 'ld-4', lead_code: 'LD-1004', customer_name: 'Suresh Iyer', mobile_number: '9900112204',
        email: 'suresh.i@example.test', address: '5, Temple Street, Malleshwaram', city_area: 'Malleshwaram',
        occupation: 'Business Owner', product_interest: 'Future Wealth Endowment', lead_source: 'Cold Call',
        expected_annual_premium: 95000, agent_id: 'ag-1', do_id: 'do-1', stage: 'Contacted',
        next_follow_up_date: dateDaysAgo(3), notes: 'Initial call completed; awaiting callback.',
        is_archived: false, policy_issued_at: null, last_activity_at: isoDaysAgo(19),
        created_by: '00000000-0000-4000-8000-000000000004', created_at: isoDaysAgo(24), updated_at: isoDaysAgo(19)
      },
      {
        id: 'ld-5', lead_code: 'LD-1005', customer_name: 'Deepak Nair', mobile_number: '9900112205',
        email: 'deepak.n@example.test', address: '31, Residency Road', city_area: 'Central Bengaluru',
        occupation: 'Operations Lead', product_interest: 'Term Shield Plus', lead_source: 'Website Inquiry',
        expected_annual_premium: 42000, agent_id: 'ag-1', do_id: 'do-1', stage: 'New',
        next_follow_up_date: dateDaysAhead(0), notes: 'Requested call back this evening.',
        is_archived: false, policy_issued_at: null, last_activity_at: isoDaysAgo(0),
        created_by: '00000000-0000-4000-8000-000000000004', created_at: isoDaysAgo(1), updated_at: isoDaysAgo(0)
      },
      {
        id: 'ld-6', lead_code: 'LD-1006', customer_name: 'Meera Pillai', mobile_number: '9900112206',
        email: 'meera.p@example.test', address: '41, Green Park, Whitefield', city_area: 'Whitefield',
        occupation: 'HR Director', product_interest: 'Family Health Secure', lead_source: 'Website Inquiry',
        expected_annual_premium: 36000, actual_annual_premium: 35000, agent_id: 'ag-2', do_id: 'do-1', stage: 'Policy Issued',
        next_follow_up_date: null, notes: 'Family floater policy activated cleanly.',
        is_archived: false, policy_issued_at: isoDaysAgo(5), last_activity_at: isoDaysAgo(5),
        created_by: '00000000-0000-4000-8000-000000000005', created_at: isoDaysAgo(32), updated_at: isoDaysAgo(5)
      },
      {
        id: 'ld-7', lead_code: 'LD-1007', customer_name: 'Karthik Rao', mobile_number: '9900112207',
        email: 'karthik.r@example.test', address: '77, 4th Block, Jayanagar', city_area: 'Jayanagar',
        occupation: 'Chartered Accountant', product_interest: 'Term Shield Plus', lead_source: 'Referral',
        expected_annual_premium: 60000, agent_id: 'ag-2', do_id: 'do-1', stage: 'Met',
        next_follow_up_date: dateDaysAhead(3), notes: 'Met at office; requested rider comparison PDF.',
        is_archived: false, policy_issued_at: null, last_activity_at: isoDaysAgo(3),
        created_by: '00000000-0000-4000-8000-000000000005', created_at: isoDaysAgo(12), updated_at: isoDaysAgo(3)
      },
      {
        id: 'ld-8', lead_code: 'LD-1008', customer_name: 'Divya Kulkarni', mobile_number: '9900112208',
        email: 'divya.k@example.test', address: '19, MG Road', city_area: 'MG Road',
        occupation: 'Architect', product_interest: 'Future Wealth Endowment', lead_source: 'Walk-in',
        expected_annual_premium: 84000, agent_id: 'ag-2', do_id: 'do-1', stage: 'Canvassing',
        next_follow_up_date: dateDaysAgo(5), notes: 'Shared brochure; no response in over two weeks.',
        is_archived: false, policy_issued_at: null, last_activity_at: isoDaysAgo(21),
        created_by: '00000000-0000-4000-8000-000000000005', created_at: isoDaysAgo(28), updated_at: isoDaysAgo(21)
      },
      {
        id: 'ld-9', lead_code: 'LD-1009', customer_name: 'Nikhil Verma', mobile_number: '9900112209',
        email: 'nikhil.v@example.test', address: '10, Saraswathipuram', city_area: 'Mysuru',
        occupation: 'Lecturer', product_interest: 'Bright Child Education', lead_source: 'Referral',
        expected_annual_premium: 54000, actual_annual_premium: 52500, agent_id: 'ag-3', do_id: 'do-2', stage: 'Policy Issued',
        next_follow_up_date: null, notes: 'Issued smoothly within 10 days.',
        is_archived: false, policy_issued_at: isoDaysAgo(2), last_activity_at: isoDaysAgo(2),
        created_by: '00000000-0000-4000-8000-000000000006', created_at: isoDaysAgo(20), updated_at: isoDaysAgo(2)
      },
      {
        id: 'ld-10', lead_code: 'LD-1010', customer_name: 'Pooja Bhat', mobile_number: '9900112210',
        email: 'pooja.b@example.test', address: '63, Gokulam 3rd Stage', city_area: 'Mysuru',
        occupation: 'Pharmacist', product_interest: 'Family Health Secure', lead_source: 'Social Media',
        expected_annual_premium: 28000, agent_id: 'ag-3', do_id: 'do-2', stage: 'New',
        next_follow_up_date: dateDaysAhead(0), notes: 'Fresh lead captured via social campaign.',
        is_archived: false, policy_issued_at: null, last_activity_at: isoDaysAgo(1),
        created_by: '00000000-0000-4000-8000-000000000006', created_at: isoDaysAgo(1), updated_at: isoDaysAgo(1)
      },
      {
        id: 'ld-11', lead_code: 'LD-1011', customer_name: 'Manoj Gowda', mobile_number: '9900112211',
        email: 'manoj.g@example.test', address: '9, Vijayanagar', city_area: 'Mysuru',
        occupation: 'Contractor', product_interest: 'RetireEase Annuity', lead_source: 'Cold Call',
        expected_annual_premium: 110000, agent_id: 'ag-3', do_id: 'do-2', stage: 'Lost',
        next_follow_up_date: null, notes: 'Decided to defer purchase until next financial year.',
        is_archived: false, policy_issued_at: null, last_activity_at: isoDaysAgo(22),
        created_by: '00000000-0000-4000-8000-000000000006', created_at: isoDaysAgo(40), updated_at: isoDaysAgo(22)
      },
      {
        id: 'ld-12', lead_code: 'LD-1012', customer_name: 'Lakshmi Venkat', mobile_number: '9900112212',
        email: 'lakshmi.v@example.test', address: '55, Kuvempunagar', city_area: 'Mysuru',
        occupation: 'Boutique Owner', product_interest: 'Future Wealth Endowment', lead_source: 'Community Event',
        expected_annual_premium: 65000, agent_id: 'ag-3', do_id: 'do-2', stage: 'Proposal Submitted',
        next_follow_up_date: dateDaysAgo(1), notes: 'KYCs submitted; awaiting branch sign-off.',
        is_archived: false, policy_issued_at: null, last_activity_at: isoDaysAgo(16),
        created_by: '00000000-0000-4000-8000-000000000006', created_at: isoDaysAgo(35), updated_at: isoDaysAgo(16)
      },
      {
        id: 'ld-13', lead_code: 'LD-1013', customer_name: 'Harish Shetty', mobile_number: '9900112213',
        email: 'harish.s@example.test', address: '12, Bannerghatta Road', city_area: 'Bannerghatta',
        occupation: 'Finance Analyst', product_interest: 'Term Shield Plus', lead_source: 'Referral',
        expected_annual_premium: 52000, actual_annual_premium: 50800, agent_id: 'ag-1', do_id: 'do-1', stage: 'Policy Issued',
        next_follow_up_date: null, notes: 'Prior month issued policy.',
        is_archived: false, policy_issued_at: isoDaysAgo(38), last_activity_at: isoDaysAgo(38),
        created_by: '00000000-0000-4000-8000-000000000004', created_at: isoDaysAgo(60), updated_at: isoDaysAgo(38)
      },
      {
        id: 'ld-14', lead_code: 'LD-1014', customer_name: 'Nandini Rao', mobile_number: '9900112214',
        email: 'nandini.r@example.test', address: '28, Rajajinagar', city_area: 'Rajajinagar',
        occupation: 'Pediatrician', product_interest: 'Bright Child Education', lead_source: 'Walk-in',
        expected_annual_premium: 90000, agent_id: 'ag-2', do_id: 'do-1', stage: 'Lost',
        next_follow_up_date: null, notes: 'Opted for an alternate short-term FD.',
        is_archived: false, policy_issued_at: null, last_activity_at: isoDaysAgo(18),
        created_by: '00000000-0000-4000-8000-000000000005', created_at: isoDaysAgo(48), updated_at: isoDaysAgo(18)
      }
    ],
    stageHistory: [
      { id: 'sh-1', lead_id: 'ld-1', previous_stage: null, new_stage: 'New', changed_by: '00000000-0000-4000-8000-000000000004', changed_by_name: 'Ravi Kumar', notes: 'Lead created via referral.', changed_at: isoDaysAgo(28) },
      { id: 'sh-2', lead_id: 'ld-1', previous_stage: 'New', new_stage: 'Contacted', changed_by: '00000000-0000-4000-8000-000000000004', changed_by_name: 'Ravi Kumar', notes: 'Spoke on phone; interested in 1 Cr term cover.', changed_at: isoDaysAgo(24) },
      { id: 'sh-3', lead_id: 'ld-1', previous_stage: 'Contacted', new_stage: 'Proposal Submitted', changed_by: '00000000-0000-4000-8000-000000000004', changed_by_name: 'Ravi Kumar', notes: 'Application and KYC uploaded.', changed_at: isoDaysAgo(10) },
      { id: 'sh-4', lead_id: 'ld-1', previous_stage: 'Proposal Submitted', new_stage: 'Policy Issued', changed_by: '00000000-0000-4000-8000-000000000002', changed_by_name: 'Arjun Mehta', notes: 'Underwriting approved and bond issued.', changed_at: isoDaysAgo(3) },
      { id: 'sh-5', lead_id: 'ld-2', previous_stage: null, new_stage: 'New', changed_by: '00000000-0000-4000-8000-000000000004', changed_by_name: 'Ravi Kumar', notes: 'Lead created from social media inquiry.', changed_at: isoDaysAgo(18) },
      { id: 'sh-6', lead_id: 'ld-2', previous_stage: 'New', new_stage: 'Proposal Submitted', changed_by: '00000000-0000-4000-8000-000000000004', changed_by_name: 'Ravi Kumar', notes: 'Fast-tracked proposal with education milestone rider.', changed_at: isoDaysAgo(2) },
      { id: 'sh-7', lead_id: 'ld-3', previous_stage: null, new_stage: 'New', changed_by: '00000000-0000-4000-8000-000000000004', changed_by_name: 'Ravi Kumar', notes: 'Met at financial literacy event.', changed_at: isoDaysAgo(14) },
      { id: 'sh-8', lead_id: 'ld-3', previous_stage: 'New', new_stage: 'DO Meeting', changed_by: '00000000-0000-4000-8000-000000000004', changed_by_name: 'Ravi Kumar', notes: 'Requested DO joint call for annuity math.', changed_at: isoDaysAgo(1) },
      { id: 'sh-9', lead_id: 'ld-6', previous_stage: 'Proposal Submitted', new_stage: 'Policy Issued', changed_by: '00000000-0000-4000-8000-000000000005', changed_by_name: 'Sneha Reddy', notes: 'Family floater approved.', changed_at: isoDaysAgo(5) },
      { id: 'sh-10', lead_id: 'ld-9', previous_stage: 'Proposal Submitted', new_stage: 'Policy Issued', changed_by: '00000000-0000-4000-8000-000000000006', changed_by_name: 'Vikram Joshi', notes: 'Policy bond dispatched.', changed_at: isoDaysAgo(2) }
    ],
    visits: [
      {
        id: 'vs-1', lead_id: 'ld-1', visit_date: isoDaysAgo(12),
        visit_notes: 'Collected signed proposal form and income proof at client office.',
        outcome: 'Documents Collected', next_follow_up_date: dateDaysAgo(5),
        created_by: '00000000-0000-4000-8000-000000000004', created_by_name: 'Ravi Kumar', created_at: isoDaysAgo(12)
      },
      {
        id: 'vs-2', lead_id: 'ld-2', visit_date: isoDaysAgo(4),
        visit_notes: 'Walked family through Bright Child Education maturity illustration.',
        outcome: 'Very Interested', next_follow_up_date: dateDaysAhead(2),
        created_by: '00000000-0000-4000-8000-000000000004', created_by_name: 'Ravi Kumar', created_at: isoDaysAgo(4)
      },
      {
        id: 'vs-3', lead_id: 'ld-7', visit_date: isoDaysAgo(3),
        visit_notes: 'Met at Jayanagar clinic; discussed accidental & critical illness riders.',
        outcome: 'Follow-up Requested', next_follow_up_date: dateDaysAhead(3),
        created_by: '00000000-0000-4000-8000-000000000005', created_by_name: 'Sneha Reddy', created_at: isoDaysAgo(3)
      }
    ],
    leadNotes: [
      {
        id: 'ln-1', lead_id: 'ld-2', content: 'Customer prefers annual ECS debit on the 5th of every month.',
        created_by: '00000000-0000-4000-8000-000000000004', created_by_name: 'Ravi Kumar', created_at: isoDaysAgo(2)
      },
      {
        id: 'ln-2', lead_id: 'ld-3', content: 'Bring 10-year vs 15-year annuity comparison sheet to DO meeting.',
        created_by: '00000000-0000-4000-8000-000000000004', created_by_name: 'Ravi Kumar', created_at: isoDaysAgo(1)
      },
      {
        id: 'ln-3', lead_id: 'ld-7', content: 'Sent brochure over email; confirm receipt before next visit.',
        created_by: '00000000-0000-4000-8000-000000000005', created_by_name: 'Sneha Reddy', created_at: isoDaysAgo(3)
      }
    ],
    targets: [
      {
        id: 'tg-1', agent_id: 'ag-1', do_id: 'do-1', month: currentMonth, year: currentYear,
        target_policies: 4, target_premium: 240000, notes: 'Focus on Term & Child plans',
        created_by: '00000000-0000-4000-8000-000000000002', created_at: isoDaysAgo(15), updated_at: isoDaysAgo(15)
      },
      {
        id: 'tg-2', agent_id: 'ag-2', do_id: 'do-1', month: currentMonth, year: currentYear,
        target_policies: 3, target_premium: 180000, notes: 'Prioritize family floater policies',
        created_by: '00000000-0000-4000-8000-000000000002', created_at: isoDaysAgo(15), updated_at: isoDaysAgo(15)
      },
      {
        id: 'tg-3', agent_id: 'ag-3', do_id: 'do-2', month: currentMonth, year: currentYear,
        target_policies: 3, target_premium: 150000, notes: 'Grow Mysuru referral pipeline',
        created_by: '00000000-0000-4000-8000-000000000003', created_at: isoDaysAgo(15), updated_at: isoDaysAgo(15)
      }
    ],
    meetings: [
      {
        id: 'mt-1', agent_id: 'ag-1', do_id: 'do-1', lead_id: 'ld-3',
        purpose: 'Joint retirement annuity briefing with Priya Menon',
        preferred_at: isoDaysAhead(2), rescheduled_at: null, status: 'Accepted',
        do_response_notes: 'Confirmed. Bring payout illustration.', outcome: null,
        created_at: isoDaysAgo(2), updated_at: isoDaysAgo(1)
      },
      {
        id: 'mt-2', agent_id: 'ag-2', do_id: 'do-1', lead_id: 'ld-7',
        purpose: 'Review Term Shield rider comparison for Karthik Rao',
        preferred_at: isoDaysAhead(3), rescheduled_at: null, status: 'Pending',
        do_response_notes: null, outcome: null,
        created_at: isoDaysAgo(1), updated_at: isoDaysAgo(1)
      },
      {
        id: 'mt-3', agent_id: 'ag-3', do_id: 'do-2', lead_id: 'ld-9',
        purpose: 'Final sign-off call for Nikhil Verma education plan',
        preferred_at: isoDaysAgo(3), rescheduled_at: null, status: 'Completed',
        do_response_notes: 'Great preparation.', outcome: 'Customer signed proposal and paid first premium.',
        created_at: isoDaysAgo(6), updated_at: isoDaysAgo(2)
      },
      {
        id: 'mt-4', agent_id: 'ag-1', do_id: 'do-1', lead_id: 'ld-2',
        purpose: 'Underwriting query walkthrough for Rohan Deshmukh',
        preferred_at: isoDaysAhead(5), rescheduled_at: isoDaysAhead(6), status: 'Rescheduled',
        do_response_notes: 'Moved by one day due to branch review.', outcome: null,
        created_at: isoDaysAgo(3), updated_at: isoDaysAgo(1)
      }
    ]
  };
}
