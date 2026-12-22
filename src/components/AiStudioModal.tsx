import { useState } from 'react';
import {
  ArrowDown,
  BrainCircuit,
  Check,
  GitBranch,
  HelpCircle,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AiDecision,
  AiSkill,
  PlaybookFlowchart,
  Report,
  Review,
  Store,
} from '../types';
import { STORE_CATEGORIES } from '../types';
import type { Translations } from '../lib/i18n';

interface AiStudioModalProps {
  open: boolean;
  isAdmin: boolean;
  t: Translations;
  heldStores: Store[];
  heldReviews: Review[];
  reports: Report[];
  skills: AiSkill[];
  decisions: AiDecision[];
  playbook: PlaybookFlowchart | null;
  onClose: () => void;
  onModerateStore: (store: Store, action: 'approve' | 'hold' | 'remove' | 'ban', note: string) => Promise<void>;
  onModerateReview: (review: Review, action: 'approve' | 'hold' | 'remove', note: string) => Promise<void>;
  onAnswerQuestion: (decision: AiDecision, answer: 'approve' | 'hold' | 'remove' | 'ban', note: string) => Promise<void>;
  onResolveReport: (reportId: string, status: 'resolved' | 'dismissed') => Promise<void>;
  onBuildPlaybook: () => Promise<void>;
}

