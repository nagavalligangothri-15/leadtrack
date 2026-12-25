import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { LEAD_STAGES } from '@/lib/constants';
import { leadSchema, type LeadFormValues } from '@/utils/validation';
import type { Lead } from '@/types';

interface LeadFormModalProps {
  open: boolean;
  onClose: () => void;
  lead?: Lead | null;
  onSubmitValues: (values: LeadFormValues) => Promise<void>;
}

export function LeadFormModal({ open, onClose, lead, onSubmitValues }: LeadFormModalProps) {
  const { user } = useAuth();
  const { data } = useData();

  const agents = (data?.agents ?? []).filter((a) => a.is_active || a.id === lead?.agent_id);
  const products = (data?.products ?? []).filter((p) => p.is_active || p.name === lead?.product_interest);
  const sources = (data?.leadSources ?? []).filter((s) => s.is_active || s.name === lead?.lead_source);

  const defaultAgentId =
    lead?.agent_id ?? (user?.role === 'agent' ? user.agent_id ?? '' : agents[0]?.id ?? '');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<LeadFormValues>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      customer_name: '',
      mobile_number: '',
      email: '',
      address: '',
      city_area: '',
      occupation: '',
      product_interest: products[0]?.name ?? '',
      lead_source: sources[0]?.name ?? '',
      expected_annual_premium: 0,
      actual_annual_premium: undefined,
      agent_id: defaultAgentId,
      stage: 'New',
      next_follow_up_date: '',
      notes: ''
    }
  });

  useEffect(() => {
    if (!open) return;
    if (lead) {
      reset({
        customer_name: lead.customer_name,
        mobile_number: lead.mobile_number,
        email: lead.email ?? '',
        address: lead.address ?? '',
        city_area: lead.city_area,
        occupation: lead.occupation ?? '',
        product_interest: lead.product_interest,
        lead_source: lead.lead_source,
        expected_annual_premium: lead.expected_annual_premium,
        actual_annual_premium: lead.actual_annual_premium ?? undefined,
        agent_id: lead.agent_id,
        stage: lead.stage,
        next_follow_up_date: lead.next_follow_up_date ?? '',
        notes: lead.notes ?? ''
      });
    } else {
      reset({
        customer_name: '',
        mobile_number: '',
        email: '',
        address: '',
        city_area: '',
        occupation: '',
        product_interest: products[0]?.name ?? '',
        lead_source: sources[0]?.name ?? '',
        expected_annual_premium: 0,
        actual_annual_premium: undefined,
        agent_id: defaultAgentId,
        stage: 'New',
        next_follow_up_date: '',
        notes: ''
      });
    }
  }, [open, lead, reset, defaultAgentId]);

  const currentStage = watch('stage');

  const submitHandler = async (values: LeadFormValues) => {
    await onSubmitValues(values);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={lead ? `Edit Lead (${lead.lead_code})` : 'Add New Lead'}
      description={lead ? 'Update customer details, stage, or follow-up date.' : 'Capture a qualified customer prospect.'}
      size="lg"
    >
      <form onSubmit={handleSubmit(submitHandler)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text">Customer Name *</label>
            <input type="text" className="input-field" placeholder="e.g. Ananya Sharma" {...register('customer_name')} />
            {errors.customer_name && <p className="mt-1 text-xs text-red-600">{errors.customer_name.message}</p>}
          </div>

          <div>
            <label className="label-text">Mobile Number *</label>
            <input type="tel" className="input-field" placeholder="10-digit mobile (6–9...)" {...register('mobile_number')} />
            {errors.mobile_number && <p className="mt-1 text-xs text-red-600">{errors.mobile_number.message}</p>}
          </div>

          <div>
            <label className="label-text">Email</label>
            <input type="email" className="input-field" placeholder="customer@example.test" {...register('email')} />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div>
            <label className="label-text">City / Area *</label>
            <input type="text" className="input-field" placeholder="e.g. Indiranagar, Bengaluru" {...register('city_area')} />
            {errors.city_area && <p className="mt-1 text-xs text-red-600">{errors.city_area.message}</p>}
          </div>

          <div>
            <label className="label-text">Occupation</label>
            <input type="text" className="input-field" placeholder="e.g. Software Engineer" {...register('occupation')} />
          </div>

          <div>
            <label className="label-text">Expected Annual Premium ({data?.settings.currency_symbol ?? '₹'}) *</label>
            <input type="number" min="0" step="500" className="input-field" {...register('expected_annual_premium')} />
            {errors.expected_annual_premium && <p className="mt-1 text-xs text-red-600">{errors.expected_annual_premium.message}</p>}
          </div>

          {currentStage === 'Policy Issued' && (
            <div>
              <label className="label-text">Actual Annual Premium ({data?.settings.currency_symbol ?? '₹'}) *</label>
              <input type="number" min="0" step="500" className="input-field" {...register('actual_annual_premium')} />
              {errors.actual_annual_premium && <p className="mt-1 text-xs text-red-600">{errors.actual_annual_premium.message}</p>}
            </div>
          )}

          <div>
            <label className="label-text">Product Interest *</label>
            <select className="input-field" {...register('product_interest')}>
              <option value="">Select product</option>
              {products.map((p) => (
                <option key={p.id} value={p.name}>{p.name}</option>
              ))}
            </select>
            {errors.product_interest && <p className="mt-1 text-xs text-red-600">{errors.product_interest.message}</p>}
          </div>

          <div>
            <label className="label-text">Lead Source *</label>
            <select className="input-field" {...register('lead_source')}>
              <option value="">Select source</option>
              {sources.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
            {errors.lead_source && <p className="mt-1 text-xs text-red-600">{errors.lead_source.message}</p>}
          </div>

          <div>
            <label className="label-text">Assigned Agent *</label>
            <select className="input-field" disabled={user?.role === 'agent'} {...register('agent_id')}>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>{a.full_name} ({a.agent_code})</option>
              ))}
            </select>
            {errors.agent_id && <p className="mt-1 text-xs text-red-600">{errors.agent_id.message}</p>}
          </div>

          <div>
            <label className="label-text">Current Stage *</label>
            <select className="input-field" {...register('stage')}>
              {LEAD_STAGES.map((stage) => (
                <option key={stage} value={stage}>{stage}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-text">Next Follow-up Date</label>
            <input type="date" className="input-field" {...register('next_follow_up_date')} />
          </div>

          <div>
            <label className="label-text">Address</label>
            <input type="text" className="input-field" placeholder="Street / Door No." {...register('address')} />
          </div>
        </div>

        <div>
          <label className="label-text">Notes</label>
          <textarea rows={3} className="input-field" placeholder="Key customer requirements or context…" {...register('notes')} />
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? 'Saving…' : lead ? 'Save Changes' : 'Create Lead'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
