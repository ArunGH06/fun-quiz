import { useEffect, useState, type ReactNode } from "react";
import { BookOpen, PlayCircle, Lock as LockIcon, UserRound } from "lucide-react";
import { adminPasscode, adminPin } from "../lib/adminSession";
import { api, ApiError } from "../lib/api";
import PasscodeGate from "./PasscodeGate";
import QuizList from "./QuizList";
import QuizEditor from "./QuizEditor";
import GameControl from "./GameControl";

type Tab = "quizzes" | "run";
type QuizView = { mode: "list" } | { mode: "new" } | { mode: "edit"; id: number };

const TODAY = new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });

export default function AdminApp() {
  const [passcode, setPasscode] = useState<string | null>(() => adminPasscode.get());
  // After a refresh mid-game, go straight back to the controls.
  const [tab, setTab] = useState<Tab>(() => (adminPin.get() ? "run" : "quizzes"));
  const [quizView, setQuizView] = useState<QuizView>({ mode: "list" });
  const [preselectedQuizId, setPreselectedQuizId] = useState<number | null>(null);

  function lock() {
    adminPasscode.clear();
    setPasscode(null);
  }

  // A remembered passcode may have been changed on the server since.
  useEffect(() => {
    if (!passcode) return;
    api.checkPasscode(passcode).catch((e) => {
      if (e instanceof ApiError && e.status === 403) lock();
    });
  }, [passcode]);

  if (!passcode) return <PasscodeGate onUnlock={setPasscode} />;

  const title = tab === "quizzes" ? "Quiz Studio" : "Run a Game";
  const eyebrow = tab === "quizzes" ? "Manage" : "Live control";

  return (
    <div className="flex min-h-screen bg-brand-bg">
      <aside className="flex w-64 shrink-0 flex-col justify-between border-r border-brand-stroke-secondary bg-brand-card-bg p-5">
        <div>
          <div className="mb-8 px-1">
            <p className="font-serif text-xl font-semibold text-brand-text-primary">
              Fun Quiz <span className="text-brand-stroke-dark">✦</span>
            </p>
          </div>
          <nav className="flex flex-col gap-1">
            <NavItem active={tab === "quizzes"} onClick={() => setTab("quizzes")} icon={<BookOpen className="h-4 w-4" aria-hidden />}>
              Quizzes
            </NavItem>
            <NavItem active={tab === "run"} onClick={() => setTab("run")} icon={<PlayCircle className="h-4 w-4" aria-hidden />}>
              Run a Game
            </NavItem>
          </nav>
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-brand-stroke-secondary bg-brand-bg px-3 py-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-stroke/10 text-brand-stroke-dark">
              <UserRound className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-brand-text-primary">Quiz Master</p>
              <p className="truncate text-xs text-brand-text-secondary">admin</p>
            </div>
          </div>
          <button onClick={lock} className="btn-secondary flex items-center justify-center gap-2 px-4 py-2">
            <LockIcon className="h-4 w-4" aria-hidden /> Lock
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-8">
        <div className="mx-auto max-w-5xl space-y-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="label-eyebrow">{eyebrow}</p>
              <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-brand-text-primary">{title}</h1>
            </div>
            <p className="font-sans text-sm font-medium text-brand-text-secondary">{TODAY}</p>
          </div>

          {tab === "quizzes" && (
            <>
              {quizView.mode === "list" && (
                <QuizList
                  onNew={() => setQuizView({ mode: "new" })}
                  onEdit={(id) => setQuizView({ mode: "edit", id })}
                  onUse={(id) => { setPreselectedQuizId(id); setTab("run"); }}
                />
              )}
              {quizView.mode === "new" && (
                <QuizEditor onSaved={() => setQuizView({ mode: "list" })} onCancel={() => setQuizView({ mode: "list" })} />
              )}
              {quizView.mode === "edit" && (
                <QuizEditor
                  quizId={quizView.id}
                  onSaved={() => setQuizView({ mode: "list" })}
                  onCancel={() => setQuizView({ mode: "list" })}
                />
              )}
            </>
          )}

          {tab === "run" && <GameControl passcode={passcode} preselectedQuizId={preselectedQuizId} />}
        </div>
      </main>
    </div>
  );
}

function NavItem({
  active, onClick, icon, children,
}: { active: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={[
        "flex items-center gap-2 rounded-lg border-l-4 px-3 py-2 text-left font-sans font-semibold transition-colors",
        active
          ? "border-brand-stroke bg-brand-stroke/10 text-brand-text-primary [&_svg]:text-brand-stroke"
          : "border-transparent text-brand-text-secondary hover:bg-brand-header-bg hover:text-brand-text-primary",
      ].join(" ")}
    >
      {icon}
      {children}
    </button>
  );
}
