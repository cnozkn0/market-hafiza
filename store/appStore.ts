import { create } from 'zustand';

import type { EditableReceiptDraft } from '@/types';

type AppState = {
  isReady: boolean;
  onboardingComplete: boolean;
  dataVersion: number;
  draft: EditableReceiptDraft | null;
  setReady: (ready: boolean) => void;
  setOnboardingComplete: (complete: boolean) => void;
  bumpDataVersion: () => void;
  setDraft: (draft: EditableReceiptDraft | null) => void;
};

export const useAppStore = create<AppState>((set) => ({
  isReady: false,
  onboardingComplete: false,
  dataVersion: 0,
  draft: null,
  setReady: (ready) => set({ isReady: ready }),
  setOnboardingComplete: (complete) => set({ onboardingComplete: complete }),
  bumpDataVersion: () => set((state) => ({ dataVersion: state.dataVersion + 1 })),
  setDraft: (draft) => set({ draft }),
}));
