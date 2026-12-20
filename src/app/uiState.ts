import { createStore } from '@/lib/store';
import type { DetectInput } from '@/lib/types';

export const paletteOpen = createStore(false);

/** Input caught by global paste/drop, waiting for the user to pick a tool. */
export const smartInput = createStore<DetectInput | null>(null);
