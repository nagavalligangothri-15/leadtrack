import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock, Plus, CheckCircle2, XCircle, Clock, Pencil, Trash2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { createMeetingRequest, deleteMeeting, updateMeetingStatus, updatePendingMeeting } from '@/services/dataService';
import { canUserManageTeam } from '@/utils/calculations';
import {
  meetingRequestSchema,
  meetingResponseSchema,
  type MeetingRequestFormValues,
  type MeetingResponseFormValues
} from '@/utils/validation';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingSkeleton, MeetingStatusBadge } from '@/components/ui/Feedback';
import type { Meeting, MeetingStatus } from '@/types';

export function MeetingsPage() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useData();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('');
  const [reqOpen, setReqOpen] = useState(false);
  const [editingPending, setEditingPending] = useState<Meeting | null>(null);
  const [withdrawing, setWithdrawing] = useState<Meeting | null>(null);
  const [responding, setResponding] = useState<Meeting | null>(null);

  const reqForm = useForm<MeetingRequestFormValues>({
    resolver: zodResolver(meetingRequestSchema),
    defaultValues: {
      lead_id: '',
      purpose: '',
      preferred_at: format(new Date(Date.now() + 86400000), "yyyy-MM-dd'T'10:00")
    }
  });

  const respForm = useForm<MeetingResponseFormValues>({
    resolver: zodResolver(meetingResponseSchema)
  });

  const filteredMeetings = useMemo(() => {
    if (!data) return [];
    return data.meetings
      .filter((m) => !statusFilter || m.status === statusFilter)
      .sort((a, b) => b.preferred_at.localeCompare(a.preferred_at));
  }, [data, statusFilter]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data || !user) return null;

  const canManage = canUserManageTeam(user);
  const agentMap = new Map(data.agents.map((a) => [a.id, a.full_name]));
  const doMap = new Map(data.dos.map((d) => [d.id, d.full_name]));
  const leadMap = new Map(data.leads.map((l) => [l.id, `${l.customer_name} (${l.lead_code})`]));

  const openNewRequest = () => {
    setEditingPending(null);
    reqForm.reset({
      agent_id: user.role === 'agent' ? user.agent_id ?? '' : data.agents[0]?.id ?? '',
      lead_id: '',
      purpose: '',
      preferred_at: format(new Date(Date.now() + 86400000), "yyyy-MM-dd'T'10:00")
    });
    setReqOpen(true);
  };

  const openEditPending = (meeting: Meeting) => {
    setEditingPending(meeting);
    reqForm.reset({
      agent_id: meeting.agent_id,
      lead_id: meeting.lead_id ?? '',
      purpose: meeting.purpose,
      preferred_at: format(parseISO(meeting.preferred_at), "yyyy-MM-dd'T'HH:mm")
    });
    setReqOpen(true);
  };

  const onCreateRequest = async (values: MeetingRequestFormValues) => {
    try {
      if (editingPending) {
        await updatePendingMeeting(user, editingPending.id, {
          lead_id: values.lead_id,
          purpose: values.purpose,
          preferred_at: values.preferred_at
        });
        showToast('Pending meeting updated', 'success');
      } else {
        await createMeetingRequest(user, {
          ...values,
          agent_id: user.role === 'agent' ? user.agent_id ?? undefined : (values.agent_id || data.agents[0]?.id)
        });
        showToast('Meeting request submitted', 'success');
      }
      setReqOpen(false);
      setEditingPending(null);
      reqForm.reset({
        agent_id: user.role === 'agent' ? user.agent_id ?? '' : data.agents[0]?.id ?? '',
        lead_id: '',
        purpose: '',
        preferred_at: format(new Date(Date.now() + 86400000), "yyyy-MM-dd'T'10:00")
      });
      await refresh();
    } catch (err) {
      showToast('Failed to save meeting', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleWithdraw = async () => {
    if (!withdrawing) return;
    try {
      await deleteMeeting(user, withdrawing.id);
      setWithdrawing(null);
      await refresh();
      showToast('Meeting request withdrawn', 'info');
    } catch (err) {
      showToast('Failed to withdraw request', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const openRespond = (meeting: Meeting, defaultStatus?: MeetingStatus) => {
    setResponding(meeting);
    respForm.reset({
      status: defaultStatus ?? meeting.status,
      rescheduled_at: meeting.rescheduled_at
        ? format(parseISO(meeting.rescheduled_at), "yyyy-MM-dd'T'HH:mm")
        : format(parseISO(meeting.preferred_at), "yyyy-MM-dd'T'HH:mm"),
      do_response_notes: meeting.do_response_notes ?? '',
      outcome: meeting.outcome ?? ''
    });
  };

  const onRespond = async (values: MeetingResponseFormValues) => {
    if (!responding) return;
    try {
      await updateMeetingStatus(user, responding.id, {
        status: values.status,
        rescheduled_at: values.status === 'Rescheduled' ? values.rescheduled_at : undefined,
        do_response_notes: values.do_response_notes,
        outcome: values.outcome
      });
      setResponding(null);
      await refresh();
      showToast(`Meeting marked as ${values.status}`, 'success');
    } catch (err) {
      showToast('Failed to update meeting', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const quickStatus = async (meeting: Meeting, status: MeetingStatus) => {
    try {
      await updateMeetingStatus(user, meeting.id, { status });
      await refresh();
      showToast(`Meeting ${status.toLowerCase()}`, 'success');
    } catch (err) {
      showToast('Action failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Meeting Management</h2>
          <p className="text-sm text-slate-500">
            Schedule joint DO calls, approve or reschedule requests, and record outcomes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-40">
            <option value="">All Statuses</option>
            {(['Pending', 'Accepted', 'Rescheduled', 'Completed', 'Rejected'] as MeetingStatus[]).map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
          <button type="button" onClick={openNewRequest} disabled={data.agents.length === 0} className="btn-primary">
            <Plus className="h-4 w-4" />
            {user.role === 'agent' ? 'Request Meeting' : 'Schedule Meeting'}
          </button>
        </div>
      </div>

      {filteredMeetings.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-6 w-6" />}
          title="No meetings found"
          description="Request a meeting with your Development Officer to collaborate on high-value leads."
          action={
            <button type="button" onClick={openNewRequest} disabled={data.agents.length === 0} className="btn-primary">
              <Plus className="h-4 w-4" />
              {user.role === 'agent' ? 'Request Meeting' : 'Schedule Meeting'}
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredMeetings.map((m) => (
            <div key={m.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-navy">{m.purpose}</h3>
                    <MeetingStatusBadge status={m.status} />
                  </div>
                  <p className="text-xs text-slate-500">
                    Agent: <strong className="text-slate-700">{agentMap.get(m.agent_id) ?? '—'}</strong> · DO:{' '}
                    <strong className="text-slate-700">{doMap.get(m.do_id) ?? '—'}</strong>
                    {m.lead_id && leadMap.get(m.lead_id) && ` · Lead: ${leadMap.get(m.lead_id)}`}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      Preferred: {format(parseISO(m.preferred_at), 'dd MMM yyyy, h:mm a')}
                    </span>
                    {m.rescheduled_at && (
                      <span className="font-semibold text-sky-700">
                        Rescheduled: {format(parseISO(m.rescheduled_at), 'dd MMM yyyy, h:mm a')}
                      </span>
                    )}
                  </div>
                  {m.do_response_notes && (
                    <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      <strong>DO Notes:</strong> {m.do_response_notes}
                    </p>
                  )}
                  {m.outcome && (
                    <p className="mt-1 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                      <strong>Outcome:</strong> {m.outcome}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {user.role === 'agent' && m.status === 'Pending' && m.agent_id === user.agent_id && (
                    <>
                      <button type="button" onClick={() => openEditPending(m)} className="btn-secondary py-1.5 px-3 text-xs">
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button type="button" onClick={() => setWithdrawing(m)} className="btn-danger py-1.5 px-3 text-xs">
                        <Trash2 className="h-3.5 w-3.5" />
                        Withdraw
                      </button>
                    </>
                  )}
                  {canManage && m.status === 'Pending' && (
                    <>
                      <button type="button" onClick={() => quickStatus(m, 'Accepted')} className="btn-primary py-1.5 px-3 text-xs">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Accept
                      </button>
                      <button type="button" onClick={() => openRespond(m, 'Rescheduled')} className="btn-secondary py-1.5 px-3 text-xs">
                        Reschedule
                      </button>
                      <button type="button" onClick={() => openRespond(m, 'Rejected')} className="btn-danger py-1.5 px-3 text-xs">
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  )}
                  {canManage && m.status !== 'Pending' && (
                    <button type="button" onClick={() => openRespond(m)} className="btn-secondary py-1.5 px-3 text-xs">
                      Update / Record Outcome
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Request / Edit Pending Meeting Modal */}
      <Modal
        open={reqOpen}
        onClose={() => {
          setReqOpen(false);
          setEditingPending(null);
        }}
        title={editingPending ? 'Edit Pending Meeting Request' : user.role === 'agent' ? 'Request Meeting with DO' : 'Schedule Team Meeting'}
        size="md"
      >
        <form onSubmit={reqForm.handleSubmit(onCreateRequest)} className="space-y-4">
          {user.role !== 'agent' && !editingPending && (
            <div>
              <label className="label-text">Agent *</label>
              <select className="input-field" {...reqForm.register('agent_id')}>
                {data.agents.map((a) => (
                  <option key={a.id} value={a.id}>{a.full_name} ({a.agent_code})</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="label-text">Related Lead (Optional)</label>
            <select className="input-field" {...reqForm.register('lead_id')}>
              <option value="">None / General coaching</option>
              {data.leads
                .filter((l) => !l.is_archived)
                .map((l) => (
                  <option key={l.id} value={l.id}>{l.customer_name} ({l.lead_code})</option>
                ))}
            </select>
          </div>
          <div>
            <label className="label-text">Meeting Purpose *</label>
            <input type="text" className="input-field" placeholder="e.g. Joint call for retirement annuity illustration" {...reqForm.register('purpose')} />
            {reqForm.formState.errors.purpose && <p className="mt-1 text-xs text-red-600">{reqForm.formState.errors.purpose.message}</p>}
          </div>
          <div>
            <label className="label-text">Preferred Date & Time *</label>
            <input type="datetime-local" className="input-field" {...reqForm.register('preferred_at')} />
            {reqForm.formState.errors.preferred_at && <p className="mt-1 text-xs text-red-600">{reqForm.formState.errors.preferred_at.message}</p>}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setReqOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={reqForm.formState.isSubmitting} className="btn-primary">Submit Request</button>
          </div>
        </form>
      </Modal>

      {/* DO Response Modal */}
      <Modal open={Boolean(responding)} onClose={() => setResponding(null)} title="Respond to Meeting" size="md">
        <form onSubmit={respForm.handleSubmit(onRespond)} className="space-y-4">
          <div>
            <label className="label-text">Status *</label>
            <select className="input-field" {...respForm.register('status')}>
              <option value="Pending">Pending</option>
              <option value="Accepted">Accepted</option>
              <option value="Rescheduled">Rescheduled</option>
              <option value="Rejected">Rejected</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          {respForm.watch('status') === 'Rescheduled' && (
            <div>
              <label className="label-text">Suggested New Date & Time</label>
              <input type="datetime-local" className="input-field" {...respForm.register('rescheduled_at')} />
            </div>
          )}
          <div>
            <label className="label-text">DO Notes</label>
            <textarea rows={2} className="input-field" placeholder="Preparation notes or reason for reschedule/reject…" {...respForm.register('do_response_notes')} />
          </div>
          <div>
            <label className="label-text">Meeting Outcome</label>
            <textarea rows={2} className="input-field" placeholder="Record key outcome once meeting is completed…" {...respForm.register('outcome')} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setResponding(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={respForm.formState.isSubmitting} className="btn-primary">Save Update</button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(withdrawing)}
        title="Withdraw Meeting Request?"
        description={`Cancel the pending meeting "${withdrawing?.purpose}"?`}
        confirmLabel="Withdraw"
        onConfirm={handleWithdraw}
        onCancel={() => setWithdrawing(null)}
      />
    </div>
  );
}
