export interface User {
  id: string;
  email: string;
  first: string;
  last: string;
  admin: boolean;
  active: boolean;
  zone: string;
  language: string;
  created: string;
  preferences: Prefs;
  templates: Record<string, string>;
  targets: Record<string, number>;
}
export interface Prefs {
  quiet_start: string;
  quiet_end: string;
  delay: number;
  disabled: string[];
  escalation: boolean;
}
export interface Item {
  id: string;
  title: string;
  shared: boolean;
  owner: string;
  status: string;
  details: Record<string, string>;
  updated: string;
  created: string;
  day: string;
  kind: string;
}
export interface Project extends Item {
  collaborators: string[];
  deadline: string;
  start: string;
}
