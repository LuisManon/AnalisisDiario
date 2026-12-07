export class StorageConflictError extends Error {
  constructor() { super("El archivo cambió en otra sesión; vuelve a leer antes de guardar."); this.name = "StorageConflictError"; }
}
export async function retryStorageConflict<T>(work: (attempt: number) => Promise<T>, attempts = 3): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { return await work(attempt); }
    catch (error) { if (!(error instanceof StorageConflictError) || attempt + 1 >= attempts) throw error; }
  }
}
