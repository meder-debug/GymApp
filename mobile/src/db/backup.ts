import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { changed, db, TABLES } from './db';
import { todayISO } from './workouts';

type Backup = { app: 'elan'; format: 1; exportedAt: string; tables: Record<string, Record<string, unknown>[]> };

/** Writes every table to a JSON file and opens the share sheet (save to Drive, Files, email...). */
export async function exportBackup(title: string) {
  const tables: Backup['tables'] = {};
  for (const t of TABLES) tables[t] = db.getAllSync<Record<string, unknown>>(`SELECT * FROM ${t}`);
  const data: Backup = { app: 'elan', format: 1, exportedAt: new Date().toISOString(), tables };
  const file = new File(Paths.cache, `elan-backup-${todayISO()}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(data));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: title });
}

export type ImportResult = 'ok' | 'cancelled' | 'invalid';

/** Lets the user pick a backup file, then replaces all data with it. */
export async function pickBackup(): Promise<{ result: ImportResult; data?: Backup; workouts?: number }> {
  const pick = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (pick.canceled) return { result: 'cancelled' };
  try {
    const data = JSON.parse(await new File(pick.assets[0].uri).text()) as Backup;
    if (data.app !== 'elan' || data.format !== 1 || typeof data.tables !== 'object') return { result: 'invalid' };
    const workouts = (data.tables.workouts ?? []).filter((w) => w.status === 'done').length;
    return { result: 'ok', data, workouts };
  } catch {
    return { result: 'invalid' };
  }
}

export function restoreBackup(data: Backup) {
  db.withTransactionSync(() => {
    // Children first, so the foreign keys never point at nothing.
    for (const t of [...TABLES].reverse()) db.runSync(`DELETE FROM ${t}`);
    for (const t of TABLES) {
      for (const row of data.tables[t] ?? []) {
        const cols = Object.keys(row);
        if (!cols.length || cols.some((c) => !/^[a-z_]+$/.test(c))) continue;
        db.runSync(
          `INSERT INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          cols.map((c) => row[c] as string | number | null),
        );
      }
    }
  });
  changed();
}

export function resetAll() {
  db.withTransactionSync(() => {
    for (const t of [...TABLES].reverse()) db.runSync(`DELETE FROM ${t}`);
  });
  changed();
}
