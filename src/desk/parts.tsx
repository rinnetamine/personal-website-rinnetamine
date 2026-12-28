import { useSyncExternalStore } from 'react';
import { get, subscribe, type DeskState } from './store';

export const useDesk = <T,>(pick: (state: DeskState) => T) => useSyncExternalStore(subscribe, () => pick(get()));
