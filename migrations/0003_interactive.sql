-- Execution is opt-in per revision, including when an older version is restored.
ALTER TABLE revisions ADD COLUMN mode TEXT NOT NULL DEFAULT 'static'
    CHECK (mode IN ('static', 'interactive'));
