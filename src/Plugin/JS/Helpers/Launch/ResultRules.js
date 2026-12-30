// ResultRules.js - Validate the number of launcher results shown after searching.
// Rules: Only the counts listed in Constants.resultLimitOptions are accepted; any other saved value gives the default.
.pragma library
.import "../Constants.js" as Constants

// Accept only the result counts offered by the settings dropdown.

function valid(value) {
    const text = String(value === undefined || value === null ? "" : value).trim();
    return /^\d+$/.test(text) && Constants.resultLimitOptions.includes(Number(text));
}

// Use the configured count, or the default when no valid count was saved.
function limit(value) {
    return valid(value) ? Number(value) : Constants.defaultResultsLimit;
}
