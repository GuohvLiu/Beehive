import type { Db, SqlValue } from "@beehive/core";

// D1 适配器：查询与写入各翻译成一次 D1 调用。
// 没有绑定参数时不生成 bind，省掉一次无意义的对象创建。
export function createD1Db(binding: D1Database): Db {
  const prepare = (sql: string, params: SqlValue[]): D1PreparedStatement => {
    const statement = binding.prepare(sql);
    return params.length > 0 ? statement.bind(...params) : statement;
  };

  return {
    async query<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
      const result = await prepare(sql, params).all<T>();
      return result.results ?? [];
    },

    async execute(sql: string, params: SqlValue[] = []): Promise<number> {
      const result = await prepare(sql, params).run();
      return result.meta.changes ?? 0;
    }
  };
}
