'use client';

import { useState } from 'react';
import type { ChecklistItem, ClarificationQuestion } from '@/lib/schema';

interface EditableBriefProps {
  initialBrief: string;
  initialChecklist: ChecklistItem[];
  initialQuestions: ClarificationQuestion[];
}

function buildClientClarificationMessage(
  questions: ClarificationQuestion[]
): string {
  const activeQuestions = questions
    .map((q) => q.text.trim())
    .filter((text) => text.length > 0);

  if (activeQuestions.length === 0) {
    return 'Hi,\n\nThanks for sharing the project details. Everything looks clear so far—please let me know if you have any updates before we finalize the brief.\n\nBest regards,';
  }

  const numbered = activeQuestions
    .map((q, idx) => `${idx + 1}. ${q}`)
    .join('\n');

  return `Hi,\n\nThanks for reaching out with your project request. Before we lock in the scope, timeline, and estimate, could you please confirm a few quick details?\n\n${numbered}\n\nOnce you share these, I will send over the finalized brief and next steps.\n\nBest regards,`;
}

export function EditableBrief({
  initialBrief,
  initialChecklist,
  initialQuestions,
}: EditableBriefProps) {
  const [brief, setBrief] = useState(initialBrief);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(initialChecklist);
  const [questions, setQuestions] =
    useState<ClarificationQuestion[]>(initialQuestions);
  const [clientMessage, setClientMessage] = useState(() =>
    buildClientClarificationMessage(initialQuestions)
  );
  const [newChecklistText, setNewChecklistText] = useState('');
  const [newQuestionText, setNewQuestionText] = useState('');
  const [copiedTarget, setCopiedTarget] = useState<'brief' | 'message' | null>(
    null
  );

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

  function regenerateMessageFromQuestions() {
    setClientMessage(buildClientClarificationMessage(questions));
  }

  async function copyFullBrief() {
    const formattedChecklist = checklist
      .filter((c) => c.item.trim().length > 0)
      .map((c) => `- ${c.item}${c.inferred ? ' (Suggested)' : ''}`)
      .join('\n');

    const formattedQuestions = questions
      .filter((q) => q.text.trim().length > 0)
      .map((q, idx) => `${idx + 1}. ${q.text}`)
      .join('\n');

    const fullText = [
      'PROJECT BRIEF (Draft. Requires client review.)',
      '',
      brief.trim(),
      '',
      'DELIVERABLES CHECKLIST',
      formattedChecklist || '- None listed',
      '',
      'CLIENT CLARIFICATION QUESTIONS',
      formattedQuestions || '1. None listed',
    ].join('\n');

    await navigator.clipboard.writeText(fullText);
    setCopiedTarget('brief');
    setTimeout(() => setCopiedTarget(null), 2500);
  }

  async function copyClientMessage() {
    await navigator.clipboard.writeText(clientMessage);
    setCopiedTarget('message');
    setTimeout(() => setCopiedTarget(null), 2500);
  }

  return (
    <div className="space-y-6">
      <section
        aria-label="Draft brief"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Draft brief (editable)
            </h2>
            <p className="text-xs text-slate-500">
              Edit the brief, checklist, and questions before copying.
            </p>
          </div>
          <button
            type="button"
            onClick={copyFullBrief}
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            {copiedTarget === 'brief' ? 'Copied brief!' : 'Copy full brief'}
          </button>
        </div>

        <textarea
          aria-label="Editable draft brief"
          rows={4}
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          className="w-full rounded-lg border border-slate-300 p-3 text-sm leading-relaxed text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
      </section>

      <section
        aria-label="Deliverables checklist"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-base font-semibold text-slate-900">
          Deliverables checklist
        </h2>
        <p className="mb-3 text-xs text-slate-500">
          Items implied by the request rather than explicitly stated are marked &ldquo;Suggested&rdquo;.
        </p>

        <div className="space-y-2">
          {checklist.map((entry, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                aria-label={`Deliverable item ${idx + 1}`}
                value={entry.item}
                onChange={(e) => updateChecklistItem(idx, e.target.value)}
                className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
              {entry.inferred && (
                <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-800 border border-indigo-200">
                  Suggested
                </span>
              )}
              <button
                type="button"
                onClick={() => removeChecklistItem(idx)}
                className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={newChecklistText}
            onChange={(e) => setNewChecklistText(e.target.value)}
            placeholder="Add deliverable item..."
            className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
          <button
            type="button"
            onClick={addChecklistItem}
            className="rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Add item
          </button>
        </div>
      </section>

      <section
        aria-label="Client clarification questions"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-base font-semibold text-slate-900">
          Client clarification questions
        </h2>
        <p className="mb-3 text-xs text-slate-500">
          Edit, reorder, or add questions before generating the client message.
        </p>

        <div className="space-y-2">
          {questions.map((q, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="w-5 shrink-0 text-xs font-semibold text-slate-500">
                {idx + 1}.
              </span>
              <input
                type="text"
                aria-label={`Clarification question ${idx + 1}`}
                value={q.text}
                onChange={(e) => updateQuestion(idx, e.target.value)}
                className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => removeQuestion(idx)}
                className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={newQuestionText}
            onChange={(e) => setNewQuestionText(e.target.value)}
            placeholder="Add clarification question..."
            className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
          <button
            type="button"
            onClick={addQuestion}
            className="rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Add question
          </button>
        </div>
      </section>

      <section
        aria-label="Client-ready clarification message"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Client-ready clarification message
            </h2>
            <p className="text-xs text-slate-500">
              Template ready for WhatsApp or email. Edit freely or refresh from your edited questions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={regenerateMessageFromQuestions}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Sync from questions
            </button>
            <button
              type="button"
              onClick={copyClientMessage}
              className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {copiedTarget === 'message' ? 'Copied message!' : 'Copy message'}
            </button>
          </div>
        </div>

        <textarea
          aria-label="Editable client-ready message"
          rows={7}
          value={clientMessage}
          onChange={(e) => setClientMessage(e.target.value)}
          className="w-full rounded-lg border border-slate-300 p-3 text-sm leading-relaxed text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
      </section>
    </div>
  );
}
