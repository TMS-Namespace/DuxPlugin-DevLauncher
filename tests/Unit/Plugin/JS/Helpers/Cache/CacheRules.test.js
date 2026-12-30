// CacheRules.test.js - Check that a cache is trimmed by evicting its oldest entries, in place.
// Rules: Test: eviction must remove the oldest keys first and change the given object in place. Runs in plain node.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const cacheRules = source("Helpers/Cache/CacheRules.js");
// A request to evict more entries than the cache holds, so every entry is removed.
const OVERSIZED_EVICTION_COUNT = 10;
// The value of the first entry that survives eviction, which is kept with its value unchanged.
const FIRST_KEPT_ENTRY_VALUE = 3;
// The value of the second entry that survives eviction, which is the newest entry in insertion order.
const SECOND_KEPT_ENTRY_VALUE = 4;

// The first keys in insertion order are removed, and the rest keep their values.
const cache = { a: 1, b: 2, c: FIRST_KEPT_ENTRY_VALUE, d: SECOND_KEPT_ENTRY_VALUE };
assert.equal(cacheRules.evictOldest(cache, 2), 2);
assert.deepEqual(Object.keys(cache), ["c", "d"]);
assert.equal(cache.c, FIRST_KEPT_ENTRY_VALUE);

// Nothing is removed when no excess is requested, and asking for more than exists removes what is there.
assert.equal(cacheRules.evictOldest(cache, 0), 0);
assert.equal(cacheRules.evictOldest(cache, OVERSIZED_EVICTION_COUNT), 2);
assert.deepEqual(Object.keys(cache), []);

// The object is changed in place, so a caller holding the same reference sees the trimmed cache.
const shared = { x: 1, y: 2 };
const alias = shared;
cacheRules.evictOldest(shared, 1);
assert.equal(alias, shared);
assert.deepEqual(Object.keys(alias), ["y"]);
