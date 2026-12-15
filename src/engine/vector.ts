import { categoryIds } from '../data/categories';
import type { CategoryVector, CategoryWeights } from '../types';

export function emptyVector(): CategoryVector {
  return Object.fromEntries(categoryIds.map((id) => [id, 0])) as CategoryVector;
}

export function toVector(weights: CategoryWeights): CategoryVector {
  const v = emptyVector();
  for (const id of categoryIds) v[id] = weights[id] ?? 0;
  return v;
}

export function sum(v: CategoryVector): number {
  return categoryIds.reduce((acc, id) => acc + v[id], 0);
}

/** Scale so all values sum to 1 (zero vector stays zero). */
export function normalize(v: CategoryVector): CategoryVector {
  const total = sum(v);
  if (total === 0) return { ...v };
  const out = emptyVector();
  for (const id of categoryIds) out[id] = v[id] / total;
  return out;
}

export function dot(a: CategoryVector, b: CategoryVector): number {
  return categoryIds.reduce((acc, id) => acc + a[id] * b[id], 0);
}

export function magnitude(v: CategoryVector): number {
  return Math.sqrt(dot(v, v));
}

/** Cosine similarity in 0..1 (all weights are non-negative). */
export function cosine(a: CategoryVector, b: CategoryVector): number {
  const m = magnitude(a) * magnitude(b);
  return m === 0 ? 0 : dot(a, b) / m;
}
