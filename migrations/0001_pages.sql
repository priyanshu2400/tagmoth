CREATE TABLE pages (
    id TEXT PRIMARY KEY,
    owner_hash TEXT NOT NULL,
    expires INTEGER NOT NULL,
    generation INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 0,
    reported INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX expiration ON pages(expires);

CREATE TABLE revisions (
    page TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
    version INTEGER NOT NULL CHECK (version BETWEEN 1 AND 5),
    created INTEGER NOT NULL DEFAULT (unixepoch()),
    html TEXT NOT NULL CHECK (length(CAST(html AS BLOB)) BETWEEN 1 AND 131072),
    PRIMARY KEY (page, version)
);

-- The database enforces the content budget atomically, including concurrent uploads.
CREATE TABLE capacity (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    used INTEGER NOT NULL CHECK (used >= 0 AND used <= 262144000),
    entries INTEGER NOT NULL CHECK (entries BETWEEN 0 AND 50000)
);
INSERT INTO capacity VALUES (1, 0, 0);

CREATE TRIGGER revision_added AFTER INSERT ON revisions BEGIN
    UPDATE capacity SET used = used + length(CAST(NEW.html AS BLOB)), entries = entries + 1;
    UPDATE pages SET active = NEW.version, generation = generation + 1 WHERE id = NEW.page;
END;

CREATE TRIGGER revision_removed AFTER DELETE ON revisions BEGIN
    UPDATE capacity SET used = used - length(CAST(OLD.html AS BLOB)), entries = entries - 1;
END;

CREATE TABLE publish_limits (
    bucket TEXT PRIMARY KEY,
    reset INTEGER NOT NULL,
    attempts INTEGER NOT NULL
);
CREATE INDEX limit_expiry ON publish_limits(reset);
