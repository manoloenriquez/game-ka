# Recommendations and privacy

Code: `lib/engine`. Deterministic, no AI service, no network. The same answers always give the same board.

## 1. List every possible plan

Activity × area × date × start time, every 30 minutes, where the whole activity fits inside the offered time ranges.
Ranges that touch count as one stretch. Start times already past are left out.

## 2. Ask whether each person can go

Any one of these means "can't make it":

- not free for every time range the plan touches (no answer is not a yes)
- said "No way" to the activity
- price over their budget, trip longer than their limit, ends after their curfew, or a needed food or access option is
  missing, **when they marked that as firm**

Limits include the exact value: a ₱900 plan fits a ₱900 budget. Prices are the activity cost per person, not fare.
A flexible limit never rules anyone out. It lowers the score instead.

## 3. Rank

**More people always wins.** Preferences only separate plans the same number of people can make:

| Points | What |
|---|---|
| 50 | Expected attendance: "G na G" counts 1, "Most likely" 0.8, "Tingnan natin" 0.5, and "maybe free" × 0.6 |
| 20 | How much the people who can go like the activity |
| 15 | How comfortably it fits their budgets |
| 8 | Travel time and preferred areas |
| 7 | Curfew and food or access needs |

Ties then go to the cheaper, earlier, first-listed plan. Plans below the host's minimum are never recommended.

## 4. Pick three

*Best overall* is rank 1. *Most affordable* and *Most popular* come from different activities that at least half as many
people can make. If the best plan already is the cheapest or most loved, the label says "Cheapest alternative" or "Next
favorite" instead. Plans that already have votes stay on the board.

"What would change things" reruns the same calculation with one thing changed: another day, an earlier or later start, or
the price at 75% and 50%.

## What the group can and can't learn

- Nothing is shown before **3 replies**.
- Attendance is a two-person range ("6 to 7 of 7"), and the score is rounded to 5.
- Budget, travel, curfew or needs are named as a reason only when they stop **3 or more** people and **5 or more** have
  replied. Otherwise it's "Doesn't fit everyone's limits".
- Price suggestions need at least 3 more people to be worth mentioning.
- After replies start, a host can add **6 options in total**, priced in steps of ₱50, so prices can't be used to probe.
- Hosts see nothing extra, except needs that someone chose to pass on without a name.
- Names on the availability map need the host's setting and the person's own yes, and appear only when nobody, or at
  least three people, kept theirs private.
- Availability totals per time range are exact, by design.

### Known limits

- A person who joins several times from different browsers can weaken the group totals. The design assumes friends.
- Someone watching live can compare the board before and after one reply. Ranges and rounding hide most changes, not all.
- In a group of three, totals say more than in a group of ten.