export function AiStudioModal({
  open,
  isAdmin,
  t,
  heldStores,
  heldReviews,
  reports,
  skills,
  decisions,
  playbook,
  onClose,
  onModerateStore,
  onModerateReview,
  onAnswerQuestion,
  onResolveReport,
  onBuildPlaybook,
}: AiStudioModalProps) {
  const [tab, setTab] = useState<'queue' | 'questions' | 'skills' | 'reports'>(
    isAdmin ? 'queue' : 'skills'
  );
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [playbookBusy, setPlaybookBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  if (!open) return null;

  const pendingQuestions = decisions.filter((d) => d.adminDecision === 'pending');
  const heroSkill = skills.find((s) => s.isHero) || skills[0];
  const childSkills = skills.filter((s) => !s.isHero);

  const handleBuildPlaybook = async () => {
    setPlaybookBusy(true);
    setStatusMsg('');
    try {
      await onBuildPlaybook();
      setStatusMsg('Playbook, flowchart, and category skills rebuilt from your past decisions.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to rebuild playbook.');
    } finally {
      setPlaybookBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[var(--cb-surface-solid)] border border-[var(--cb-border-strong)] shadow-2xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold">{t.aiStudio}</h2>
            <p className="text-xs text-[var(--cb-ink-subtle)] mt-0.5">
              Hero Router Skill routes every listing & review through category skills and learns from admin decisions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-2 rounded-xl hover:bg-[var(--cb-surface-alt)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--cb-surface-alt)] w-fit">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setTab('queue')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  tab === 'queue' ? 'bg-white text-[var(--cb-ink)] shadow-sm' : 'text-[var(--cb-ink-muted)]'
                }`}
              >
                Hold Queue ({heldStores.length + heldReviews.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('questions')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  tab === 'questions' ? 'bg-white text-[var(--cb-ink)] shadow-sm' : 'text-[var(--cb-ink-muted)]'
                }`}
              >
                Ask Admin ({pendingQuestions.length})
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setTab('skills')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              tab === 'skills' ? 'bg-white text-[var(--cb-ink)] shadow-sm' : 'text-[var(--cb-ink-muted)]'
            }`}
          >
            Hero Skill & Flowchart
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('reports')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                tab === 'reports' ? 'bg-white text-[var(--cb-ink)] shadow-sm' : 'text-[var(--cb-ink-muted)]'
              }`}
            >
              Reports & History
            </button>
          )}
        </div>

        {statusMsg && (
          <div className="p-3 rounded-xl bg-[var(--cb-accent-soft)] text-xs font-medium text-[var(--cb-accent)]">
            {statusMsg}
          </div>
        )}

        {/* TAB 1: HOLD QUEUE */}
        {tab === 'queue' && isAdmin && (
          <div className="space-y-5">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Held Stores ({heldStores.length})</h3>
              {heldStores.length === 0 ? (
                <p className="text-xs text-[var(--cb-ink-muted)]">No stores currently waiting in hold queue.</p>
              ) : (
                heldStores.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl p-4 bg-white/80 border border-[var(--cb-border)] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm">{s.name}</p>
                        <p className="text-xs text-[var(--cb-ink-subtle)]">
                          {s.category} · {s.country} · Owner: {s.ownerName}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-amber-800">
                        Routed via: {s.aiMatchedSkill || 'Hero Router Skill'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--cb-ink-muted)]">{s.tagline} — {s.description}</p>
                    {s.aiRiskReason && (
                      <p className="text-xs text-rose-800 flex items-start gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        {s.aiRiskReason}
                      </p>
                    )}
                    <input
                      value={noteById[s.id] || ''}
                      onChange={(e) => setNoteById((p) => ({ ...p, [s.id]: e.target.value }))}
                      placeholder="Optional note to teach the AI why you made this choice..."
                      className="w-full rounded-xl px-3 py-2 text-xs bg-white border border-[var(--cb-border)]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={async () => {
                          setBusyId(s.id);
                          await onModerateStore(s, 'approve', noteById[s.id] || '');
                          setBusyId(null);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={async () => {
                          setBusyId(s.id);
                          await onModerateStore(s, 'remove', noteById[s.id] || '');
                          setBusyId(null);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete / Remove
                      </button>
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={async () => {
                          setBusyId(s.id);
                          await onModerateStore(s, 'ban', noteById[s.id] || '');
                          setBusyId(null);
                        }}
                        className="frosted-btn px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-900 cursor-pointer"
                      >
                        Ban Store
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-[var(--cb-border)]">
              <h3 className="text-sm font-semibold">Held Reviews ({heldReviews.length})</h3>
              {heldReviews.length === 0 ? (
                <p className="text-xs text-[var(--cb-ink-muted)]">No reviews currently waiting in hold queue.</p>
              ) : (
                heldReviews.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl p-4 bg-white/80 border border-[var(--cb-border)] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold">{r.authorName} · {r.rating}/5</span>
                      <span className="text-amber-800">{r.aiMatchedSkill || 'Community Review Guard'}</span>
                    </div>
                    <p className="text-sm text-[var(--cb-ink)]">{r.comment}</p>
                    {r.aiRiskReason && (
                      <p className="text-xs text-rose-800">{r.aiRiskReason}</p>
                    )}
                    <input
                      value={noteById[r.id] || ''}
                      onChange={(e) => setNoteById((p) => ({ ...p, [r.id]: e.target.value }))}
                      placeholder="Optional note to teach the AI..."
                      className="w-full rounded-xl px-3 py-2 text-xs bg-white border border-[var(--cb-border)]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={async () => {
                          setBusyId(r.id);
                          await onModerateReview(r, 'approve', noteById[r.id] || '');
                          setBusyId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-700 cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={async () => {
                          setBusyId(r.id);
                          await onModerateReview(r, 'remove', noteById[r.id] || '');
                          setBusyId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-rose-700 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ASK ADMIN (Adaptive Learning Queue) */}
        {tab === 'questions' && isAdmin && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--cb-ink-muted)] leading-relaxed">
              When the AI encounters an ambiguous case with no matching skill, it asks you here. Your answer automatically creates a reusable Skill so the Hero Router handles it automatically next time.
            </p>
            {pendingQuestions.length === 0 ? (
              <div className="rounded-2xl p-8 text-center border border-dashed border-[var(--cb-border-strong)] text-sm text-[var(--cb-ink-muted)]">
                No unanswered AI questions right now.
              </div>
            ) : (
              pendingQuestions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl p-5 bg-white/80 border border-[var(--cb-border)] space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <HelpCircle className="w-5 h-5 text-[var(--cb-accent)] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold">{q.adminQuestion || `How should "${q.targetName}" be handled?`}</p>
                      <p className="text-xs text-[var(--cb-ink-subtle)] mt-0.5">
                        {q.category} · {q.targetName}
                      </p>
                    </div>
                  </div>
                  {q.contentSnippet && (
                    <p className="text-xs text-[var(--cb-ink-muted)] p-3 rounded-xl bg-[var(--cb-surface-alt)]">
                      {q.contentSnippet}
                    </p>
                  )}
                  <textarea
                    value={noteById[q.id] || ''}
                    onChange={(e) => setNoteById((p) => ({ ...p, [q.id]: e.target.value }))}
                    rows={2}
                    placeholder="Explain your rule (e.g. 'Allow handmade herbal teas if no cure claims are made')..."
                    className="w-full rounded-xl px-3 py-2 text-xs bg-white border border-[var(--cb-border)]"
                  />
                  <div className="flex flex-wrap gap-2">
                    {(['approve', 'hold', 'remove', 'ban'] as const).map((action) => (
                      <button
                        key={action}
                        type="button"
                        disabled={busyId === q.id}
                        onClick={async () => {
                          setBusyId(q.id);
                          try {
                            await onAnswerQuestion(q, action, noteById[q.id] || '');
                            setStatusMsg(`Learned new skill from your "${action}" decision.`);
                          } catch (err) {
                            setStatusMsg(err instanceof Error ? err.message : 'Unable to save skill.');
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="frosted-btn px-3.5 py-2 rounded-xl text-xs font-semibold capitalize cursor-pointer"
                      >
                        {action} & teach AI
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: HERO SKILL, FLOWCHART & PLAYBOOK */}
        {tab === 'skills' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold">
                  {playbook?.playbookTitle || 'ClientBucket Safety Playbook & Skill Tree'}
                </h3>
                <p className="text-xs text-[var(--cb-ink-muted)] mt-0.5 max-w-2xl">
                  {playbook?.playbookSummary ||
                    'The Hero Router Skill sits at the top and directs every store or review through the matching category skill. When uncertain, it asks the admin and learns a new skill.'}
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  disabled={playbookBusy}
                  onClick={handleBuildPlaybook}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <BrainCircuit className="w-4 h-4" />
                  {playbookBusy ? 'Analyzing history...' : 'Build Playbook & Category Skills'}
                </button>
              )}
            </div>

            {/* Visual Flowchart rooted at Hero Router Skill */}
            <div className="rounded-3xl p-6 bg-white/65 border border-[var(--cb-border)] space-y-5">
              {/* Top Node: Hero Skill */}
              {heroSkill && (
                <div className="max-w-2xl mx-auto rounded-2xl p-5 bg-[var(--cb-accent)] text-white shadow-md space-y-1.5 text-center">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium opacity-85">
                    <GitBranch className="w-3.5 h-3.5" />
                    Hero Router Skill (Top-level dispatcher)
                  </div>
                  <h4 className="font-display text-xl font-semibold">{heroSkill.name}</h4>
                  <p className="text-xs opacity-90 leading-relaxed">
                    {playbook?.heroSkillRule || heroSkill.playbookRule}
                  </p>
                </div>
              )}

              <div className="flex justify-center">
                <ArrowDown className="w-5 h-5 text-[var(--cb-accent)] opacity-60" />
              </div>

              {/* Synthesized Flowchart Steps (if generated) */}
              {playbook?.flowchartSteps && playbook.flowchartSteps.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pb-4 border-b border-[var(--cb-border)]">
                  {playbook.flowchartSteps.map((step, i) => (
                    <div
                      key={step.id || i}
                      className="rounded-2xl p-4 bg-[var(--cb-accent-soft)] border border-[var(--cb-border)] space-y-1"
                    >
                      <span className="text-[11px] font-mono text-[var(--cb-accent)]">
                        Step {i + 1}
                      </span>
                      <p className="text-sm font-semibold">{step.label}</p>
                      <p className="text-xs text-[var(--cb-ink-muted)] leading-relaxed">{step.detail}</p>
                      <p className="text-[11px] font-medium text-[var(--cb-ink)] pt-1">
                        Next → {step.nextAction}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Child Category & Learned Skills */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {childSkills.map((sk) => (
                  <div
                    key={sk.id}
                    className="rounded-2xl p-4 bg-white border border-[var(--cb-border)] flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--cb-ink-subtle)]">
                      <span>{sk.category}</span>
                      <span className="font-medium text-[var(--cb-accent)]">
                        {sk.source === 'learned' ? 'Learned from Admin' : 'Core skill'}
                      </span>
                    </div>
                    <h4 className="font-semibold text-sm">{sk.name}</h4>
                    <p className="text-xs text-[var(--cb-ink-muted)] leading-relaxed">
                      {sk.playbookRule}
                    </p>
                    <p className="text-[11px] text-[var(--cb-ink-subtle)] mt-auto pt-1.5 tabular-nums">
                      Action: {sk.defaultAction} · {sk.examplesCount} precedents
                    </p>
                  </div>
                ))}
              </div>

              <div className="text-xs text-[var(--cb-ink-subtle)] pt-2 border-t border-[var(--cb-border)]">
                Categories covered: {STORE_CATEGORIES.join(' · ')}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: REPORTS & PAST DECISIONS */}
        {tab === 'reports' && isAdmin && (
          <div className="space-y-6">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Community Reports ({reports.length})</h3>
              {reports.length === 0 ? (
                <p className="text-xs text-[var(--cb-ink-muted)]">No reports submitted yet.</p>
              ) : (
                reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="rounded-2xl p-4 bg-white/80 border border-[var(--cb-border)] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {rep.targetName} <span className="text-xs font-normal text-[var(--cb-ink-subtle)]">({rep.targetType} · {rep.status})</span>
                      </p>
                      <p className="text-xs text-[var(--cb-ink-muted)]">
                        {rep.reason} {rep.details ? `— ${rep.details}` : ''}
                      </p>
                    </div>
                    {rep.status === 'open' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onResolveReport(rep.id, 'resolved')}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[var(--cb-accent)] cursor-pointer"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveReport(rep.id, 'dismissed')}
                          className="frosted-btn px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-[var(--cb-border)]">
              <h3 className="text-sm font-semibold">Past Admin Decisions ({decisions.length})</h3>
              {decisions.length === 0 ? (
                <p className="text-xs text-[var(--cb-ink-muted)]">Your moderation history will appear here so the AI can learn from it.</p>
              ) : (
                decisions.slice(0, 15).map((d) => (
                  <div
                    key={d.id}
                    className="rounded-2xl p-3.5 bg-white/70 border border-[var(--cb-border)] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{d.targetName} ({d.category})</span>
                      <span className="capitalize font-medium text-[var(--cb-accent)]">{d.adminDecision}</span>
                    </div>
                    {d.adminNote && <p className="text-[var(--cb-ink-muted)]">Note: {d.adminNote}</p>}
                    {d.learnedSkillName && (
                      <p className="text-emerald-800 font-medium">Converted to skill: {d.learnedSkillName}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
