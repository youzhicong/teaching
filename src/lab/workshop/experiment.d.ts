export interface Experiment {
  geometry: boolean;
  position: number;
  length: number;
  direction: 'diagonal' | 'horizontal' | 'oblique';
  slope: number;
  open: boolean;
  split: boolean;
  sphere: boolean;
  labels: boolean;
  left: { count: number; distance: number };
  right: { count: number; distance: number };
  arrows: boolean;
  yaw: number;
  pitch: number;
  zoom: number;
}

export interface Entry {
  id: number;
  name: string;
  text: string;
  reply: string;
  model?: Experiment;
  hint?: Experiment;
}
export interface Round {
  id: number;
  task: number;
  question: string;
  model: Experiment;
  entries: Entry[];
}
export interface Review {
  entry?: Entry;
  round: Round;
  model: Experiment;
}
