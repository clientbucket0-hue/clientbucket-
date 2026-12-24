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
import ParticleRays from './ParticleRays';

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

  const dark = isAdmin;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${
        dark ? 'bg-slate-950' : 'bg-black/45 backdrop-blur-sm'
      }`}
      onClick={onClose}
    >
      {dark && (
        <ParticleRays
          color="#3d9fff"
          particleColor="#ffffff"
          angle={0}
          spread={1.5}
          particleCount={23000}
          sparkle={1.15}
          rippleStrength={1}
          intro={true}
          intensity={0.95}
          length={1.25}
          originX={0.45}
          rippleSpeed={1.65}
          className="fixed inset-0 z-0"
        />
      )}
      <div
        className={`relative z-10 w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl p-6 space-y-5 ${
          dark
            ? 'backdrop-blur-2xl bg-slate-950/55 border border-sky-300/25 text-white'
            : 'bg-[var(--cb-surface-solid)] border border-[var(--cb-border-strong)]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className={`font-display text-2xl sm:text-3xl font-semibold ${dark ? 'text-white' : ''}`}>
              {t.aiStudio}
            </h2>
            <p className={`text-xs mt-0.5 ${dark ? 'text-sky-100/80' : 'text-[var(--cb-ink-subtle)]'}`}>
              Hero Router Skill routes every listing & review through category skills and learns from admin decisions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className={`p-2 rounded-xl cursor-pointer transition-colors ${
              dark ? 'text-white hover:bg-white/15' : 'hover:bg-[var(--cb-surface-alt)]'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className={`flex flex-wrap items-center gap-1 p-1 rounded-xl w-fit ${
            dark ? 'bg-white/10 border border-white/15' : 'bg-[var(--cb-surface-alt)]'
          }`}
        >
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setTab('queue')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  tab === 'queue'
                    ? 'bg-sky-500/85 text-white shadow-sm'
                    : 'text-sky-100/80 hover:text-white'
                }`}
              >
                Hold Queue ({heldStores.length + heldReviews.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('questions')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  tab === 'questions'
                    ? 'bg-sky-500/85 text-white shadow-sm'
                    : 'text-sky-100/80 hover:text-white'
                }`}
              >
                Ask Admin ({pendingQuestions.length})
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setTab('skills')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'skills'
                ? dark
                  ? 'bg-sky-500/85 text-white shadow-sm'
                  : 'bg-white text-[var(--cb-ink)] shadow-sm'
                : dark
                  ? 'text-sky-100/80 hover:text-white'
                  : 'text-[var(--cb-ink-muted)]'
            }`}
          >
            Hero Skill & Flowchart
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('reports')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                tab === 'reports'
                  ? 'bg-sky-500/85 text-white shadow-sm'
                  : 'text-sky-100/80 hover:text-white'
              }`}
            >
              Reports & History
            </button>
          )}
        </div>

        {statusMsg && (
          <div
            className={`p-3 rounded-xl text-xs font-medium ${
              dark
                ? 'bg-sky-500/20 border border-sky-300/30 text-sky-100'
                : 'bg-[var(--cb-accent-soft)] text-[var(--cb-accent)]'
            }`}
          >
            {statusMsg}
          </div>
        )}

        {/* TAB 1: HOLD QUEUE */}
        {tab === 'queue' && isAdmin && (
          <div className="space-y-5">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Held Stores ({heldStores.length})</h3>
              {heldStores.length === 0 ? (
                <p className="text-xs text-sky-100/75">No stores currently waiting in hold queue.</p>
              ) : (
                heldStores.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl p-4 bg-white/10 border border-white/15 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-white">{s.name}</p>
                        <p className="text-xs text-sky-100/75">
                          {s.category} · {s.country} · Owner: {s.ownerName}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-amber-300">
                        Routed via: {s.aiMatchedSkill || 'Hero Router Skill'}
                      </span>
                    </div>
                    {s.imageUrl && (/^https?:\/\//i.test(s.imageUrl) || s.imageUrl.startsWith('/')) && (
                      <img
                        src={s.imageUrl}
                        alt={s.name}
                        referrerPolicy="no-referrer"
                        className="w-full max-w-sm h-32 object-cover rounded-xl border border-white/15"
                      />
                    )}
                    <p className="text-xs text-sky-50/85">{s.tagline} — {s.description}</p>
                    {s.items && s.items.some((it) => it.imageUrl) && (
                      <div className="flex flex-wrap gap-2">
                        {s.items
                          .filter((it) => it.imageUrl && (/^https?:\/\//i.test(it.imageUrl) || it.imageUrl.startsWith('/')))
                          .map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center gap-2 p-1.5 pr-2.5 rounded-xl bg-slate-950/50 border border-white/15 text-[11px] text-sky-100"
                            >
                              <img
                                src={it.imageUrl}
                                alt={it.name}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded-lg object-cover"
                              />
                              <span>{it.name}</span>
                            </div>
                          ))}
                      </div>
                    )}
                    {s.aiRiskReason && (
                      <p className="text-xs text-rose-300 flex items-start gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        {s.aiRiskReason}
                      </p>
                    )}
                    <input
                      value={noteById[s.id] || ''}
                      onChange={(e) => setNoteById((p) => ({ ...p, [s.id]: e.target.value }))}
                      placeholder="Optional note to teach the AI why you made this choice..."
                      className="w-full rounded-xl px-3 py-2 text-xs bg-slate-950/50 border border-white/20 text-white placeholder:text-sky-200/50"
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
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-200 bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/30 cursor-pointer"
                      >
                        Ban Store
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-white/15">
              <h3 className="text-sm font-semibold text-white">Held Reviews ({heldReviews.length})</h3>
              {heldReviews.length === 0 ? (
                <p className="text-xs text-sky-100/75">No reviews currently waiting in hold queue.</p>
              ) : (
                heldReviews.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl p-4 bg-white/10 border border-white/15 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-white">{r.authorName} · {r.rating}/5</span>
                      <span className="text-amber-300">{r.aiMatchedSkill || 'Community Review Guard'}</span>
                    </div>
                    <p className="text-sm text-sky-50">{r.comment}</p>
                    {r.imageUrl && (/^https?:\/\//i.test(r.imageUrl) || r.imageUrl.startsWith('/')) && (
                      <img
                        src={r.imageUrl}
                        alt={`Review photo by ${r.authorName}`}
                        referrerPolicy="no-referrer"
                        className="w-full max-w-xs h-36 object-cover rounded-xl border border-white/15"
                      />
                    )}
                    {r.aiRiskReason && (
                      <p className="text-xs text-rose-300">{r.aiRiskReason}</p>
                    )}
                    <input
                      value={noteById[r.id] || ''}
                      onChange={(e) => setNoteById((p) => ({ ...p, [r.id]: e.target.value }))}
                      placeholder="Optional note to teach the AI..."
                      className="w-full rounded-xl px-3 py-2 text-xs bg-slate-950/50 border border-white/20 text-white placeholder:text-sky-200/50"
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
            <p className="text-xs text-sky-100/80 leading-relaxed">
              When the AI encounters an ambiguous case with no matching skill, it asks you here. Your answer automatically creates a reusable Skill so the Hero Router handles it automatically next time.
            </p>
            {pendingQuestions.length === 0 ? (
              <div className="rounded-2xl p-8 text-center border border-dashed border-sky-200/30 text-sm text-sky-100/75">
                No unanswered AI questions right now.
              </div>
            ) : (
              pendingQuestions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl p-5 bg-white/10 border border-white/15 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <HelpCircle className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-white">{q.adminQuestion || `How should "${q.targetName}" be handled?`}</p>
                      <p className="text-xs text-sky-200/70 mt-0.5">
                        {q.category} · {q.targetName}
                      </p>
                    </div>
                  </div>
                  {q.contentSnippet && (
                    <p className="text-xs text-sky-100/85 p-3 rounded-xl bg-slate-950/45 border border-white/10">
                      {q.contentSnippet}
                    </p>
                  )}
                  <textarea
                    value={noteById[q.id] || ''}
                    onChange={(e) => setNoteById((p) => ({ ...p, [q.id]: e.target.value }))}
                    rows={2}
                    placeholder="Explain your rule (e.g. 'Allow handmade herbal teas if no cure claims are made')..."
                    className="w-full rounded-xl px-3 py-2 text-xs bg-slate-950/50 border border-white/20 text-white placeholder:text-sky-200/50"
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
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold capitalize text-white bg-white/10 hover:bg-white/20 border border-white/20 cursor-pointer"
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
                <h3 className={`font-display text-xl font-semibold ${dark ? 'text-white' : ''}`}>
                  {playbook?.playbookTitle || 'ClientBucket Safety Playbook & Skill Tree'}
                </h3>
                <p className={`text-xs mt-0.5 max-w-2xl ${dark ? 'text-sky-100/80' : 'text-[var(--cb-ink-muted)]'}`}>
                  {playbook?.playbookSummary ||
                    'The Hero Router Skill sits at the top and directs every store or review through the matching category skill. When uncertain, it asks the admin and learns a new skill.'}
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  disabled={playbookBusy}
                  onClick={handleBuildPlaybook}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-sky-500/85 hover:bg-sky-400/90 border border-sky-200/35 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <BrainCircuit className="w-4 h-4" />
                  {playbookBusy ? 'Analyzing history...' : 'Build Playbook & Category Skills'}
                </button>
              )}
            </div>

            {/* Visual Flowchart rooted at Hero Router Skill */}
            <div
              className={`rounded-3xl p-6 space-y-5 border ${
                dark
                  ? 'bg-white/5 border-white/15'
                  : 'bg-white/65 border-[var(--cb-border)]'
              }`}
            >
              {/* Top Node: Hero Skill */}
              {heroSkill && (
                <div
                  className={`max-w-2xl mx-auto rounded-2xl p-5 text-white shadow-md space-y-1.5 text-center ${
                    dark
                      ? 'bg-sky-500/30 border border-sky-300/35'
                      : 'bg-[var(--cb-accent)]'
                  }`}
                >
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
                <ArrowDown className={`w-5 h-5 opacity-70 ${dark ? 'text-sky-300' : 'text-[var(--cb-accent)]'}`} />
              </div>

              {/* Synthesized Flowchart Steps (if generated) */}
              {playbook?.flowchartSteps && playbook.flowchartSteps.length > 0 && (
                <div
                  className={`grid grid-cols-1 md:grid-cols-3 gap-3 pb-4 border-b ${
                    dark ? 'border-white/15' : 'border-[var(--cb-border)]'
                  }`}
                >
                  {playbook.flowchartSteps.map((step, i) => (
                    <div
                      key={step.id || i}
                      className={`rounded-2xl p-4 space-y-1 border ${
                        dark
                          ? 'bg-sky-500/15 border-sky-300/25'
                          : 'bg-[var(--cb-accent-soft)] border-[var(--cb-border)]'
                      }`}
                    >
                      <span className={`text-[11px] font-mono ${dark ? 'text-sky-300' : 'text-[var(--cb-accent)]'}`}>
                        Step {i + 1}
                      </span>
                      <p className={`text-sm font-semibold ${dark ? 'text-white' : ''}`}>{step.label}</p>
                      <p className={`text-xs leading-relaxed ${dark ? 'text-sky-100/80' : 'text-[var(--cb-ink-muted)]'}`}>
                        {step.detail}
                      </p>
                      <p className={`text-[11px] font-medium pt-1 ${dark ? 'text-sky-100' : 'text-[var(--cb-ink)]'}`}>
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
                    className={`rounded-2xl p-4 flex flex-col gap-1.5 border ${
                      dark
                        ? 'bg-white/10 border-white/15'
                        : 'bg-white border-[var(--cb-border)]'
                    }`}
                  >
                    <div className={`flex items-center justify-between gap-2 text-[11px] ${dark ? 'text-sky-200/70' : 'text-[var(--cb-ink-subtle)]'}`}>
                      <span>{sk.category}</span>
                      <span className={`font-medium ${dark ? 'text-sky-300' : 'text-[var(--cb-accent)]'}`}>
                        {sk.source === 'learned' ? 'Learned from Admin' : 'Core skill'}
                      </span>
                    </div>
                    <h4 className={`font-semibold text-sm ${dark ? 'text-white' : ''}`}>{sk.name}</h4>
                    <p className={`text-xs leading-relaxed ${dark ? 'text-sky-100/80' : 'text-[var(--cb-ink-muted)]'}`}>
                      {sk.playbookRule}
                    </p>
                    <p className={`text-[11px] mt-auto pt-1.5 tabular-nums ${dark ? 'text-sky-200/65' : 'text-[var(--cb-ink-subtle)]'}`}>
                      Action: {sk.defaultAction} · {sk.examplesCount} precedents
                    </p>
                  </div>
                ))}
              </div>

              <div
                className={`text-xs pt-2 border-t ${
                  dark ? 'text-sky-200/70 border-white/15' : 'text-[var(--cb-ink-subtle)] border-[var(--cb-border)]'
                }`}
              >
                Categories covered: {STORE_CATEGORIES.join(' · ')}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: REPORTS & PAST DECISIONS */}
        {tab === 'reports' && isAdmin && (
          <div className="space-y-6">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Community Reports ({reports.length})</h3>
              {reports.length === 0 ? (
                <p className="text-xs text-sky-100/75">No reports submitted yet.</p>
              ) : (
                reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="rounded-2xl p-4 bg-white/10 border border-white/15 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {rep.targetName} <span className="text-xs font-normal text-sky-200/70">({rep.targetType} · {rep.status})</span>
                      </p>
                      <p className="text-xs text-sky-100/80">
                        {rep.reason} {rep.details ? `— ${rep.details}` : ''}
                      </p>
                    </div>
                    {rep.status === 'open' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onResolveReport(rep.id, 'resolved')}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-sky-500/85 hover:bg-sky-400/90 border border-sky-200/35 cursor-pointer"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveReport(rep.id, 'dismissed')}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-white/10 hover:bg-white/20 border border-white/20 cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-white/15">
              <h3 className="text-sm font-semibold text-white">Past Admin Decisions ({decisions.length})</h3>
              {decisions.length === 0 ? (
                <p className="text-xs text-sky-100/75">Your moderation history will appear here so the AI can learn from it.</p>
              ) : (
                decisions.slice(0, 15).map((d) => (
                  <div
                    key={d.id}
                    className="rounded-2xl p-3.5 bg-white/10 border border-white/15 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{d.targetName} ({d.category})</span>
                      <span className="capitalize font-medium text-sky-300">{d.adminDecision}</span>
                    </div>
                    {d.adminNote && <p className="text-sky-100/80">Note: {d.adminNote}</p>}
                    {d.learnedSkillName && (
                      <p className="text-emerald-300 font-medium">Converted to skill: {d.learnedSkillName}</p>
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
