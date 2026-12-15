import { useEffect, useMemo, useState } from "react";
import { CircleHelp, FileText, Plus, Trash2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import type { QuestionIn, QuizIn } from "../lib/quizTypes";

function emptyOption(isCorrect: boolean) {
  return { text: "", is_correct: isCorrect };
}

function emptyQuestion(): QuestionIn {
  return {
    text: "",
    time_limit_s: null,
    points_max: null,
    options: [emptyOption(true), emptyOption(false), emptyOption(false), emptyOption(false)],
  };
}

function emptyQuiz(): QuizIn {
  return { title: "", description: "", default_time_limit_s: 12, default_points_max: 1000, questions: [] };
}

function describeError(e: unknown): string {
  if (e instanceof ApiError) return e.detail;
  return e instanceof Error ? e.message : "Request failed";
}

function validate(quiz: QuizIn): string | null {
  if (!quiz.title.trim()) return "Title is required.";
  if (quiz.questions.length === 0) return "Add at least one question.";
  for (const [i, q] of quiz.questions.entries()) {
    if (!q.text.trim()) return `Question ${i + 1}: text is required.`;
    if (q.options.length !== 4) return `Question ${i + 1}: must have exactly 4 options.`;
    if (q.options.some((o) => !o.text.trim())) return `Question ${i + 1}: all 4 options need text.`;
    if (q.options.filter((o) => o.is_correct).length !== 1) return `Question ${i + 1}: exactly one option must be marked correct.`;
  }
  return null;
}

const inputCls = "input-field p-3";

export default function QuizEditor({
  quizId, onSaved, onCancel,
}: { quizId?: number; onSaved: () => void; onCancel: () => void }) {
  const [quiz, setQuiz] = useState<QuizIn>(emptyQuiz());
  const [loading, setLoading] = useState(Boolean(quizId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!quizId) return;
    setLoading(true);
    api.getQuiz(quizId)
      .then((full) => {
        setQuiz({
          title: full.title,
          description: full.description ?? "",
          default_time_limit_s: full.default_time_limit_s,
          default_points_max: full.default_points_max,
          questions: full.questions
            .slice()
            .sort((a, b) => a.order_index - b.order_index)
            .map((q) => ({
              text: q.text,
              time_limit_s: q.time_limit_s,
              points_max: q.points_max,
              options: q.options
                .slice()
                .sort((a, b) => a.order_index - b.order_index)
                .map((o) => ({ text: o.text, is_correct: o.is_correct })),
            })),
        });
      })
      .catch((e) => setError(describeError(e)))
      .finally(() => setLoading(false));
  }, [quizId]);

  const validationError = useMemo(() => validate(quiz), [quiz]);

  function updateQuestion(index: number, patch: Partial<QuestionIn>) {
    setQuiz((q) => ({ ...q, questions: q.questions.map((qq, i) => (i === index ? { ...qq, ...patch } : qq)) }));
  }

  function updateOption(qIndex: number, oIndex: number, text: string) {
    setQuiz((q) => ({
      ...q,
      questions: q.questions.map((qq, i) => {
        if (i !== qIndex) return qq;
        return { ...qq, options: qq.options.map((o, j) => (j === oIndex ? { ...o, text } : o)) };
      }),
    }));
  }

  function setCorrect(qIndex: number, oIndex: number) {
    setQuiz((q) => ({
      ...q,
      questions: q.questions.map((qq, i) => {
        if (i !== qIndex) return qq;
        return { ...qq, options: qq.options.map((o, j) => ({ ...o, is_correct: j === oIndex })) };
      }),
    }));
  }

  function addQuestion() {
    setQuiz((q) => ({ ...q, questions: [...q.questions, emptyQuestion()] }));
  }

  function removeQuestion(index: number) {
    setQuiz((q) => ({ ...q, questions: q.questions.filter((_, i) => i !== index) }));
  }

  async function save() {
    if (validationError) return;
    setSaving(true);
    setError(null);
    try {
      if (quizId) await api.updateQuiz(quizId, quiz);
      else await api.createQuiz(quiz);
      onSaved();
    } catch (e) {
      setError(describeError(e));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-brand-text-secondary">Loading…</p>;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold tracking-tight text-brand-text-primary">
          <FileText className="h-5 w-5 text-brand-stroke" aria-hidden />
          {quizId ? "Edit quiz" : "New quiz"}
        </h2>
        <button onClick={onCancel} className="font-sans font-semibold text-brand-text-secondary transition-colors hover:text-brand-stroke-dark">Cancel</button>
      </div>

      <div className="card grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-sm font-semibold text-brand-text-secondary">Title</span>
          <input
            maxLength={200}
            value={quiz.title}
            onChange={(e) => setQuiz((q) => ({ ...q, title: e.target.value }))}
            className={`${inputCls} font-semibold`}
          />
        </label>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-sm font-semibold text-brand-text-secondary">Description</span>
          <input
            maxLength={1000}
            value={quiz.description ?? ""}
            onChange={(e) => setQuiz((q) => ({ ...q, description: e.target.value }))}
            className={inputCls}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-brand-text-secondary">Default time limit (s)</span>
          <input
            type="number" min={1} max={600}
            value={quiz.default_time_limit_s}
            onChange={(e) => setQuiz((q) => ({ ...q, default_time_limit_s: Number(e.target.value) }))}
            className={inputCls}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-brand-text-secondary">Default points</span>
          <input
            type="number" min={1} max={100000}
            value={quiz.default_points_max}
            onChange={(e) => setQuiz((q) => ({ ...q, default_points_max: Number(e.target.value) }))}
            className={inputCls}
          />
        </label>
      </div>

      <div className="flex flex-col gap-5">
        {quiz.questions.map((q, qi) => (
          <div key={qi} className="card flex flex-col gap-3 p-6">
            <div className="section-divider flex items-center justify-between gap-4">
              <h3 className="flex items-center gap-2 font-serif text-lg font-bold tracking-tight text-brand-text-primary">
                <CircleHelp className="h-4 w-4 text-brand-stroke" aria-hidden /> Question {qi + 1}
              </h3>
              <button
                onClick={() => removeQuestion(qi)}
                aria-label={`Remove question ${qi + 1}`}
                className="rounded p-1 text-brand-text-secondary transition-colors hover:bg-brand-header-bg hover:text-brand-error"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <input
              maxLength={500}
              value={q.text}
              onChange={(e) => updateQuestion(qi, { text: e.target.value })}
              placeholder="Question text"
              className={`${inputCls} font-semibold`}
            />
            <div className="flex gap-3">
              <label className="flex flex-1 flex-col gap-1">
                <span className="label-eyebrow">Time limit (s), optional</span>
                <input
                  type="number" min={1} max={600}
                  value={q.time_limit_s ?? ""}
                  onChange={(e) => updateQuestion(qi, { time_limit_s: e.target.value === "" ? null : Number(e.target.value) })}
                  className={inputCls}
                />
              </label>
              <label className="flex flex-1 flex-col gap-1">
                <span className="label-eyebrow">Points max, optional</span>
                <input
                  type="number" min={1} max={100000}
                  value={q.points_max ?? ""}
                  onChange={(e) => updateQuestion(qi, { points_max: e.target.value === "" ? null : Number(e.target.value) })}
                  className={inputCls}
                />
              </label>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {q.options.map((o, oi) => (
                <label key={oi} className="flex items-center gap-2 rounded-xl border border-brand-stroke-secondary bg-brand-card-bg p-2 has-[:checked]:border-brand-stroke has-[:checked]:bg-brand-stroke/10">
                  <input
                    type="radio"
                    name={`correct-${qi}`}
                    checked={o.is_correct}
                    onChange={() => setCorrect(qi, oi)}
                    className="accent-brand-stroke"
                  />
                  <input
                    maxLength={300}
                    value={o.text}
                    onChange={(e) => updateOption(qi, oi, e.target.value)}
                    placeholder={`Option ${String.fromCharCode(65 + oi)}`}
                    className="flex-1 bg-transparent font-semibold text-brand-text-primary outline-none placeholder:text-brand-text-muted"
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
        <button
          onClick={addQuestion}
          className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-stroke p-4 font-sans font-semibold text-brand-stroke-dark transition hover:bg-brand-stroke/10"
        >
          <Plus className="h-4 w-4" aria-hidden /> Add question
        </button>
      </div>

      {validationError && <p className="font-semibold text-brand-error">{validationError}</p>}
      {error && <p className="font-semibold text-brand-error">Server error: {error}</p>}

      <div className="flex justify-end gap-4">
        <button onClick={onCancel} className="btn-base px-5 py-3 text-brand-text-secondary hover:text-brand-stroke-dark">Cancel</button>
        <button
          onClick={save}
          disabled={Boolean(validationError) || saving}
          className="btn-primary px-6 py-3"
        >
          {saving ? "Saving…" : "Save quiz"}
        </button>
      </div>
    </div>
  );
}
