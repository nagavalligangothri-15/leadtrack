-- =============================================================================
-- LeadTrack Fictional Demo Seed Data
-- =============================================================================
-- IMPORTANT:
-- 1. All records below are 100% fictional. Do NOT use real customer or LIC data.
-- 2. To bind real Supabase Auth logins to these accounts, create the users in
--    Supabase Dashboard -> Authentication -> Users (choose strong passwords there,
--    NEVER hardcode production passwords in SQL files):
--      - admin@leadtrack.demo   (role: master_admin)
--      - do1@leadtrack.demo     (role: do)
--      - do2@leadtrack.demo     (role: do)
--      - agent1@leadtrack.demo  (role: agent -> DO 1)
--      - agent2@leadtrack.demo  (role: agent -> DO 1)
--      - agent3@leadtrack.demo  (role: agent -> DO 2)
--    Then run the profile-linking snippet at the bottom of this file.
-- =============================================================================

-- 1. System Settings
INSERT INTO public.system_settings (id, organization_name, stale_threshold_days, currency_symbol, fiscal_year_start_month)
VALUES (1, 'LeadTrack Insurance Advisory', 14, '₹', 4)
ON CONFLICT (id) DO NOTHING;

-- 2. Master Products
INSERT INTO public.products (name, category, description, is_active) VALUES
  ('Term Shield Plus', 'Protection', 'Pure term life protection plan with flexible riders.', TRUE),
  ('Future Wealth Endowment', 'Savings', 'Guaranteed maturity savings plan with life cover.', TRUE),
  ('Bright Child Education', 'Child Plan', 'Milestone-based education funding plan.', TRUE),
  ('RetireEase Annuity', 'Retirement', 'Guaranteed regular pension income after retirement.', TRUE),
  ('Family Health Secure', 'Health', 'Comprehensive family floater health coverage.', TRUE)
ON CONFLICT (name) DO NOTHING;

-- 3. Lead Sources
INSERT INTO public.lead_sources (name, description, is_active) VALUES
  ('Referral', 'Referred by an existing satisfied policyholder.', TRUE),
  ('Cold Call', 'Direct outbound outreach call.', TRUE),
  ('Social Media', 'Inbound inquiry from social channels.', TRUE),
  ('Walk-in', 'Direct branch or office inquiry.', TRUE),
  ('Community Event', 'Financial literacy workshop or seminar.', TRUE),
  ('Website Inquiry', 'Submitted via advisory web form.', TRUE)
ON CONFLICT (name) DO NOTHING;

-- 4. Lead Stages
INSERT INTO public.lead_stages (name, sort_order, color, is_terminal, is_won, is_active) VALUES
  ('New', 1, '#64748B', FALSE, FALSE, TRUE),
  ('Contacted', 2, '#0284C7', FALSE, FALSE, TRUE),
  ('Met', 3, '#4F46E5', FALSE, FALSE, TRUE),
  ('Canvassing', 4, '#7C3AED', FALSE, FALSE, TRUE),
  ('DO Meeting', 5, '#D97706', FALSE, FALSE, TRUE),
  ('Proposal Submitted', 6, '#0D9488', FALSE, FALSE, TRUE),
  ('Policy Issued', 7, '#059669', TRUE, TRUE, TRUE),
  ('Lost', 8, '#DC2626', TRUE, FALSE, TRUE)
ON CONFLICT (name) DO NOTHING;

-- 5. Development Officers
INSERT INTO public.dos (id, do_code, full_name, email, phone, branch, region, is_active, joined_date) VALUES
  ('11111111-1111-4111-8111-111111111101', 'DO-101', 'Arjun Mehta', 'do1@leadtrack.demo', '9845011101', 'Indiranagar Branch', 'South Region', TRUE, '2022-04-12'),
  ('11111111-1111-4111-8111-111111111102', 'DO-102', 'Kavitha Nair', 'do2@leadtrack.demo', '9845011102', 'Koramangala Branch', 'South Region', TRUE, '2023-01-20')
ON CONFLICT (email) DO NOTHING;

-- 6. Agents
INSERT INTO public.agents (id, do_id, agent_code, full_name, email, phone, city, is_active, joined_date) VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'AG-201', 'Ravi Kumar', 'agent1@leadtrack.demo', '9845022201', 'Bengaluru', TRUE, '2023-06-05'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'AG-202', 'Sneha Reddy', 'agent2@leadtrack.demo', '9845022202', 'Bengaluru', TRUE, '2024-02-14'),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'AG-203', 'Vikram Joshi', 'agent3@leadtrack.demo', '9845022203', 'Mysuru', TRUE, '2024-05-01')
ON CONFLICT (email) DO NOTHING;

