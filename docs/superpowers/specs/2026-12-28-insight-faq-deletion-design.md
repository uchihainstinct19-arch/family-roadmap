# Insight page, FAQ and deleting one's data

Approved on 2026-12-28.

**Why.** The owner wants to see whether the site is used and which roadmaps inspire people, without looking at anyone. People get a clear promise about their data, and the promise has to be true.

**Not wanted.** Names of people, email addresses, internet addresses, full links, hidden families, or anything typed into a roadmap on the insight page. No outside analytics, no cookie for counting.

## Insight, at `/admin`

- `ADMIN_EMAIL` and `ADMIN_PASSWORD` open it. Without both the page and its API do not exist. The login is apart from family accounts, lasts 12 hours, and changing the password ends it.
- Unique visitors per day (UTC). A visitor is a hash of address and browser with a random key that is deleted the next day, so the same person on two days counts twice and nobody can be followed.
- References: the host people came from. The browser sends only the host.
- Opened most, copied most: listed families under their gallery name, examples, and all others together as hidden. A family's own members do not count.
- Recent activity: what happened, to the hour, without who.

## FAQ, at `/faq`

Who sees what, that nothing is sold or shared, how visits are counted, and how to delete one's data. English and Indonesian.

## Deleting one's data

A button in the FAQ, for whoever is signed in. It works at once, after a confirmation.

- Goes: login, sessions, name, their own missions, notes, notices.
- With a partner: the partner keeps the family, their own missions and the missions of both. The published roadmap comes down, because it holds the missions of the one who left, and the family leaves the gallery.
- Without a partner the family goes too.

## Approaches

- *Own counting in Postgres* (picked): one small table. An analytics service would be less code but would get visitors' addresses, which breaks the promise.
- *Delete button* (picked) or *request by email*: people with only a name have no address to check a request against.
