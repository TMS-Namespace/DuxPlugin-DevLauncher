// ProviderIdentity.test.js - Check stable provider identifiers.
// Rules: Test: a new provider identifier must be valid and differ from the ones already in use. Runs in plain node.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const providerIdentity = source("Helpers/Providers/ProviderIdentity.js");
const defaultConfiguration = source("Providers/VSCode/JS/VSCodeProperties.js").defaultConfiguration();
assert.equal(providerIdentity.valid(defaultConfiguration.id), true);
const newProviderId = providerIdentity.create([defaultConfiguration.id]);
assert.equal(providerIdentity.valid(newProviderId), true);
assert.notEqual(newProviderId, defaultConfiguration.id);
