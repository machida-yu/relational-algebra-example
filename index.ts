import {
  Relation,
  select,
  project,
  join,
  leftOuterJoin,
  semiJoin,
  antiJoin,
} from "./relational";

/** ---------- デモ ---------- */
if (require.main === module) {
  type A = { id: number; name: string };
  type B = { personId: number; city: string };
  const Arel: Relation<A> = [
    { id: 1, name: "Alice" },
    { id: 2, name: "Bob" },
    { id: 3, name: "Cara" },
  ];
  const Brel: Relation<B> = [
    { personId: 1, city: "Tokyo" },
    { personId: 1, city: "Osaka" },
    { personId: 4, city: "Nagoya" },
  ];
  // σ: name が "A" で始まる
  const s1 = select(Arel, (r) => r.name.startsWith("A"));
  // π: id だけ
  const p1 = project(Arel, "id");
  // ⋈: id = personId
  const j1 = join(Arel, Brel, (r) => r.a_id === r.b_personId);
  // ⟕: Left Outer Join（id = personId）
  const lo1 = leftOuterJoin(Arel, Brel, (r) => r.a_id === r.b_personId);
  // ⟕ + さらに city = "Tokyo" に限定
  const loTokyo = leftOuterJoin(
    Arel,
    Brel,
    (r) => r.a_id === r.b_personId && r.b_city === "Tokyo",
  );
  // Semi / Anti
  const semi = semiJoin(Arel, Brel, (r) => r.a_id === r.b_personId);
  const anti = antiJoin(Arel, Brel, (r) => r.a_id === r.b_personId);
  console.log("--- select(name startsWith 'A')", s1);
  console.log("--- project(id)", p1);
  console.log("--- inner join (id = personId)", j1);
  console.log("--- left outer join (id = personId)", lo1);
  console.log("--- left outer join & city='Tokyo'", loTokyo);
  console.log("--- semi join (exists B)", semi);
  console.log("--- anti join (not exists B)", anti);
}
