// AgeFilterRules.test.js - Check shared effective dates, cutoff, and labels.
// Rules: Test: age dates, cutoffs and labels must follow calendar units, with invalid filters replaced by defaults. Times are passed in as fixed values.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const ageFilter = source("Helpers/Settings/AgeFilterRules.js");

// The number of milliseconds in one hour.
const MILLISECONDS_PER_HOUR = 3600000;
// The number of milliseconds in one day.
const MILLISECONDS_PER_DAY = 86400000;
// The number of days in one week.
const DAYS_PER_WEEK = 7;
// The fixed current time, in milliseconds, that the first age fixtures are measured from.
const FIXED_NOW_MILLISECONDS = 10000000;
// The fixed current time, in milliseconds, that the second age fixture is measured from. It is far later than the first.
const LATER_FIXED_NOW_MILLISECONDS = 10000000000;
// The age value the plugin falls back to when a filter value is missing or invalid.
const DEFAULT_AGE_VALUE = 3;
// The age in months that the month cutoff fixtures use.
const CUTOFF_MONTH_VALUE = 3;
// The age in days that the day cutoff fixture uses.
const CUTOFF_DAY_VALUE = 5;
// The year of the calendar fixtures' current date.
const FIXTURE_YEAR = 2026;
// The zero-based month index of the fixed current date, which is May.
const MAY_MONTH_INDEX = 4;
// The day of the month of the fixed current date.
const FIXTURE_NOW_DAY = 31;
// The UTC hour that every calendar fixture date is set to.
const NOON_HOUR = 12;
// The zero-based month index of February, the month that the three month cutoff falls in.
const FEBRUARY_MONTH_INDEX = 1;
// The last day of February 2026, which the three month cutoff from May 31 is clamped to.
const FEBRUARY_CUTOFF_DAY = 28;
// The day just before the February cutoff, which is still older than the cutoff.
const DAY_BEFORE_FEBRUARY_CUTOFF = 27;
// The zero-based month index of August, which the calendar fixture labels as two months old.
const AUGUST_MONTH_INDEX = 7;
// The day of August that the calendar fixture labels as two months old.
const TWO_MONTHS_AGO_DAY = 18;
// The zero-based month index of October.
const OCTOBER_MONTH_INDEX = 9;
// The day of October that the calendar fixture labels as one month old.
const ONE_MONTH_AGO_DAY = 17;
// The day of October that the calendar fixture labels as four weeks old.
const FOUR_WEEKS_AGO_DAY = 18;
// The zero-based month index of November, which is the month of the calendar fixtures' current date.
const NOVEMBER_MONTH_INDEX = 10;
// The day of November that is the calendar fixtures' current date.
const CALENDAR_NOW_DAY = 17;

