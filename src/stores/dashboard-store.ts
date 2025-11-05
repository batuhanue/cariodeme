import { create } from 'zustand';

type DashboardState = {
  isPendingModalOpen: boolean;
  setPendingModalOpen: (isOpen: boolean) => void;
};

export const useDashboardStore = create<DashboardState>((set) => ({
  isPendingModalOpen: false,
  setPendingModalOpen: (isOpen) => set({ isPendingModalOpen: isOpen }),
}));
