import type { DbDriver } from '../../shared/types/setup'

// 每个镜像源保留一份独立的插件索引，所以主键是 `registry|id` 的合成键。
const SQLITE_DDL = `
CREATE TABLE IF NOT EXISTS npm_plugins (
  key            TEXT    PRIMARY KEY,
  registry       TEXT    NOT NULL,
  id             TEXT    NOT NULL,
  name           TEXT    NOT NULL,
  display_name   TEXT    NOT NULL,
  summary        TEXT    NOT NULL DEFAULT '',
  description    TEXT    NOT NULL DEFAULT '',
  category       TEXT    NOT NULL DEFAULT '',
  keywords       TEXT    NOT NULL DEFAULT '[]',
  author_name    TEXT    NOT NULL DEFAULT '',
  repository     TEXT    NOT NULL DEFAULT '',
  homepage       TEXT    NOT NULL DEFAULT '',
  license        TEXT    NOT NULL DEFAULT '',
  latest_version TEXT    NOT NULL,
  versions       TEXT    NOT NULL DEFAULT '[]',
  readme         TEXT    NOT NULL DEFAULT '',
  sides          TEXT    NOT NULL DEFAULT '[]',
  published_at   INTEGER NOT NULL DEFAULT 0,
  updated_at     INTEGER NOT NULL DEFAULT 0,
  synced_at      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_npm_plugins_updated ON npm_plugins(updated_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_npm_plugins_registry_id ON npm_plugins(registry, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_npm_plugins_registry_name ON npm_plugins(registry, name);
CREATE TABLE IF NOT EXISTS npm_plugin_icons (
  key          TEXT    PRIMARY KEY,
  registry     TEXT    NOT NULL,
  name         TEXT    NOT NULL,
  version      TEXT    NOT NULL,
  content_hash TEXT    NOT NULL DEFAULT '',
  data         BLOB,
  updated_at   INTEGER NOT NULL DEFAULT 0
);
`

const POSTGRES_DDL = `
CREATE TABLE IF NOT EXISTS npm_plugins (
  key            TEXT    PRIMARY KEY,
  registry       TEXT    NOT NULL,
  id             TEXT    NOT NULL,
  name           TEXT    NOT NULL,
  display_name   TEXT    NOT NULL,
  summary        TEXT    NOT NULL DEFAULT '',
  description    TEXT    NOT NULL DEFAULT '',
  category       TEXT    NOT NULL DEFAULT '',
  keywords       TEXT    NOT NULL DEFAULT '[]',
  author_name    TEXT    NOT NULL DEFAULT '',
  repository     TEXT    NOT NULL DEFAULT '',
  homepage       TEXT    NOT NULL DEFAULT '',
  license        TEXT    NOT NULL DEFAULT '',
  latest_version TEXT    NOT NULL,
  versions       TEXT    NOT NULL DEFAULT '[]',
  readme         TEXT    NOT NULL DEFAULT '',
  sides          TEXT    NOT NULL DEFAULT '[]',
  published_at   BIGINT  NOT NULL DEFAULT 0,
  updated_at     BIGINT  NOT NULL DEFAULT 0,
  synced_at      BIGINT  NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_npm_plugins_updated ON npm_plugins(updated_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_npm_plugins_registry_id ON npm_plugins(registry, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_npm_plugins_registry_name ON npm_plugins(registry, name);
CREATE TABLE IF NOT EXISTS npm_plugin_icons (
  key          TEXT    PRIMARY KEY,
  registry     TEXT    NOT NULL,
  name         TEXT    NOT NULL,
  version      TEXT    NOT NULL,
  content_hash TEXT    NOT NULL DEFAULT '',
  data         BYTEA,
  updated_at   BIGINT  NOT NULL DEFAULT 0
);
`

export function ddlFor(driver: DbDriver): string {
  return driver === 'sqlite' ? SQLITE_DDL : POSTGRES_DDL
}

/** 旧版表以插件标识为主键；迁移前先让出表名与约束/索引名。 */
export function legacyPrepareDdl(driver: DbDriver): string {
  return driver === 'sqlite'
    ? `
DROP INDEX IF EXISTS idx_npm_plugins_updated;
ALTER TABLE npm_plugins RENAME TO npm_plugins_legacy;
ALTER TABLE npm_plugin_icons RENAME TO npm_plugin_icons_legacy;
`
    : `
ALTER TABLE npm_plugins DROP CONSTRAINT IF EXISTS npm_plugins_pkey;
ALTER TABLE npm_plugins DROP CONSTRAINT IF EXISTS npm_plugins_name_key;
DROP INDEX IF EXISTS idx_npm_plugins_updated;
ALTER TABLE npm_plugins RENAME TO npm_plugins_legacy;
ALTER TABLE npm_plugin_icons DROP CONSTRAINT IF EXISTS npm_plugin_icons_pkey;
ALTER TABLE npm_plugin_icons RENAME TO npm_plugin_icons_legacy;
`
}

/** 新表建好后，把旧索引全部归到默认镜像源名下。 */
export function legacyCopyDdl(driver: DbDriver, registry: string): string {
  const escaped = registry.replace(/'/g, "''")
  return `
INSERT INTO npm_plugins (
  key, registry, id, name, display_name, summary, description, category, keywords,
  author_name, repository, homepage, license, latest_version, versions, readme, sides,
  published_at, updated_at, synced_at
)
SELECT '${escaped}' || '|' || id, '${escaped}', id, name, display_name, summary, description,
  category, keywords, author_name, repository, homepage, license, latest_version, versions,
  readme, sides, published_at, updated_at, synced_at
FROM npm_plugins_legacy;
INSERT INTO npm_plugin_icons (key, registry, name, version, content_hash, data, updated_at)
SELECT '${escaped}' || '|' || name, '${escaped}', name, version, content_hash, data, updated_at
FROM npm_plugin_icons_legacy;
DROP TABLE npm_plugins_legacy;
DROP TABLE npm_plugin_icons_legacy;
`
}
