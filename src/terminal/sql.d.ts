declare module 'sql.js' {
  interface Database { run(sql: string, values?: unknown[]): void; exec(sql: string): { values: (string | number | null)[][] }[]; close(): void }
  export interface Sql { Database: new () => Database }
  export default function init(options: { locateFile: () => string }): Promise<Sql>;
}
declare module '*.wasm?url' {
  const url: string;
  export default url;
}
