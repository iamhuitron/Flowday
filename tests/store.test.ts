import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

import { useStore } from '../src/store/index';
import { DEFAULT_SETTINGS } from '../src/constants/index';

function dayOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

describe('useStore', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
    });
    useStore.getState().resetStore();
  });

  it('adds, toggles, computes streaks, and cascades habit deletion', () => {
    const store = useStore.getState();
    store.addHabit({
      id: 'h-test',
      name: 'Leer',
      icon: 'L',
      color: '#4ade80',
      targetDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      createdAt: dayOffset(5),
    });

    useStore.getState().toggleHabitLog('h-test', dayOffset(1));
    useStore.getState().toggleHabitLog('h-test', dayOffset(0));
    expect(useStore.getState().getStreakForHabit('h-test')).toBe(2);

    useStore.getState().deleteHabit('h-test');
    expect(useStore.getState().habits.find((h) => h.id === 'h-test')).toBeUndefined();
    expect(useStore.getState().habitLogs.filter((l) => l.habitId === 'h-test')).toEqual([]);
  });

  it('updates global streak on consecutive active days only once per day', () => {
    useStore.setState({ lastActiveDay: dayOffset(1), streak: 4 });
    useStore.getState().recordActivity();
    expect(useStore.getState().streak).toBe(5);
    useStore.getState().recordActivity();
    expect(useStore.getState().streak).toBe(5);

    useStore.setState({ lastActiveDay: dayOffset(5), streak: 5 });
    useStore.getState().recordActivity();
    expect(useStore.getState().streak).toBe(1);
  });

  it('imports partial backups while merging default settings', () => {
    useStore.getState().importData({
      objectives: { o1: true, o2: true },
      settings: { ...DEFAULT_SETTINGS, userName: 'Miguel' },
    });
    expect(useStore.getState().settings.userName).toBe('Miguel');
    expect(useStore.getState().getGlobalProgress()).toBe(Math.round((2 / 38) * 100));
  });
});
