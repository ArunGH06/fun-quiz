import { useCallback, useEffect, useState } from "react";
import { BookOpen, Pencil, PlayCircle, Plus, Trash2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import type { QuizSummary } from "../lib/quizTypes";

export default function QuizList({
  onNew, onEdit, onUse,
}: { onNew: () => void; onEdit: (id: number) => void; onUse: (id: number) => void }) {
  const [quizzes, setQuizzes] = useState<QuizSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setQuizzes(await api.listQuizzes());
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to load quizzes");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleDelete(id: number, title: string) {
    if (!confirm(`Delete quiz "${title}"? This cannot be undone.`)) return;
    try {
      await api.deleteQuiz(id);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to delete quiz");
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4">
        <p className="label-eyebrow flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-brand-stroke" aria-hidden /> Your quizzes
        </p>
        <button onClick={onNew} className="btn-primary flex items-center gap-2 px-4 py-2">
          <Plus className="h-4 w-4" aria-hidden /> New quiz
        </button>
      </div>
      {error && <p className="font-semibold text-brand-error">{error}</p>}
      {quizzes === null && !error && <p className="text-brand-text-secondary">Loading…</p>}
      {quizzes?.length === 0 && <p className="text-brand-text-secondary">No quizzes yet — create one!</p>}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {quizzes?.map((q) => (
          <div key={q.id} className="card flex flex-col gap-3 p-5 animate-fade-in">
            <div>
              <h3 className="font-serif text-lg font-semibold tracking-tight text-brand-text-primary">{q.title}</h3>
              {q.description && <p className="text-sm text-brand-text-secondary">{q.description}</p>}
              <p className="label-eyebrow mt-2">
                {q.question_count} {q.question_count === 1 ? "question" : "questions"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => onUse(q.id)} className="btn-primary flex items-center gap-1 px-3 py-1.5 text-sm">
                <PlayCircle className="h-3 w-3" aria-hidden /> Use in a game
              </button>
              <button onClick={() => onEdit(q.id)} className="btn-secondary flex items-center gap-1 px-3 py-1.5 text-sm">
                <Pencil className="h-3 w-3" aria-hidden /> Edit
              </button>
              <button onClick={() => handleDelete(q.id, q.title)} className="btn-danger flex items-center gap-1 px-3 py-1.5 text-sm">
                <Trash2 className="h-3 w-3" aria-hidden /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