-- 7. Sample Leads across all 8 stages (including stale leads > 14 days old)
INSERT INTO public.leads (
  id, lead_code, customer_name, mobile_number, email, address, city_area, occupation,
  product_interest, lead_source, expected_annual_premium, actual_annual_premium, agent_id, do_id, stage,
  next_follow_up_date, notes, policy_issued_at, last_activity_at, created_at
) VALUES
  ('33333333-3333-4333-8333-333333333301', 'LD-1001', 'Ananya Sharma', '9900112201', 'ananya.s@example.test', '14, 2nd Main, Indiranagar', 'Indiranagar', 'Software Architect',
   'Term Shield Plus', 'Referral', 48000, 46500, '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Policy Issued',
   NULL, 'Medical cleared and policy bond delivered.', NOW() - INTERVAL '4 days', NOW() - INTERVAL '4 days', NOW() - INTERVAL '32 days'),

  ('33333333-3333-4333-8333-333333333302', 'LD-1002', 'Rohan Deshmukh', '9900112202', 'rohan.d@example.test', '88, 12th Cross, HSR Layout', 'HSR Layout', 'Product Manager',
   'Bright Child Education', 'Social Media', 72000, NULL, '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Proposal Submitted',
   CURRENT_DATE + 2, 'Proposal submitted, awaiting underwriting review.', NULL, NOW() - INTERVAL '2 days', NOW() - INTERVAL '18 days'),

  ('33333333-3333-4333-8333-333333333303', 'LD-1003', 'Priya Menon', '9900112203', 'priya.m@example.test', '22, Lakeview Road, Ulsoor', 'Ulsoor', 'Dentist',
   'RetireEase Annuity', 'Community Event', 120000, NULL, '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'DO Meeting',
   CURRENT_DATE + 1, 'Joint meeting scheduled with DO to compare payout options.', NULL, NOW() - INTERVAL '1 day', NOW() - INTERVAL '14 days'),

  ('33333333-3333-4333-8333-333333333304', 'LD-1004', 'Suresh Iyer', '9900112204', 'suresh.i@example.test', '5, Temple Street, Malleshwaram', 'Malleshwaram', 'Business Owner',
   'Future Wealth Endowment', 'Cold Call', 95000, NULL, '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Contacted',
   CURRENT_DATE - 3, 'Initial call completed; waiting for callback.', NULL, NOW() - INTERVAL '19 days', NOW() - INTERVAL '24 days'),

  ('33333333-3333-4333-8333-333333333305', 'LD-1005', 'Meera Pillai', '9900112205', 'meera.p@example.test', '41, Green Park, Whitefield', 'Whitefield', 'HR Lead',
   'Family Health Secure', 'Website Inquiry', 36000, 35000, '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Policy Issued',
   NULL, 'Family floater policy activated.', NOW() - INTERVAL '6 days', NOW() - INTERVAL '6 days', NOW() - INTERVAL '29 days'),

  ('33333333-3333-4333-8333-333333333306', 'LD-1006', 'Karthik Rao', '9900112206', 'karthik.r@example.test', '77, 4th Block, Jayanagar', 'Jayanagar', 'Chartered Accountant',
   'Term Shield Plus', 'Referral', 60000, NULL, '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Met',
   CURRENT_DATE + 3, 'Met at office; requested rider comparison PDF.', NULL, NOW() - INTERVAL '3 days', NOW() - INTERVAL '12 days'),

  ('33333333-3333-4333-8333-333333333307', 'LD-1007', 'Divya Kulkarni', '9900112207', 'divya.k@example.test', '19, MG Road', 'MG Road', 'Architect',
   'Future Wealth Endowment', 'Walk-in', 84000, NULL, '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Canvassing',
   CURRENT_DATE - 5, 'Shared brochure; no reply in over two weeks.', NULL, NOW() - INTERVAL '21 days', NOW() - INTERVAL '28 days'),

  ('33333333-3333-4333-8333-333333333308', 'LD-1008', 'Nikhil Verma', '9900112208', 'nikhil.v@example.test', '10, Saraswathipuram', 'Mysuru', 'Lecturer',
   'Bright Child Education', 'Referral', 54000, 52500, '22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'Policy Issued',
   NULL, 'Issued smoothly within 10 days.', NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days', NOW() - INTERVAL '20 days'),

  ('33333333-3333-4333-8333-333333333309', 'LD-1009', 'Pooja Bhat', '9900112209', 'pooja.b@example.test', '63, Gokulam 3rd Stage', 'Mysuru', 'Pharmacist',
   'Family Health Secure', 'Social Media', 28000, NULL, '22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'New',
   CURRENT_DATE, 'Fresh lead captured via social campaign.', NULL, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'),

  ('33333333-3333-4333-8333-333333333310', 'LD-1010', 'Manoj Gowda', '9900112210', 'manoj.g@example.test', '9, Vijayanagar', 'Mysuru', 'Contractor',
   'RetireEase Annuity', 'Cold Call', 110000, NULL, '22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'Lost',
   NULL, 'Decided to defer purchase until next financial year.', NULL, NOW() - INTERVAL '22 days', NOW() - INTERVAL '40 days')
ON CONFLICT (lead_code) DO NOTHING;

-- 8. Monthly Targets for current month
INSERT INTO public.targets (agent_id, do_id, month, year, target_policies, target_premium, notes) VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', EXTRACT(MONTH FROM CURRENT_DATE)::INT, EXTRACT(YEAR FROM CURRENT_DATE)::INT, 4, 240000, 'Focus on Term and Child plans'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', EXTRACT(MONTH FROM CURRENT_DATE)::INT, EXTRACT(YEAR FROM CURRENT_DATE)::INT, 3, 180000, 'Prioritize family floater renewals'),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', EXTRACT(MONTH FROM CURRENT_DATE)::INT, EXTRACT(YEAR FROM CURRENT_DATE)::INT, 3, 150000, 'Grow Mysuru referral pipeline')
ON CONFLICT (agent_id, month, year) DO NOTHING;

-- 9. Sample Meetings
INSERT INTO public.meetings (id, agent_id, do_id, lead_id, purpose, preferred_at, status, do_response_notes, outcome) VALUES
  ('44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', '33333333-3333-4333-8333-333333333303',
   'Joint retirement annuity briefing with Priya Menon', NOW() + INTERVAL '2 days', 'Accepted', 'Confirmed. Bring payout illustration.', NULL),
  ('44444444-4444-4444-8444-444444444402', '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', '33333333-3333-4333-8333-333333333306',
   'Review Term Shield rider comparison for Karthik Rao', NOW() + INTERVAL '3 days', 'Pending', NULL, NULL),
  ('44444444-4444-4444-8444-444444444403', '22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', '33333333-3333-4333-8333-333333333308',
   'Final sign-off call for Nikhil Verma education plan', NOW() - INTERVAL '3 days', 'Completed', 'Great preparation.', 'Customer signed proposal and paid first premium.')
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- OPTIONAL: Link Supabase Auth Users -> profiles -> dos / agents
-- Run this AFTER creating users in Supabase Dashboard -> Authentication -> Users:
-- =============================================================================
/*
INSERT INTO public.profiles (id, email, full_name, role, is_active)
SELECT id, email,
  CASE email
    WHEN 'admin@leadtrack.demo' THEN 'Meenakshi Sundaram'
    WHEN 'do1@leadtrack.demo' THEN 'Arjun Mehta'
    WHEN 'do2@leadtrack.demo' THEN 'Kavitha Nair'
    WHEN 'agent1@leadtrack.demo' THEN 'Ravi Kumar'
    WHEN 'agent2@leadtrack.demo' THEN 'Sneha Reddy'
    WHEN 'agent3@leadtrack.demo' THEN 'Vikram Joshi'
    ELSE split_part(email, '@', 1)
  END,
  CASE email
    WHEN 'admin@leadtrack.demo' THEN 'master_admin'::user_role
    WHEN 'do1@leadtrack.demo' THEN 'do'::user_role
    WHEN 'do2@leadtrack.demo' THEN 'do'::user_role
    ELSE 'agent'::user_role
  END,
  TRUE
FROM auth.users
WHERE email IN (
  'admin@leadtrack.demo', 'do1@leadtrack.demo', 'do2@leadtrack.demo',
  'agent1@leadtrack.demo', 'agent2@leadtrack.demo', 'agent3@leadtrack.demo'
)
ON CONFLICT (id) DO NOTHING;

UPDATE public.dos d SET profile_id = p.id FROM public.profiles p WHERE d.email = p.email;
UPDATE public.agents a SET profile_id = p.id FROM public.profiles p WHERE a.email = p.email;
*/
