import { createContext, useContext } from 'react';
import { appearance } from '../theme/theme';
export const Theme = createContext(appearance('system', 'en', null));
export const useTheme = () => useContext(Theme);
