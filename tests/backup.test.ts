import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockWrite = vi.fn();
const mockRead = vi.fn();
const mockIsAvailable = vi.fn();
const mockShare = vi.fn();
const mockPick = vi.fn();

vi.mock('expo-file-system', () => ({
  cacheDirectory: 'file:///cache/',
  EncodingType: { UTF8: 'utf8' },
  writeAsStringAsync: (...args: unknown[]) => mockWrite(...args),
  readAsStringAsync: (...args: unknown[]) => mockRead(...args),
}));

vi.mock('expo-sharing', () => ({
  isAvailableAsync: () => mockIsAvailable(),
  shareAsync: (...args: unknown[]) => mockShare(...args),
}));

vi.mock('expo-document-picker', () => ({
  getDocumentAsync: (...args: unknown[]) => mockPick(...args),
}));

import { backupSummary, exportBackup, pickAndParseBackup, type FlowDayBackup } from '../src/utils/backup';
import { DEFAULT_SETTINGS } from '../src/constants/index';

const validBackup: FlowDayBackup = {
  app: 'FlowDay',
  version: '3.0.0',
  exportedAt: '2026-12-25T12:00:00.000Z',
  data: {
    templates: [],
    habits: [],
    habitLogs: [],
    tasks: [],
    objectives: {},
    journal: [],
    settings: DEFAULT_SETTINGS,
  },
};

describe('backup service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns canceled when document picker is dismissed', async () => {
    mockPick.mockResolvedValue({ canceled: true, assets: null });
    expect(await pickAndParseBackup()).toEqual({ ok: false, error: 'Cancelado' });
  });

  it('rejects malformed JSON and invalid backup shapes', async () => {
    mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///bad.json' }] });

    mockRead.mockResolvedValue('{not json');
    const badJson = await pickAndParseBackup();
    expect(badJson.ok).toBe(false);

    mockRead.mockResolvedValue(JSON.stringify({ app: 'OtherApp', version: '1.0.0', data: {} }));
    expect(await pickAndParseBackup()).toEqual({
      ok: false,
      error: 'El archivo no es un respaldo válido de FlowDay.',
    });

    mockRead.mockResolvedValue('null');
    expect(await pickAndParseBackup()).toEqual({
      ok: false,
      error: 'El archivo no es un respaldo válido de FlowDay.',
    });

    mockRead.mockResolvedValue(JSON.stringify({ app: 'FlowDay', version: '3.0.0', data: { templates: 'nope', habits: [] } }));
    expect(await pickAndParseBackup()).toEqual({
      ok: false,
      error: 'El respaldo está incompleto o corrupto.',
    });

    mockRead.mockResolvedValue(JSON.stringify({ app: 'FlowDay', version: '3.0.0', data: { templates: [], habits: [] } }));
    expect(await pickAndParseBackup()).toEqual({
      ok: false,
      error: 'El respaldo está incompleto o corrupto.',
    });
  });

  it('parses a valid FlowDay backup payload', async () => {
    mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///ok.json' }] });
    mockRead.mockResolvedValue(JSON.stringify(validBackup));
    expect(await pickAndParseBackup()).toEqual({ ok: true, backup: validBackup });
  });

  it('exports JSON and throws if sharing is unavailable', async () => {
    mockIsAvailable.mockResolvedValue(true);
    await exportBackup(validBackup);
    expect(mockWrite).toHaveBeenCalledTimes(1);
    expect(mockShare).toHaveBeenCalledTimes(1);

    mockIsAvailable.mockResolvedValue(false);
    await expect(exportBackup(validBackup)).rejects.toThrow(/no está disponible/);
  });

  it('formats backup summary counts', () => {
    const text = backupSummary(validBackup);
    expect(text).toContain('Plantillas: 0');
    expect(text).toContain('Hábitos: 0');
    expect(text).toContain('Tareas: 0');
  });
});
