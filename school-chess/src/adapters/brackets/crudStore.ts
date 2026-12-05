// A small in-memory implementation of brackets-model's CrudInterface. Ids count up from 0 in
// insertion order, which makes every rebuild of a bracket produce identical ids.
// The whole database is a plain JSON object, so it can be saved to localStorage as-is.
// SPDX-License-Identifier: GPL-3.0-or-later
import type { CrudInterface, Database, DataTypes, Id, OmitId, Table } from 'brackets-model';

export const emptyDatabase = (): Database => ({
  participant: [],
  stage: [],
  group: [],
  round: [],
  match: [],
  match_game: [],
});

const clone = <T>(v: T): T => structuredClone(v);
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const matches =
  <T>(filter: Partial<T>) =>
  (row: T): boolean => {
    for (const key of Object.keys(filter) as (keyof T)[]) if (row[key] !== filter[key]) return false;
    return true;
  };

export class CrudStore implements CrudInterface {
  constructor(public data: Database = emptyDatabase()) {}

  private rows<T extends Table>(table: T): DataTypes[T][] {
    return this.data[table] as DataTypes[T][];
  }

  private nextId(table: Table): number {
    const rows = this.data[table] as { id: Id }[];
    return rows.reduce((max, r) => Math.max(max, Number(r.id)), -1) + 1;
  }

  insert<T extends Table>(table: T, value: OmitId<DataTypes[T]>): Promise<Id>;
  insert<T extends Table>(table: T, values: OmitId<DataTypes[T]>[]): Promise<boolean>;
  async insert<T extends Table>(table: T, value: OmitId<DataTypes[T]> | OmitId<DataTypes[T]>[]): Promise<Id | boolean> {
    const rows = this.rows(table);
    if (Array.isArray(value)) {
      let id = this.nextId(table);
      for (const v of value) rows.push({ id: id++, ...clone(v) } as DataTypes[T]);
      return true;
    }
    const id = this.nextId(table);
    rows.push({ id, ...clone(value) } as DataTypes[T]);
    return id;
  }

  select<T extends Table>(table: T): Promise<Array<DataTypes[T]> | null>;
  select<T extends Table>(table: T, id: Id): Promise<DataTypes[T] | null>;
  select<T extends Table>(table: T, filter: Partial<DataTypes[T]>): Promise<Array<DataTypes[T]> | null>;
  async select<T extends Table>(
    table: T,
    arg?: Id | Partial<DataTypes[T]>,
  ): Promise<DataTypes[T] | Array<DataTypes[T]> | null> {
    const rows = this.rows(table);
    if (arg === undefined) return rows.map(clone);
    if (typeof arg === 'number' || typeof arg === 'string') {
      const found = rows.find((r) => r.id === arg);
      return found ? clone(found) : null;
    }
    return rows.filter(matches(arg)).map(clone);
  }

  update<T extends Table>(table: T, id: Id, value: DataTypes[T]): Promise<boolean>;
  update<T extends Table>(table: T, filter: Partial<DataTypes[T]>, value: Partial<DataTypes[T]>): Promise<boolean>;
  async update<T extends Table>(
    table: T,
    arg: Id | Partial<DataTypes[T]>,
    value: DataTypes[T] | Partial<DataTypes[T]>,
  ): Promise<boolean> {
    const rows = this.rows(table);
    if (typeof arg === 'number' || typeof arg === 'string') {
      const i = rows.findIndex((r) => r.id === arg);
      if (i === -1) return false;
      rows[i] = clone(value) as DataTypes[T];
      return true;
    }
    for (const row of rows.filter(matches(arg))) {
      const target = row as unknown as Record<string, unknown>;
      for (const [k, v] of Object.entries(value)) {
        const existing = target[k];
        // Opponent objects are merged one level deep, like brackets-memory-db does.
        target[k] = isObject(existing) && isObject(v) ? { ...existing, ...clone(v) } : clone(v);
      }
    }
    return true;
  }

  delete<T extends Table>(table: T): Promise<boolean>;
  delete<T extends Table>(table: T, filter: Partial<DataTypes[T]>): Promise<boolean>;
  async delete<T extends Table>(table: T, filter?: Partial<DataTypes[T]>): Promise<boolean> {
    if (!filter) {
      (this.data[table] as unknown[]) = [];
      return true;
    }
    const keep = this.rows(table).filter((r) => !matches(filter)(r));
    (this.data[table] as unknown[]) = keep;
    return true;
  }
}