assert.equal(ageFilter.itemAge({}, FIXED_NOW_MILLISECONDS).label, "");
assert.equal(
    ageFilter.itemAge({ modifiedAt: FIXED_NOW_MILLISECONDS - 2 * MILLISECONDS_PER_HOUR }, FIXED_NOW_MILLISECONDS).label,
    "2h ago"
);
assert.equal(
    ageFilter.itemAge(
        { modifiedAt: LATER_FIXED_NOW_MILLISECONDS - 2 * DAYS_PER_WEEK * MILLISECONDS_PER_DAY },
        LATER_FIXED_NOW_MILLISECONDS
    ).label,
    "2w ago"
);
const ageUnits = source("Contracts/Values/AgeUnit.js");
assert.deepEqual(Array.from(ageUnits.values), ["days", "weeks", "months", "years"]);
assert.deepEqual({ ...ageFilter.normalize(null) }, { value: DEFAULT_AGE_VALUE, unit: "months" });
assert.deepEqual(
    { ...ageFilter.normalize({ value: null, unit: "bogus" }) },
    { value: DEFAULT_AGE_VALUE, unit: "months" }
);
assert.deepEqual({ ...ageFilter.normalize({ value: "2", unit: "weeks" }) }, { value: 2, unit: "weeks" });
assert.deepEqual({ ...ageFilter.normalize({ value: 0, unit: "weeks" }) }, { value: DEFAULT_AGE_VALUE, unit: "weeks" });
const now = Date.UTC(FIXTURE_YEAR, MAY_MONTH_INDEX, FIXTURE_NOW_DAY, NOON_HOUR);
assert.equal(
    ageFilter.cutoff({ value: CUTOFF_MONTH_VALUE, unit: "months" }, now),
    Date.UTC(FIXTURE_YEAR, FEBRUARY_MONTH_INDEX, FEBRUARY_CUTOFF_DAY, NOON_HOUR)
);
assert.equal(
    ageFilter.cutoff({ value: 1, unit: "years" }, now),
    Date.UTC(FIXTURE_YEAR - 1, MAY_MONTH_INDEX, FIXTURE_NOW_DAY, NOON_HOUR)
);
assert.equal(ageFilter.cutoff({ value: 2, unit: "weeks" }, now), now - 2 * DAYS_PER_WEEK * MILLISECONDS_PER_DAY);
assert.equal(
    ageFilter.cutoff({ value: CUTOFF_DAY_VALUE, unit: "days" }, now),
    now - CUTOFF_DAY_VALUE * MILLISECONDS_PER_DAY
);
assert.equal(ageFilter.cutoff({ value: 0, unit: "days" }, now), now - DEFAULT_AGE_VALUE * MILLISECONDS_PER_DAY);
assert.equal(
    ageFilter.olderThan(
        Date.UTC(FIXTURE_YEAR, FEBRUARY_MONTH_INDEX, DAY_BEFORE_FEBRUARY_CUTOFF, NOON_HOUR),
        ageFilter.cutoff({ value: CUTOFF_MONTH_VALUE, unit: "months" }, now)
    ),
    true
);
assert.equal(
    ageFilter.olderThan(
        Date.UTC(FIXTURE_YEAR, FEBRUARY_MONTH_INDEX, FEBRUARY_CUTOFF_DAY, NOON_HOUR),
        ageFilter.cutoff({ value: CUTOFF_MONTH_VALUE, unit: "months" }, now)
    ),
    false
);
assert.equal(ageFilter.olderThan(0, now), false);
assert.equal(
    ageFilter.itemAge({ modifiedAt: now, openedAt: now - DAYS_PER_WEEK * MILLISECONDS_PER_DAY }, now).date,
    now - DAYS_PER_WEEK * MILLISECONDS_PER_DAY
);
assert.equal(
    ageFilter.itemAge({ modifiedAt: now - DAYS_PER_WEEK * MILLISECONDS_PER_DAY, openedAt: now }, now).date,
    now - DAYS_PER_WEEK * MILLISECONDS_PER_DAY
);
assert.equal(ageFilter.itemAge({ modifiedAt: 0, openedAt: now }, now).date, now);
assert.equal(ageFilter.itemAge({ modifiedAt: now, openedAt: 0 }, now).date, now);
assert.equal(ageFilter.itemAge({ modifiedAt: 0, openedAt: 0 }, now).date, 0);
assert.deepEqual(
    {
        ...ageFilter.itemAge(
            { modifiedAt: now - DAYS_PER_WEEK * MILLISECONDS_PER_DAY, openedAt: now, launchedAt: now },
            now
        )
    },
    { date: now, label: "just now" }
);
const calendarNow = Date.UTC(FIXTURE_YEAR, NOVEMBER_MONTH_INDEX, CALENDAR_NOW_DAY, NOON_HOUR);
const calendarLimit = ageFilter.cutoff({ value: CUTOFF_MONTH_VALUE, unit: "months" }, calendarNow);
assert.equal(ageFilter.olderThan(calendarLimit, calendarLimit), false);
assert.equal(ageFilter.itemAge({ modifiedAt: calendarLimit }, calendarNow).label, "3mo ago");
assert.equal(
    ageFilter.itemAge(
        { modifiedAt: Date.UTC(FIXTURE_YEAR, AUGUST_MONTH_INDEX, TWO_MONTHS_AGO_DAY, NOON_HOUR) },
        calendarNow
    ).label,
    "2mo ago"
);
assert.equal(
    ageFilter.itemAge(
        { modifiedAt: Date.UTC(FIXTURE_YEAR, OCTOBER_MONTH_INDEX, ONE_MONTH_AGO_DAY, NOON_HOUR) },
        calendarNow
    ).label,
    "1mo ago"
);
assert.equal(
    ageFilter.itemAge(
        { modifiedAt: Date.UTC(FIXTURE_YEAR, OCTOBER_MONTH_INDEX, FOUR_WEEKS_AGO_DAY, NOON_HOUR) },
        calendarNow
    ).label,
    "4w ago"
);
