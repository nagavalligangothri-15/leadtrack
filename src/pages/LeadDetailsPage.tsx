import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Briefcase,
  Pencil,
  Archive,
  AlertTriangle,
  History,
  MessageSquarePlus,
  CalendarPlus,
  ShieldAlert
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { LEAD_STAGES } from '@/lib/constants';
import { addLeadNote, addVisit, changeLeadStage, updateLead } from '@/services/dataService';
import {
  canUserAccessLead,
  canUserArchiveLead,
  canUserManageTeam,
  daysSinceActivity,
  formatCurrency,
  isLeadStale
} from '@/utils/calculations';
import { noteSchema, visitSchema, type LeadFormValues, type NoteFormValues, type VisitFormValues } from '@/utils/validation';
import { LeadFormModal } from '@/components/leads/LeadFormModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorState, LoadingSkeleton, StageBadge } from '@/components/ui/Feedback';
import type { LeadStageName } from '@/types';

export function LeadDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, loading, error, refresh } = useData();
  const { showToast } = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [stageSelect, setStageSelect] = useState<string>('');
  const [stageNote, setStageNote] = useState('');
  const [actualPremiumInput, setActualPremiumInput] = useState('');
  const [updatingStage, setUpdatingStage] = useState(false);

  const noteForm = useForm<NoteFormValues>({ resolver: zodResolver(noteSchema) });

  useEffect(() => {
    setStageSelect('');
    setStageNote('');
    setActualPremiumInput('');
  }, [id]);
  const visitForm = useForm<VisitFormValues>({
    resolver: zodResolver(visitSchema),
    defaultValues: {
      visit_date: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
      visit_notes: '',
      outcome: 'Interested',
      next_follow_up_date: ''
    }
  });

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data || !user) return null;

  const lead = data.leads.find((l) => l.id === id);

  if (!lead || !canUserAccessLead(user, lead)) {
    return (
      <div className="card mx-auto max-w-md p-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-navy">Lead Not Found or Access Denied</h2>
        <p className="mt-1 text-sm text-slate-600">
          This lead either does not exist or belongs to another team/agent outside your authorized scope.
        </p>
        <button type="button" onClick={() => navigate('/leads')} className="btn-primary mt-5">
          <ArrowLeft className="h-4 w-4" />
          Back to Leads
        </button>
      </div>
    );
  }

  const currency = data.settings.currency_symbol;
  const staleThreshold = data.settings.stale_threshold_days;
  const stale = isLeadStale(lead, staleThreshold);
  const agent = data.agents.find((a) => a.id === lead.agent_id);
  const doOfficer = data.dos.find((d) => d.id === lead.do_id);
  const history = data.stageHistory.filter((h) => h.lead_id === lead.id);
  const visits = data.visits.filter((v) => v.lead_id === lead.id);
  const notes = data.leadNotes.filter((n) => n.lead_id === lead.id);

  const handleEditSubmit = async (values: LeadFormValues) => {
    await updateLead(user, lead.id, { ...values, stage: values.stage as LeadStageName });
    await refresh();
    showToast('Lead updated', 'success');
  };

  const handleStageUpdate = async () => {
    const target = (stageSelect || lead.stage) as LeadStageName;
    if (target === lead.stage) {
      showToast('Select a different stage to update', 'info');
      return;
    }
    if (target === 'Policy Issued') {
      const actualPremium = Number(actualPremiumInput);
      if (actualPremiumInput.trim() === '' || !Number.isFinite(actualPremium) || actualPremium < 0) {
        showToast('Enter a valid actual annual premium before issuing the policy', 'error');
        return;
      }
    }
    setUpdatingStage(true);
    try {
      await changeLeadStage(
        user,
        lead.id,
        target,
        stageNote,
        target === 'Policy Issued' ? Number(actualPremiumInput) : undefined
      );
      setStageNote('');
      setActualPremiumInput('');
      setStageSelect('');
      await refresh();
      showToast('Stage changed & recorded in history', 'success');
    } catch (err) {
      showToast('Failed to update stage', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setUpdatingStage(false);
    }
  };

  const handleReassign = async (newAgentId: string) => {
    if (newAgentId === lead.agent_id) return;
    try {
      await updateLead(user, lead.id, { agent_id: newAgentId });
      await refresh();
      showToast('Lead reassigned successfully', 'success');
    } catch (err) {
      showToast('Reassignment failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleAddNote = async (values: NoteFormValues) => {
    try {
      await addLeadNote(user, lead.id, values.content);
      noteForm.reset();
      await refresh();
      showToast('Note added & activity refreshed', 'success');
    } catch (err) {
      showToast('Failed to add note', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleAddVisit = async (values: VisitFormValues) => {
    try {
      await addVisit(user, lead.id, values);
      visitForm.reset({
        visit_date: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
        visit_notes: '',
        outcome: 'Interested',
        next_follow_up_date: ''
      });
      await refresh();
      showToast('Customer visit logged', 'success');
    } catch (err) {
      showToast('Failed to log visit', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleArchiveToggle = async () => {
    try {
      await updateLead(user, lead.id, { is_archived: !lead.is_archived });
      await refresh();
      showToast(lead.is_archived ? 'Lead restored' : 'Lead archived', 'info');
      setArchiveOpen(false);
      if (!lead.is_archived) navigate('/leads');
    } catch (err) {
      showToast('Archive action failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary px-3">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-navy">{lead.customer_name}</h2>
              <StageBadge stage={lead.stage} />
              {stale && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Stale ({daysSinceActivity(lead.last_activity_at)}d)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {lead.lead_code} · Created {format(parseISO(lead.created_at), 'dd MMM yyyy')} · Last Activity{' '}
              {format(parseISO(lead.last_activity_at), 'dd MMM yyyy, h:mm a')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setEditOpen(true)} className="btn-secondary">
            <Pencil className="h-4 w-4" />
            Edit
          </button>
          {canUserArchiveLead(user, lead) && (
            <button type="button" onClick={() => setArchiveOpen(true)} className="btn-secondary">
              <Archive className="h-4 w-4" />
              {lead.is_archived ? 'Restore' : 'Archive'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left Info Column */}
        <div className="space-y-5">
          <div className="card space-y-4 p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Customer Details</h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2.5 text-slate-700">
                <Phone className="h-4 w-4 text-slate-400" />
                <span>{lead.mobile_number}</span>
              </div>
              {lead.email && (
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Mail className="h-4 w-4 text-slate-400" />
                  <span>{lead.email}</span>
                </div>
              )}
              <div className="flex items-start gap-2.5 text-slate-700">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>{[lead.address, lead.city_area].filter(Boolean).join(', ')}</span>
              </div>
              {lead.occupation && (
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Briefcase className="h-4 w-4 text-slate-400" />
                  <span>{lead.occupation}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs">
              <div>
                <p className="text-slate-500">Product Interest</p>
                <p className="mt-0.5 font-semibold text-navy">{lead.product_interest}</p>
              </div>
              <div>
                <p className="text-slate-500">Lead Source</p>
                <p className="mt-0.5 font-semibold text-navy">{lead.lead_source}</p>
              </div>
              <div>
                <p className="text-slate-500">Expected Premium</p>
                <p className="mt-0.5 font-semibold text-primary-800">{formatCurrency(lead.expected_annual_premium, currency)}</p>
              </div>
              {lead.actual_annual_premium !== null && lead.actual_annual_premium !== undefined && (
                <div>
                  <p className="text-slate-500">Actual Annual Premium</p>
                  <p className="mt-0.5 font-semibold text-emerald-700">{formatCurrency(lead.actual_annual_premium, currency)}</p>
                </div>
              )}
              <div>
                <p className="text-slate-500">Next Follow-up</p>
                <p className="mt-0.5 font-semibold text-navy">{lead.next_follow_up_date ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-slate-500">Assigned Agent</p>
                <p className="mt-0.5 font-semibold text-navy">{agent?.full_name ?? '—'}</p>
              </div>
              <div>
                <p className="text-slate-500">Development Officer</p>
                <p className="mt-0.5 font-semibold text-navy">{doOfficer?.full_name ?? '—'}</p>
              </div>
            </div>

            {lead.notes && (
              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Summary Notes</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{lead.notes}</p>
              </div>
            )}

            {canUserManageTeam(user) && (
              <div className="border-t border-slate-100 pt-4">
                <label className="label-text">Reassign Agent</label>
                <select
                  value={lead.agent_id}
                  onChange={(e) => handleReassign(e.target.value)}
                  className="input-field"
                >
                  {data.agents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.full_name} ({ag.agent_code})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Quick Stage Change */}
          <div className="card space-y-3 p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Update Stage</h3>
            <select
              value={stageSelect || lead.stage}
              onChange={(e) => setStageSelect(e.target.value)}
              className="input-field"
            >
              {LEAD_STAGES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <textarea
              rows={2}
              value={stageNote}
              onChange={(e) => setStageNote(e.target.value)}
              placeholder="Optional note for stage_history…"
              className="input-field"
            />
            {(stageSelect || lead.stage) === 'Policy Issued' && lead.stage !== 'Policy Issued' && (
              <div>
                <label className="label-text">Actual Annual Premium *</label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={actualPremiumInput}
                  onChange={(e) => setActualPremiumInput(e.target.value)}
                  className="input-field"
                />
              </div>
            )}
            <button type="button" onClick={handleStageUpdate} disabled={updatingStage} className="btn-primary w-full">
              {updatingStage ? 'Updating…' : 'Save Stage Change'}
            </button>
          </div>
        </div>

        {/* Right Activity Column */}
        <div className="space-y-5 lg:col-span-2">
          {/* Log Visit */}
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <CalendarPlus className="h-[18px] w-[18px] text-primary-700" />
              <h3 className="text-base font-semibold text-navy">Record Customer Visit</h3>
            </div>
            <form onSubmit={visitForm.handleSubmit(handleAddVisit)} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label-text">Visit Date & Time *</label>
                <input type="datetime-local" className="input-field" {...visitForm.register('visit_date')} />
                {visitForm.formState.errors.visit_date && (
                  <p className="mt-1 text-xs text-red-600">{visitForm.formState.errors.visit_date.message}</p>
                )}
              </div>
              <div>
                <label className="label-text">Outcome *</label>
                <select className="input-field" {...visitForm.register('outcome')}>
                  <option value="Interested">Interested</option>
                  <option value="Very Interested">Very Interested</option>
                  <option value="Documents Collected">Documents Collected</option>
                  <option value="Follow-up Requested">Follow-up Requested</option>
                  <option value="Not Available">Not Available</option>
                  <option value="Not Interested">Not Interested</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="label-text">Visit Notes *</label>
                <textarea rows={2} placeholder="Summarize discussion points…" className="input-field" {...visitForm.register('visit_notes')} />
                {visitForm.formState.errors.visit_notes && (
                  <p className="mt-1 text-xs text-red-600">{visitForm.formState.errors.visit_notes.message}</p>
                )}
              </div>
              <div>
                <label className="label-text">Next Follow-up Date</label>
                <input type="date" className="input-field" {...visitForm.register('next_follow_up_date')} />
              </div>
              <div className="flex items-end justify-end">
                <button type="submit" disabled={visitForm.formState.isSubmitting} className="btn-primary w-full sm:w-auto">
                  Log Visit
                </button>
              </div>
            </form>
          </div>

          {/* Add Note */}
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <MessageSquarePlus className="h-[18px] w-[18px] text-primary-700" />
              <h3 className="text-base font-semibold text-navy">Add Activity Note</h3>
            </div>
            <form onSubmit={noteForm.handleSubmit(handleAddNote)} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                placeholder="Write a quick call summary or reminder…"
                className="input-field flex-1"
                {...noteForm.register('content')}
              />
              <button type="submit" disabled={noteForm.formState.isSubmitting} className="btn-primary shrink-0">
                Add Note
              </button>
            </form>
            {noteForm.formState.errors.content && (
              <p className="mt-1 text-xs text-red-600">{noteForm.formState.errors.content.message}</p>
            )}
          </div>

          {/* Stage History */}
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-[18px] w-[18px] text-primary-700" />
              <h3 className="text-base font-semibold text-navy">Stage History ({history.length})</h3>
            </div>
            {history.length === 0 ? (
              <p className="text-sm text-slate-500">No stage transitions logged yet.</p>
            ) : (
              <ol className="relative space-y-4 border-l border-slate-200 pl-5">
                {history.map((entry) => (
                  <li key={entry.id} className="relative">
                    <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary-700 ring-4 ring-white" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-navy">
                        {entry.previous_stage ? `${entry.previous_stage} → ` : 'Created as '}
                        {entry.new_stage}
                      </p>
                      <span className="text-xs text-slate-400">
                        {format(parseISO(entry.changed_at), 'dd MMM yyyy, h:mm a')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">By {entry.changed_by_name ?? 'System'}</p>
                    {entry.notes && <p className="mt-1 rounded bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">{entry.notes}</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Visits & Notes Feed */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="card p-5">
              <h3 className="mb-3 text-base font-semibold text-navy">Customer Visits ({visits.length})</h3>
              {visits.length === 0 ? (
                <p className="text-sm text-slate-500">No customer visits logged yet.</p>
              ) : (
                <div className="space-y-3">
                  {visits.map((v) => (
                    <div key={v.id} className="rounded-lg border border-slate-100 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">{v.outcome}</span>
                        <span className="text-[11px] text-slate-400">{format(parseISO(v.visit_date), 'dd MMM yyyy')}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-700">{v.visit_notes}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        By {v.created_by_name ?? 'Agent'}
                        {v.next_follow_up_date ? ` · Next follow-up: ${v.next_follow_up_date}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-5">
              <h3 className="mb-3 text-base font-semibold text-navy">Notes ({notes.length})</h3>
              {notes.length === 0 ? (
                <p className="text-sm text-slate-500">No activity notes yet.</p>
              ) : (
                <div className="space-y-3">
                  {notes.map((n) => (
                    <div key={n.id} className="rounded-lg border border-slate-100 p-3">
                      <p className="text-xs text-slate-700">{n.content}</p>
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        {n.created_by_name ?? 'User'} · {format(parseISO(n.created_at), 'dd MMM yyyy, h:mm a')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <LeadFormModal open={editOpen} onClose={() => setEditOpen(false)} lead={lead} onSubmitValues={handleEditSubmit} />
      <ConfirmDialog
        open={archiveOpen}
        title={lead.is_archived ? 'Restore Lead?' : 'Archive Lead?'}
        description={
          lead.is_archived
            ? `Restore "${lead.customer_name}" to the active leads list. Its activity history remains intact.`
            : `Archive "${lead.customer_name}". Its stage history, visits, and notes will remain available to authorized users.`
        }
        confirmLabel={lead.is_archived ? 'Restore Lead' : 'Archive Lead'}
        onConfirm={handleArchiveToggle}
        onCancel={() => setArchiveOpen(false)}
      />
    </div>
  );
}
