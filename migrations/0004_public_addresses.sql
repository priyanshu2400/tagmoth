ALTER TABLE revisions ADD COLUMN title TEXT NOT NULL DEFAULT '' CHECK (length(title) <= 100);
ALTER TABLE revisions ADD COLUMN description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 240);

-- Deletion removes the page reference but keeps the name reserved until
-- 30 days after the original expiry, including early manual deletion.
CREATE TABLE aliases (
  slug TEXT PRIMARY KEY NOT NULL CHECK (length(slug) BETWEEN 3 AND 48),
  page TEXT UNIQUE REFERENCES pages(id) ON DELETE SET NULL,
  release_after INTEGER NOT NULL
);
CREATE INDEX alias_release ON aliases(release_after);
