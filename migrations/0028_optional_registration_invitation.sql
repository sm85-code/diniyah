-- Public registration does not require an invitation. Preserve existing invitation links.
ALTER TABLE asatidz_pendaftaran ALTER COLUMN invitation_id DROP NOT NULL;
