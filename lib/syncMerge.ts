// Buluta gitmemiş (telefonda bekleyen) değer ile buluttaki değeri birleştirir. Saf fonksiyon: lib/store.ts kullanır.
type WithId = { id: string; endedAt?: string; startedAt?: string };
const isIdList = (v: unknown): v is WithId[] =>
  Array.isArray(v) && v.every((x) => !!x && typeof x === 'object' && typeof (x as WithId).id === 'string');

// Telefonda bekleyen değer ile buluttaki değer: kimlikli listelerde ikisinin birleşimi (aynı kimlikte telefondaki),
// başka her şeyde telefondaki değer.
export function mergeValues(key: string, local: unknown, remote: unknown): unknown {
  // Silinen antrenmanların kimlikleri: iki telefondaki silmeler birleşir.
  if (key === 'workouts:deleted' && Array.isArray(local) && Array.isArray(remote)) return [...new Set([...remote, ...local])];
  if (!isIdList(local) || !isIdList(remote)) return local;
  const byId = new Map<string, WithId>();
  for (const x of remote) byId.set(x.id, x);
  for (const x of local) byId.set(x.id, x);
  const list = [...byId.values()];
  const when = (x: WithId) => x.endedAt ?? x.startedAt;
  if (list.every((x) => typeof when(x) === 'string')) list.sort((a, b) => when(a)!.localeCompare(when(b)!));
  return key === 'workouts' ? list.slice(-500) : list;
}
