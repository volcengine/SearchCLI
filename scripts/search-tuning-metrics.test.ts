// Copyright (c) 2026 ByteDance Ltd. and/or its affiliates
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict';
import { chooseRecommendedStrategy, computeStrategyMetrics } from '../src/core/search-tuning/metrics';
import type { JudgeLabel } from '../src/core/search-tuning/types';

function label(id: string, grade: number): JudgeLabel {
  return {
    cache_key: id,
    dataset_id: 'dataset',
    query_hash: 'query',
    item_id: id,
    item_view_hash: id,
    judge_profile_hash: 'judge',
    query_text: 'shirt',
    item_view: { item_id: id, display_fields: {} },
    grade,
    created_at: '2026-01-01T00:00:00Z'
  };
}

function score(strategyId: string, ids: string[]) {
  return computeStrategyMetrics({
    strategyId,
    labels: [label('a', 3), label('b', 2)],
    rankings: [{
      strategyId,
      queryId: 'q1',
      queryHash: 'query',
      queryText: 'shirt',
      latencyMs: 1,
      totalItems: ids.length,
      items: ids.map(id => ({ id, displayFields: {} }))
    }]
  });
}

const repeated = score('repeated', ['a', 'a', 'b']);
const distinct = score('distinct', ['a', 'b']);
assert.equal(chooseRecommendedStrategy([repeated, distinct]), 'distinct');
assert.equal(distinct.averageNdcgAt20, 1);

// The second 'a' still occupies a slot, so 'b' earns the rank-three discount.
const expectedNdcg = (7 + 3 / 2) / (7 + 3 / Math.log2(3));
assert.equal(repeated.averageNdcgAt10, expectedNdcg);
assert.equal(repeated.averageNdcgAt20, expectedNdcg);
assert.equal(repeated.averagePrecisionAt10, 2 / 3);
assert.equal(repeated.averageMrrAt10, 1);

const cutoff = score('cutoff', [...Array(10).fill('a'), 'b']);
assert.equal(cutoff.averagePrecisionAt10, 1 / 10);
assert.equal(cutoff.averageNdcgAt10, 7 / (7 + 3 / Math.log2(3)));
assert.ok(cutoff.averageNdcgAt20 > cutoff.averageNdcgAt10);
assert.ok(cutoff.averageNdcgAt20 < 1);
