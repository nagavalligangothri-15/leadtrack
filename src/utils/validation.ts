import { z } from 'zod';
import { LEAD_STAGES } from '@/lib/constants';

const mobileRegex = /^[6-9][0-9]{9}$/;

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters')
});

export const leadSchema = z.object({
  customer_name: z.string().trim().min(2, 'Customer name must be at least 2 characters').max(100),
  mobile_number: z
    .string()
    .trim()
    .regex(mobileRegex, 'Enter a valid 10-digit Indian mobile number starting with 6–9'),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .optional()
    .or(z.literal('')),
  address: z.string().trim().max(250).optional().or(z.literal('')),
  city_area: z.string().trim().min(2, 'City / Area is required').max(100),
  occupation: z.string().trim().max(100).optional().or(z.literal('')),
  product_interest: z.string().trim().min(1, 'Select a product'),
  lead_source: z.string().trim().min(1, 'Select a lead source'),
  expected_annual_premium: z.coerce
    .number({ invalid_type_error: 'Enter a valid amount' })
    .min(0, 'Premium cannot be negative')
    .max(50000000, 'Premium looks unrealistically high'),
  actual_annual_premium: z.preprocess(
    (value) => (value === '' || value === undefined ? undefined : value),
    z.coerce
      .number({ invalid_type_error: 'Enter a valid actual premium amount' })
      .min(0, 'Actual premium cannot be negative')
      .max(50000000, 'Actual premium looks unrealistically high')
      .optional()
  ),
  agent_id: z.string().trim().min(1, 'Assign an agent'),
  stage: z.enum(LEAD_STAGES as [string, ...string[]]),
  next_follow_up_date: z.string().optional().or(z.literal('')),
  notes: z.string().trim().max(2000).optional().or(z.literal(''))
}).superRefine((values, context) => {
  if (values.stage === 'Policy Issued' && values.actual_annual_premium === undefined) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['actual_annual_premium'],
      message: 'Enter the actual annual premium when issuing a policy'
    });
  }
});

export const visitSchema = z.object({
  visit_date: z.string().min(1, 'Visit date & time is required'),
  visit_notes: z.string().trim().min(3, 'Enter brief visit notes').max(2000),
  outcome: z.string().trim().min(2, 'Select or enter visit outcome').max(120),
  next_follow_up_date: z.string().optional().or(z.literal(''))
});

export const noteSchema = z.object({
  content: z.string().trim().min(2, 'Note cannot be empty').max(1500)
});

export const targetSchema = z.object({
  agent_id: z.string().min(1, 'Select an agent'),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2020).max(2100),
  target_policies: z.coerce
    .number({ invalid_type_error: 'Enter a valid number' })
    .int('Policies must be a whole number')
    .min(0, 'Target cannot be negative')
    .max(500, 'Target seems too high'),
  target_premium: z.coerce
    .number({ invalid_type_error: 'Enter a valid amount' })
    .min(0, 'Target premium cannot be negative'),
  notes: z.string().trim().max(500).optional().or(z.literal(''))
});

export const meetingRequestSchema = z.object({
  agent_id: z.string().optional().or(z.literal('')),
  lead_id: z.string().optional().or(z.literal('')),
  purpose: z.string().trim().min(4, 'Describe the meeting purpose (min 4 chars)').max(300),
  preferred_at: z.string().min(1, 'Select a preferred date and time')
});

export const meetingResponseSchema = z.object({
  status: z.enum(['Pending', 'Accepted', 'Rejected', 'Rescheduled', 'Completed']),
  rescheduled_at: z.string().optional().or(z.literal('')),
  do_response_notes: z.string().trim().max(500).optional().or(z.literal('')),
  outcome: z.string().trim().max(1000).optional().or(z.literal(''))
});

export const doSchema = z.object({
  do_code: z.string().trim().min(2, 'DO code is required').max(20),
  full_name: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z.string().trim().regex(mobileRegex, 'Enter a valid 10-digit mobile number'),
  branch: z.string().trim().min(2, 'Branch is required').max(100),
  region: z.string().trim().min(2, 'Region is required').max(100),
  is_active: z.boolean().default(true)
});

export const agentSchema = z.object({
  agent_code: z.string().trim().min(2, 'Agent code is required').max(20),
  do_id: z.string().min(1, 'Select a Development Officer'),
  full_name: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z.string().trim().regex(mobileRegex, 'Enter a valid 10-digit mobile number'),
  city: z.string().trim().min(2, 'City is required').max(100),
  is_active: z.boolean().default(true)
});

export const masterItemSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(80),
  category: z.string().trim().max(60).optional().or(z.literal('')),
  description: z.string().trim().max(300).optional().or(z.literal('')),
  color: z.string().trim().max(20).optional().or(z.literal('')),
  is_active: z.boolean().default(true)
});

export const settingsSchema = z.object({
  organization_name: z.string().trim().min(2, 'Organization name is required').max(120),
  stale_threshold_days: z.coerce.number().int().min(1).max(365),
  currency_symbol: z.string().trim().min(1).max(5),
  fiscal_year_start_month: z.coerce.number().int().min(1).max(12)
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type LeadFormValues = z.infer<typeof leadSchema>;
export type VisitFormValues = z.infer<typeof visitSchema>;
export type NoteFormValues = z.infer<typeof noteSchema>;
export type TargetFormValues = z.infer<typeof targetSchema>;
export type MeetingRequestFormValues = z.infer<typeof meetingRequestSchema>;
export type MeetingResponseFormValues = z.infer<typeof meetingResponseSchema>;
export type DOFormValues = z.infer<typeof doSchema>;
export type AgentFormValues = z.infer<typeof agentSchema>;
export type MasterItemFormValues = z.infer<typeof masterItemSchema>;
export type SettingsFormValues = z.infer<typeof settingsSchema>;
