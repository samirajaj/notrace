import { createContext } from 'react';
export type Scope = {
  pkg?: string;
  thread?: string;
  parent?: number;
  name?: string;
};
export const MediaRoute = createContext<(scope: Scope) => void>(() => {});
