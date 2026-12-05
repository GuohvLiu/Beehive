// 运行时无关的数据库端口。适配器负责把这段契约翻译成具体驱动的调用，
// 仓储层只认这里，不认识 D1 也不认识 sqlite。
export type SqlValue = string | number | null;

export interface Db {
  // 读取：始终返回数组，没有命中就是空数组，调用方不用判 undefined
  query<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  // 写入：返回受影响行数，用来判断到底改没改到东西
  execute(sql: string, params?: SqlValue[]): Promise<number>;
}
