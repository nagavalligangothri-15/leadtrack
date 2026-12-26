import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Plus, MoveRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { LEAD_STAGES, STAGE_COLORS } from '@/lib/constants';
import { changeLeadStage, createLead } from '@/services/dataService';
import { daysSinceActivity, formatCurrency, isLeadStale } from '@/utils/calculations';
import { Modal } from '@/components/ui/Modal';
import { LeadFormModal } from '@/components/leads/LeadFormModal';
import { ErrorState, LoadingSkeleton } from '@/components/ui/Feedback';
import type { Lead, LeadStageName } from '@/types';
import type { LeadFormValues } from '@/utils/validation';

export function PipelinePage() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useData();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [transition, setTransition] = useState<{ lead: Lead; targetStage: LeadStageName } | null>(null);
  const [stageNote, setStageNote] = useState('');
  const [actualPremiumInput, setActualPremiumInput] = useState('');
  const [savingStage, setSavingStage] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const staleThreshold = data?.settings.stale_threshold_days ?? 14;
  const currency = data?.settings.currency_symbol ?? '₹';
  const agentMap = useMemo(() => new Map((data?.agents ?? []).map((a) => [a.id, a.full_name])), [data]);
  const stageColorMap = useMemo(
    () => new Map((data?.leadStages ?? []).map((s) => [s.name, s.color])),
    [data]
  );

  const activeLeads = useMemo(() => (data?.leads ?? []).filter((l) => !l.is_archived), [data]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data || !user) return null;

  const openTransition = (lead: Lead, targetStage: LeadStageName) => {
    if (lead.stage === targetStage) return;
    setStageNote('');
    setActualPremiumInput('');
    setTransition({ lead, targetStage });
  };

  const confirmStageChange = async () => {
    if (!transition) return;
    if (transition.targetStage === 'Policy Issued') {
      const actualPremium = Number(actualPremiumInput);
      if (actualPremiumInput.trim() === '' || !Number.isFinite(actualPremium) || actualPremium < 0) {
        showToast('Enter a valid actual annual premium before issuing the policy', 'error');
        return;
      }
    }
    setSavingStage(true);
    try {
      await changeLeadStage(
        user,
        transition.lead.id,
        transition.targetStage,
        stageNote,
        transition.targetStage === 'Policy Issued' ? Number(actualPremiumInput) : undefined
      );
      setTransition(null);
      await refresh();
      showToast('Stage updated & logged in history', 'success', `${transition.lead.customer_name} → ${transition.targetStage}`);
    } catch (err) {
      showToast('Failed to update stage', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingStage(false);
    }
  };

  const handleCreateLead = async (values: LeadFormValues) => {
    await createLead(user, { ...values, stage: values.stage as LeadStageName });
    await refresh();
    showToast('Lead added to pipeline', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Lead Journey Pipeline</h2>
          <p className="text-sm text-slate-500">
            Drag cards across columns or use the stage selector. Every transition is recorded in <code>stage_history</code>.
          </p>
        </div>
        <button type="button" onClick={() => setAddOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Lead
        </button>
      </div>

      {/* Horizontal Kanban Board */}
      <div className="thin-scroll flex gap-4 overflow-x-auto pb-4">
        {LEAD_STAGES.map((stage) => {
          const columnLeads = activeLeads.filter((l) => l.stage === stage);
          const colTotal = columnLeads.reduce((sum, l) => sum + (Number(l.expected_annual_premium) || 0), 0);
          const style = STAGE_COLORS[stage];

          return (
            <div
              key={stage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!draggedLeadId) return;
                const lead = activeLeads.find((l) => l.id === draggedLeadId);
                setDraggedLeadId(null);
                if (lead) openTransition(lead, stage);
              }}
              className="flex w-72 shrink-0 flex-col rounded-xl border border-slate-200 border-t-4 bg-slate-50/80"
              style={{ borderTopColor: stageColorMap.get(stage) ?? style.hex }}
            >
              <div className="flex items-center justify-between border-b border-slate-200/70 bg-white px-3.5 py-3 rounded-t-lg">
                <div>
                  <h3 className="text-sm font-semibold text-navy">{stage}</h3>
                  <p className="text-[11px] text-slate-500">{formatCurrency(colTotal, currency)}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                  {columnLeads.length}
                </span>
              </div>

              <div className="flex-1 space-y-2.5 p-2.5 min-h-[260px]">
                {columnLeads.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                    Drop lead here
                  </p>
                ) : (
                  columnLeads.map((lead) => {
                    const stale = isLeadStale(lead, staleThreshold);
                    return (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={() => setDraggedLeadId(lead.id)}
                        className="cursor-grab rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/leads/${lead.id}`)}
                            className="text-left text-sm font-semibold text-navy hover:text-primary-800 hover:underline"
                          >
                            {lead.customer_name}
                          </button>
                          {stale && (
                            <span
                              title={`Inactive for ${daysSinceActivity(lead.last_activity_at)} days`}
                              className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800"
                            >
                              <AlertTriangle className="h-3 w-3" />
                              {daysSinceActivity(lead.last_activity_at)}d
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{lead.product_interest}</p>
                        <div className="mt-2.5 flex items-center justify-between text-xs">
                          <span className="font-semibold text-primary-800">
                            {formatCurrency(lead.expected_annual_premium, currency)}
                          </span>
                          <span className="truncate text-slate-500">{agentMap.get(lead.agent_id) ?? ''}</span>
                        </div>
                        <div className="mt-2.5 border-t border-slate-100 pt-2">
                          <select
                            aria-label={`Move ${lead.customer_name} to stage`}
                            value={lead.stage}
                            onChange={(e) => openTransition(lead, e.target.value as LeadStageName)}
                            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:border-primary-600 focus:outline-none"
                          >
                            {LEAD_STAGES.map((st) => (
                              <option key={st} value={st}>Move to: {st}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Stage Change Audit Modal */}
      <Modal
        open={Boolean(transition)}
        onClose={() => setTransition(null)}
        title="Confirm Stage Transition"
        description="This change will be permanently logged in stage_history."
        size="sm"
      >
        {transition && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-sm">
              <span className="font-medium text-slate-600">{transition.lead.stage}</span>
              <MoveRight className="h-4 w-4 text-primary-700" />
              <span className="font-semibold text-primary-800">{transition.targetStage}</span>
            </div>
            <div>
              <label className="label-text">Optional Transition Notes</label>
              <textarea
                rows={3}
                value={stageNote}
                onChange={(e) => setStageNote(e.target.value)}
                placeholder="Reason for stage change, next step, or customer feedback…"
                className="input-field"
              />
            </div>
            {transition.targetStage === 'Policy Issued' && (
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
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTransition(null)} className="btn-secondary">Cancel</button>
              <button type="button" onClick={confirmStageChange} disabled={savingStage} className="btn-primary">
                {savingStage ? 'Updating…' : 'Confirm Stage Change'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <LeadFormModal open={addOpen} onClose={() => setAddOpen(false)} onSubmitValues={handleCreateLead} />
    </div>
  );
}
