'use client';

import { useState } from 'react';
import { resolveMessageSync } from '@/lib/analyzeClient';
import {
  formatFullBriefWithEvidence,
  orderQuestionsByPriority,
} from '@/lib/briefFormatter';
import type {
  ChecklistItem,
  ClarificationQuestion,
  ValidatedGap,
  ValidatedRequirement,
} from '@/lib/schema';

interface EditableBriefProps {
  initialBrief: string;
  initialChecklist: ChecklistItem[];
  initialQuestions: ClarificationQuestion[];
  requirements: ValidatedRequirement[];
  gaps: ValidatedGap[];
  clientMessage: string;
  isMessageEdited: boolean;
  onClientMessageChange: (nextMessage: string) => void;
  onRegenerateClientMessage: (currentQuestions: ClarificationQuestion[]) => void;
}

export function EditableBrief({
  initialBrief,
  initialChecklist,
  initialQuestions,
  requirements,
  gaps,
  clientMessage,
  isMessageEdited,
  onClientMessageChange,
  onRegenerateClientMessage,
}: EditableBriefProps) {
  const orderedInitialQuestions = orderQuestionsByPriority(
    initialQuestions,
    gaps
  );

  const [brief, setBrief] = useState(initialBrief);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(initialChecklist);
  const [questions, setQuestions] = useState<ClarificationQuestion[]>(
    orderedInitialQuestions
  );
  const [pendingSyncConfirm, setPendingSyncConfirm] = useState(false);
  const [newChecklistText, setNewChecklistText] = useState('');
  const [newQuestionText, setNewQuestionText] = useState('');
  const [copiedTarget, setCopiedTarget] = useState<'brief' | 'message' | null>(
    null
  );
  const [copyError, setCopyError] = useState<string | null>(null);

  function updateChecklistItem(index: number, itemText: string) {
    setChecklist((prev) =>
      prev.map((entry, i) => (i === index ? { ...entry, item: itemText } : entry))
    );
  }

  function removeChecklistItem(index: number) {
    setChecklist((prev) => prev.filter((_, i) => i !== index));
  }

  function addChecklistItem() {
    const trimmed = newChecklistText.trim();
    if (!trimmed) return;
    setChecklist((prev) => [...prev, { item: trimmed, inferred: false }]);
    setNewChecklistText('');
  }

  function updateQuestion(index: number, text: string) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === index ? { ...q, text } : q))
    );
  }

  function removeQuestion(index: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  }

  function addQuestion() {
    const trimmed = newQuestionText.trim();
    if (!trimmed) return;
    setQuestions((prev) => [...prev, { text: trimmed }]);
    setNewQuestionText('');
  }

  function handleSyncClick() {
    const decision = resolveMessageSync({
      isEdited: isMessageEdited,
      confirmed: false,
      currentMessage: clientMessage,
      generatedMessage: '',
    });
    if (decision.requiresConfirmation) {
      setPendingSyncConfirm(true);
      return;
    }
    onRegenerateClientMessage(questions);
  }

  function confirmReplaceMessage() {
    setPendingSyncConfirm(false);
    onRegenerateClientMessage(questions);
  }

  async function copyText(text: string, target: 'brief' | 'message') {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget(null), 2500);
    } catch {
      setCopyError(
        'Clipboard access was blocked by the browser. Please select and copy the text manually.'
      );
    }
  }

  async function copyFullBrief() {
    const fullText = formatFullBriefWithEvidence({
      brief,
      requirements,
      gaps,
      checklist,
      questions,
    });
    await copyText(fullText, 'brief');
  }

  async function copyClientMessage() {
    await copyText(clientMessage, 'message');
  }

  return (
    <div className="space-y-4">
      <section
        aria-label="Client-ready clarification message"
        className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4"
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Client-ready clarification message
              </h2>
              {isMessageEdited && (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                  Edited
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Grounded in the current analysis (up to 5 priority questions). Editable, no second AI call.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSyncClick}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              Sync from questions
            </button>
            <button
              type="button"
              onClick={copyClientMessage}
              className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              {copiedTarget === 'message' ? 'Copied message!' : 'Copy message'}
            </button>
          </div>
        </div>

        {pendingSyncConfirm && (
          <div
            role="alert"
            className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950"
          >
            <span>
              You edited this message. Syncing from questions will replace your manual edits.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={confirmReplaceMessage}
                className="rounded bg-amber-900 px-2.5 py-1 font-semibold text-white hover:bg-amber-800"
              >
                Replace message
              </button>
              <button
                type="button"
                onClick={() => setPendingSyncConfirm(false)}
                className="rounded border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100"
              >
                Keep my edits
              </button>
            </div>
          </div>
        )}

        <textarea
          aria-label="Editable client-ready message"
          rows={7}
          value={clientMessage}
          onChange={(e) => {
            setPendingSyncConfirm(false);
            onClientMessageChange(e.target.value);
          }}
          className="w-full rounded-lg border border-slate-300 p-3 text-sm leading-relaxed text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
      </section>

      {copyError && (
        <p role="alert" className="text-xs font-medium text-rose-700">
          {copyError}
        </p>
      )}

      <section
        aria-label="Editable brief, checklist, and clarification questions"
        className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Editable brief &amp; deliverables checklist
            </h2>
            <p className="text-xs text-slate-500">
              Adjust any wording before copying. Copied brief includes source quotes for confirmed items.
            </p>
          </div>
          <button
            type="button"
            onClick={copyFullBrief}
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            {copiedTarget === 'brief'
              ? 'Copied brief!'
              : 'Copy full brief with evidence'}
          </button>
        </div>

        <div>
          <label
            htmlFor="editable-draft-brief"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
          >
            Draft project objective
          </label>
          <textarea
            id="editable-draft-brief"
            rows={4}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            className="w-full rounded-lg border border-slate-300 p-3 text-sm leading-relaxed text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Deliverables checklist
          </h3>
          <p className="mb-2.5 text-xs text-slate-500">
            Items implied rather than explicitly stated by the client are labeled &ldquo;Suggested&rdquo;.
          </p>

          <div className="space-y-2">
            {checklist.map((entry, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  aria-label={`Deliverable item ${idx + 1}`}
                  value={entry.item}
                  onChange={(e) => updateChecklistItem(idx, e.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
                {entry.inferred && (
                  <span className="shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-800">
                    Suggested
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeChecklistItem(idx)}
                  className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <input
              type="text"
              value={newChecklistText}
              onChange={(e) => setNewChecklistText(e.target.value)}
              placeholder="Add deliverable item..."
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
            <button
              type="button"
              onClick={addChecklistItem}
              className="shrink-0 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              Add item
            </button>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Clarification questions (priority order)
          </h3>
          <p className="mb-2.5 text-xs text-slate-500">
            Edit or add questions, then click &ldquo;Sync from questions&rdquo; above if you want to refresh the client message.
          </p>

          <div className="space-y-2">
            {questions.map((q, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2">
                <span className="w-5 shrink-0 text-xs font-semibold text-slate-500">
                  {idx + 1}.
                </span>
                <input
                  type="text"
                  aria-label={`Clarification question ${idx + 1}`}
                  value={q.text}
                  onChange={(e) => updateQuestion(idx, e.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
                <button
                  type="button"
                  onClick={() => removeQuestion(idx)}
                  className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <input
              type="text"
              value={newQuestionText}
              onChange={(e) => setNewQuestionText(e.target.value)}
              placeholder="Add clarification question..."
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
            <button
              type="button"
              onClick={addQuestion}
              className="shrink-0 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              Add question
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
