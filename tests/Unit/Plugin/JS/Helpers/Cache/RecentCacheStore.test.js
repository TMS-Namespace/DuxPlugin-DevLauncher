// RecentCacheStore.test.js - Check that a new recent-item GUID is valid and unused, and is found without listing the whole cache.
// Rules: Runs in plain node. Listing every key of the cache for each new entry made a large first scan grow quadratically,
// so this test counts key listings instead of timing them, which keeps it deterministic.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const store = source("Helpers/Cache/RecentCacheStore.js");
const identity = source("Helpers/Providers/ProviderIdentity.js");

// The number of entries the cache already holds before the new GUIDs are made, each under its own GUID.
const EXISTING_ENTRY_COUNT = 1000;
// The number of new GUIDs made in a row to check that their cost stays the same.
const ADDED_ENTRY_COUNT = 200;

// A cache that already holds 1000 entries, each under its own GUID.
const cache = {};
for (let index = 0; index < EXISTING_ENTRY_COUNT; index++) cache[identity.create([])] = { id: "existing" };

// Wrap the cache so every key listing is counted. Lookups by GUID do not list keys, so they are not counted.
let listings = 0;
const counted = new Proxy(cache, {
    ownKeys(target) {
        listings += 1;
        return Reflect.ownKeys(target);
    }
});

// A new GUID is a valid version 4 GUID that no entry uses, and it is found without listing the cache's keys.
const id = store.newId(counted);
assert.equal(identity.valid(id), true, "the new GUID is not in the version 4 format");
assert.equal(cache[id], undefined, "the new GUID is already used by an entry");
assert.equal(listings, 0, "a new GUID listed every key of the cache");

// Many new GUIDs in a row keep the same cost: none of them lists the cache either.
for (let index = 0; index < ADDED_ENTRY_COUNT; index++) {
    const more = store.newId(counted);
    cache[more] = { id: more };
}
assert.equal(listings, 0, "adding entries listed every key of the cache");
