-- Additive: existing users, students and exam access hashes untouched.
CREATE TABLE asatidz_undangan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 token_hash text NOT NULL UNIQUE,
 label text NOT NULL,
 expires_at timestamptz NOT NULL,
 max_uses integer NOT NULL CHECK(max_uses BETWEEN 1 AND 500),
 uses integer NOT NULL DEFAULT 0 CHECK(uses>=0 AND uses<=max_uses),
 active boolean NOT NULL DEFAULT true,
 created_by text REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE asatidz_pendaftaran (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 invitation_id uuid NOT NULL REFERENCES asatidz_undangan(id),
 user_id text NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
 nama text NOT NULL, jenis_kelamin text NOT NULL CHECK(jenis_kelamin IN ('L','P')),
 tempat_lahir text NOT NULL, tanggal_lahir date NOT NULL,
 telepon text NOT NULL, alamat text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 reviewed_by text REFERENCES users(id), reviewed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE asatidz_registration_limit (
 bucket text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE user_role_grants (
 user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 role text NOT NULL CHECK(role IN ('operator','bendahara','kepala_madrasah')),
 granted_by text REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,role)
);
ALTER TABLE sessions ADD COLUMN active_role text CHECK(active_role IN ('admin','kepala_madrasah','operator','bendahara','asatidz','wali'));
