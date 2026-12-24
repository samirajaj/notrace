import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export type CloudStatus = {
  origin: string;
  device: number;
  inbox?: boolean;
  pending: number;
  synced: number;
  problem: string;
};

export interface Spec extends TurboModule {
  state(): Promise<CloudStatus>;
  pair(
    origin: string,
    code: string,
    history: boolean,
    inbox: boolean,
  ): Promise<boolean>;
  disconnect(): Promise<boolean>;
  sync(): Promise<boolean>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('NativeCloud');
