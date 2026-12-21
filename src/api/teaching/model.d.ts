export type Subject =
  '化学' | '历史' | '政治' | '数学' | '物理' | '生物' | '语文';
export type Stage = '初中' | '高中';

export interface Lesson {
  book: string;
  lessonId: number | string;
  published: boolean;
  scene: string;
  stage: Stage;
  subject: Subject;
  summary: string;
  title: string;
}

export type LessonForm = Pick<
  Lesson,
  'book' | 'lessonId' | 'published' | 'summary' | 'title'
>;
