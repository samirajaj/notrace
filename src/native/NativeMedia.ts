import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export type MediaItem = {
  id: number;
  name: string;
  kind: string;
  mime: string;
  source: string;
  bytes: number;
  created: number;
  starred: number;
  pkg: string;
  notification: number | null;
  chat: string | null;
};
export type MediaState = {
  used: number;
  perFile: number;
  capacity: number;
  days: number;
  protect: number;
  rules: Array<{ pkg: string; kind: string }>;
  folders: Array<{ pkg: string; tree: string; available: boolean }>;
  usage: Array<{ pkg: string; kind: string; bytes: number; total: number }>;
  access: Array<string>;
  failed: boolean;
};
export type MediaFilter = {
  query: string;
  pkg: string;
  kind: string;
  days: number;
  thread: string;
  parent: number;
  favorite: boolean;
  unlinked: boolean;
  before: number;
};
export type Candidate = {
  id: number;
  label: string;
  title: string;
  updated: number;
};
export type ImportResult = {
  saved: number;
  skipped: number;
  failed: number;
  limited?: number;
  cancelled?: boolean;
};

export interface Spec extends TurboModule {
  state(): Promise<MediaState>;
  page(filter: MediaFilter): Promise<Array<MediaItem>>;
  rule(pkg: string, kind: string, on: boolean): Promise<boolean>;
  limits(
    perFile: number,
    capacity: number,
    days: number,
    protect: boolean,
  ): Promise<boolean>;
  folder(pkg: string): Promise<boolean>;
  forget(tree: string): Promise<boolean>;
  scan(): Promise<ImportResult>;
  pick(): Promise<ImportResult>;
  receive(token: number, accept: boolean): Promise<ImportResult>;
  image(id: number, large: boolean): Promise<string>;
  play(id: number): Promise<boolean>;
  exportFiles(id: number): Promise<boolean>;
  remove(id: number): Promise<boolean>;
  favorite(id: number, on: boolean): Promise<boolean>;
  candidates(id: number, query: string): Promise<Array<Candidate>>;
  link(id: number, parent: number): Promise<boolean>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('NativeMedia');
