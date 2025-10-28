// 行（タプル）は「列名→型」のレコード
export type Relation<T extends object> = ReadonlyArray<Readonly<T>>;
export type Predicate<T> = (row: T) => boolean;
type StringKeyOf<T> = Extract<keyof T, string>;
// 接頭辞付きのキーへ写像
export type PrefixKeys<T extends object, P extends string> = {
  [K in keyof T as `${P}_${Extract<K, string>}`]: T[K];
};
// 直積後のスキーマ（a_*, b_* で衝突回避）
export type MergeAB<A extends object, B extends object> = PrefixKeys<A, "a"> &
  PrefixKeys<B, "b">;
// 属性レベルの NULL 化（totalization 用）
export type Nullable<T> = T | null;
export type WithNulls<T extends object> = {
  [K in keyof T]: Nullable<T[K]>;
};
// Left Outer Join の結果スキーマ
// （マッチ時は非NULL、非マッチ時は b_* が NULL。型的には b_* を Nullable にして包含）
export type LeftOuterAB<A extends object, B extends object> = PrefixKeys<
  A,
  "a"
> &
  WithNulls<PrefixKeys<B, "b">>;
/** ---------- ランタイム補助 ---------- */
function prefixObject<T extends object, P extends string>(
  row: T,
  prefix: P,
): PrefixKeys<T, P> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[`${prefix}_${k}`] = v;
  }
  return out as PrefixKeys<T, P>;
}
function pick<T extends object, K extends keyof T>(
  row: T,
  keys: readonly K[],
): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const k of keys) (out as any)[k] = row[k];
  return out;
}
/** ---------- 基本演算（関係代数） ---------- */
// σ: Selection（Option なし。空集合は []）
export function select<T extends object>(
  rel: Relation<T>,
  pred: Predicate<T>,
): Relation<T> {
  return rel.filter(pred);
}
// π: Projection（列のサブセット）
export function project<T extends object, K extends keyof T>(
  rel: Relation<T>,
  ...keys: readonly K[]
): Relation<Pick<T, K>> {
  return rel.map((row) => pick(row, keys));
}
// ×: Product（直積）
export function product<A extends object, B extends object>(
  a: Relation<A>,
  b: Relation<B>,
): Relation<MergeAB<A, B>> {
  const out: MergeAB<A, B>[] = [];
  for (const ra of a)
    for (const rb of b) {
      out.push({
        ...prefixObject(ra, "a"),
        ...prefixObject(rb, "b"),
      });
    }
  return out;
}
// ⋈: Inner Join = Product + Selection
export function join<A extends object, B extends object>(
  a: Relation<A>,
  b: Relation<B>,
  pred: Predicate<MergeAB<A, B>>,
): Relation<MergeAB<A, B>> {
  return select(product(a, b), pred);
}
// ⟕: Left Outer Join（属性レベル totalization）
// b が空でスキーマが得られない場合に備えて bKeys を任意で受け取る
export function leftOuterJoin<A extends object, B extends object>(
  a: Relation[A],
  b: Relation[B],
  pred: Predicate<MergeAB<A, B>>,
  bKeys?: readonly StringKeyOf<B>[],
): Relation<LeftOuterAB<A, B>> {
  const out: LeftOuterAB<A, B>[] = [];
  // 右側スキーマ（b が空でも手動指定可）
  const rightKeys: readonly string[] =
    bKeys?.slice() ?? (b[0] ? Object.keys(b[0]) : []);
  for (const ra of a) {
    const aPref = prefixObject(ra, "a");
    let matched = false;
    for (const rb of b) {
      const merged = {
        ...aPref,
        ...prefixObject(rb, "b"),
      } as MergeAB<A, B>;
      if (pred(merged)) {
        out.push(merged as unknown as LeftOuterAB<A, B>); // b_* は非NULL（OK）
        matched = true;
      }
    }
    if (!matched) {
      // 右側属性を NULL で totalization
      const rightNulls: Record<string, null> = {};
      for (const k of rightKeys) {
        rightNulls[`b_${k}`] = null;
      }
      out.push({
        ...aPref,
        ...rightNulls,
      } as LeftOuterAB<A, B>);
    }
  }
  return out;
}
/** ---------- おまけ：Semi/Ani Join（便利関数） ---------- */
// Semi Join: a のうち条件を満たす相手が存在する行だけ（a のスキーマのまま）
export function semiJoin<A extends object, B extends object>(
  a: Relation<A>,
  b: Relation<B>,
  pred: Predicate<MergeAB<A, B>>,
): Relation<A> {
  const out: A[] = [];
  for (const ra of a) {
    const aPref = prefixObject(ra, "a");
    let exists = false;
    for (const rb of b) {
      const merged = { ...aPref, ...prefixObject(rb, "b") } as MergeAB<A, B>;
      if (pred(merged)) {
        exists = true;
        break;
      }
    }
    if (exists) out.push(ra);
  }
  return out;
}
// Anti Join: a のうち条件を満たす相手が存在しない行だけ
export function antiJoin<A extends object, B extends object>(
  a: Relation<A>,
  b: Relation<B>,
  pred: Predicate<MergeAB<A, B>>,
): Relation<A> {
  const out: A[] = [];
  for (const ra of a) {
    const aPref = prefixObject(ra, "a");
    let exists = false;
    for (const rb of b) {
      const merged = { ...aPref, ...prefixObject(rb, "b") } as MergeAB<A, B>;
      if (pred(merged)) {
        exists = true;
        break;
      }
    }
    if (!exists) out.push(ra);
  }
  return out;
}
