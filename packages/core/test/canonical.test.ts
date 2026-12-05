import assert from "node:assert/strict";
import test from "node:test";

import { canonicalJson } from "../src/license/canonical.ts";

test("顶层 key 按字典序排列", () => {
  assert.equal(canonicalJson({ b: 1, a: 2 }), '{"a":2,"b":1}');
});

test("嵌套对象逐层排序", () => {
  const value = { outer: { z: 1, a: { y: 2, b: 3 } } };

  assert.equal(canonicalJson(value), '{"outer":{"a":{"b":3,"y":2},"z":1}}');
});

test("数组保持原有顺序", () => {
  assert.equal(canonicalJson({ list: [3, 1, 2] }), '{"list":[3,1,2]}');
});

test("数组里的对象同样排序，但元素位置不动", () => {
  const value = { list: [{ b: 1, a: 2 }, { d: 3, c: 4 }] };

  assert.equal(canonicalJson(value), '{"list":[{"a":2,"b":1},{"c":4,"d":3}]}');
});

test("标量原样输出", () => {
  assert.equal(canonicalJson({ s: "x", n: 0, t: true, f: false, e: null }), '{"e":null,"f":false,"n":0,"s":"x","t":true}');
});

test("key 插入顺序不同，字节相同", () => {
  const first = { id: "lic-1", project: "demo", customer: { name: "示例", note: "a" }, features: ["b", "a"] };
  const second = { features: ["b", "a"], customer: { note: "a", name: "示例" }, project: "demo", id: "lic-1" };

  assert.equal(canonicalJson(first), canonicalJson(second));
});

test("中文与转义字符按 JSON 规则编码", () => {
  assert.equal(canonicalJson({ name: '含"引号"与\\反斜杠' }), '{"name":"含\\"引号\\"与\\\\反斜杠"}');
});

test("空对象与空数组", () => {
  assert.equal(canonicalJson({}), "{}");
  assert.equal(canonicalJson([]), "[]");
});

test("undefined 字段被丢弃，与 JSON.stringify 一致", () => {
  assert.equal(canonicalJson({ a: 1, b: undefined }), '{"a":1}');
});
