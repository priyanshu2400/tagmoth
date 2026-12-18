-- SQLite requires rebuilding these tables to change their CHECK constraints.
-- Wrangler applies this migration in one transaction. Copy before switching
-- tables, with triggers detached so we preserve active versions and counters.
CREATE TABLE revisions_new (
    page TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
    version INTEGER NOT NULL CHECK (version BETWEEN 1 AND 5),
    created INTEGER NOT NULL DEFAULT (unixepoch()),
    html TEXT NOT NULL CHECK (length(CAST(html AS BLOB)) BETWEEN 1 AND 1048576),
    PRIMARY KEY (page, version)
);
INSERT INTO revisions_new (page, version, created, html)
    SELECT page, version, created, html FROM revisions;

CREATE TABLE capacity_new (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    used INTEGER NOT NULL CHECK (used BETWEEN 0 AND 367001600),
    entries INTEGER NOT NULL CHECK (entries BETWEEN 0 AND 50000)
);
INSERT INTO capacity_new (id, used, entries) SELECT id, used, entries FROM capacity;

DROP TRIGGER revision_added;
DROP TRIGGER revision_removed;
DROP TABLE revisions;
DROP TABLE capacity;
ALTER TABLE revisions_new RENAME TO revisions;
ALTER TABLE capacity_new RENAME TO capacity;

CREATE TRIGGER revision_added AFTER INSERT ON revisions BEGIN
    UPDATE capacity SET used = used + length(CAST(NEW.html AS BLOB)), entries = entries + 1;
    UPDATE pages SET active = NEW.version, generation = generation + 1 WHERE id = NEW.page;
END;

CREATE TRIGGER revision_removed AFTER DELETE ON revisions BEGIN
    UPDATE capacity SET used = used - length(CAST(OLD.html AS BLOB)), entries = entries - 1;
END;
