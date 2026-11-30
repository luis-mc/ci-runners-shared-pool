-- +goose Up
-- CRSP457 (registry R5.77, owner decision D197): an image profile names the image layers its image adds
-- (runners R5.50). JSON array of layer names; the standard rust-cross profile adds llvm, which cargo-xwin needs.
ALTER TABLE image_profiles ADD COLUMN layers TEXT NOT NULL DEFAULT '[]';
UPDATE image_profiles SET layers = '["llvm"]' WHERE id = 'rust-cross' AND built_in = 1 AND layers = '[]';

-- +goose Down
ALTER TABLE image_profiles DROP COLUMN layers;
