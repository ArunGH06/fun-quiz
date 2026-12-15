export interface OptionIn { text: string; is_correct: boolean; }
export interface QuestionIn { text: string; time_limit_s?: number | null; points_max?: number | null; options: OptionIn[]; }
export interface QuizIn { title: string; description?: string | null; default_time_limit_s: number; default_points_max: number; questions: QuestionIn[]; }
export interface QuizSummary { id: number; title: string; description: string | null; question_count: number; }
export interface OptionOut extends OptionIn { id: number; order_index: number; }
export interface QuestionOut { id: number; text: string; time_limit_s: number | null; points_max: number | null; order_index: number; options: OptionOut[]; }
export interface QuizOut { id: number; title: string; description: string | null; default_time_limit_s: number; default_points_max: number; questions: QuestionOut[]; }
