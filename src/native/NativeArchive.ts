import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export type Source = {
  retention?: string;
  packageName: string;
  label: string;
  enabled: number;
};
export type Status = {
  incoming?: number;
  mediaRevision?: number;
  granted: boolean;
  backgroundRestricted?: boolean;
  lastSaved?: number;
  connected: boolean;
  failed: boolean;
  revision: number;
};
export type Config = {
  byApp?: boolean;
  autoRead?: boolean;
  theme: string;
  categories?: boolean;
  expireCodes?: boolean;
  appLock?: boolean;
  privateMode?: boolean;
  density?: string;
  textSize?: string;
  language: string;
  onboarded: boolean;
  retention: number;
  version: string;
  sources: Source[];
};
export type Thread = {
  appIcon?: string | null;
  largeIcon?: string | null;
  smallIcon?: string | null;
  isGroup?: number;
  unread?: number;
  portrait?: string | null;
  sender?: string | null;
  alert?: number;
  firstUnread?: number | null;
  firstTime?: number;
  kind: string;
  packageName: string;
  thread: string;
  label: string;
  name: string;
  preview: string | null;
  total: number;
  lastTime: number;
  pinned: number;
  excluded: number;
};
export type Folder = { id: number; name: string; total: number };
export type ItemKey = { id: number; ordinal: number };
export type Options = {
  folder: number;
  thread: string;
  sender: string;
  content: string;
  sort: string;
  score: number;
};
export type Entry = {
  hasMedia?: number;
  appIcon?: string | null;
  largeIcon?: string | null;
  smallIcon?: string | null;
  isGroup?: number;
  unread?: number;
  portrait?: string | null;
  mime?: string | null;
  kind?: string;
  score?: number;
  matches?: number;
  id: number;
  ordinal: number;
  conversation: string | null;
  sender: string | null;
  messageBody: string | null;
  packageName: string;
  label: string;
  posted: number;
  favorite: number;
  title: string | null;
  body: string | null;
};
export type Chat = {
  unread: number;
  portrait?: string | null;
  mime?: string | null;
  starred: number;
  sender: string | null;
  body: string | null;
  sent: number;
  captured: number;
};
export type Detail = {
  appIcon?: string | null;
  largeIcon?: string | null;
  smallIcon?: string | null;
  isGroup?: number;
  unread?: number;
  portrait?: string | null;
  metadata?: string | null;
  id: number;
  packageName: string;
  label: string;
  posted: number;
  favorite: number;
  title: string | null;
  body: string | null;
  notificationId: number;
  tag: string | null;
  captured: number;
  updated: number;
  systemKey: string;
  channel: string | null;
  category: string | null;
  conversation: string | null;
  expanded: string | null;
  subtext: string | null;
  summary: string | null;
  flags: number;
  groupKey: string | null;
  picture: string | null;
  mediaCount?: number;
  messages: Chat[];
};
export type Counts = {
  total: number;
  bytes: number;
  threads: number;
  messages: number;
  unread: number;
  mediaCount: number;
  icons: number;
  iconBytes: number;
  databaseBytes: number;
  mediaBytes: number;
  freeBytes: number;
  apps: {
    packageName: string;
    label: string;
    total: number;
    appIcon?: string | null;
    unread: number;
  }[];
  days: { day: string; total: number }[];
};

export interface Spec extends TurboModule {
  appLock(enable: boolean): Promise<boolean>;
  resetExclusions(): Promise<boolean>;
  folders(): Promise<Folder[]>;
  createFolder(name: string): Promise<number>;
  deleteFolder(id: number): Promise<boolean>;
  assignFolder(
    id: number,
    items: ItemKey[],
    include: boolean,
  ): Promise<boolean>;
  saveMessage(id: number, ordinal: number, saved: boolean): Promise<boolean>;
  pickDate(initial: number): Promise<number | null>;
  status(): Promise<Status>;
  openSettings(): Promise<boolean>;
  openAppInfo(): Promise<boolean>;
  reconnect(): Promise<boolean>;
  config(): Promise<Config>;
  installed(): Promise<Source[]>;
  icon(packageName: string): Promise<string>;
  monitor(packageName: string, enabled: boolean): Promise<boolean>;
  preference(key: string, value: string): Promise<boolean>;
  page(
    query: string,
    source: string,
    favorites: boolean,
    start: number,
    end: number,
    before: number,
    beforeId: number,
    beforeOrdinal: number,
    options: Options,
  ): Promise<Entry[]>;
  threads(
    source: string,
    query: string,
    offset: number,
    filter: string,
  ): Promise<Thread[]>;
  threadFor(id: number): Promise<Thread>;
  thumbnail(key: string): Promise<string>;
  mark(items: ItemKey[], read: boolean): Promise<boolean>;
  readThread(pkg: string, thread: string): Promise<boolean>;
  threadOption(
    pkg: string,
    thread: string,
    field: string,
    value: boolean,
  ): Promise<boolean>;
  detail(id: number, ordinal: number): Promise<Detail>;
  star(id: number, favorite: boolean): Promise<boolean>;
  remove(id: number): Promise<boolean>;
  clear(): Promise<boolean>;
  copyText(value: string): Promise<boolean>;
  stats(): Promise<Counts>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('NativeArchive');
