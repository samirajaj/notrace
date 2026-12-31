import { createContext } from 'react';
export type Scope = {
  pkg?: string;
  thread?: string;
  parent?: number;
  settings?: boolean;
  name?: string;
};
export const MediaRoute = createContext<(scope: Scope) => void>(() => {});
