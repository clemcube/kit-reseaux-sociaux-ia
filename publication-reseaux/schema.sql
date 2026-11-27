CREATE TABLE IF NOT EXISTS comptes (
  marque TEXT NOT NULL,
  reseau TEXT NOT NULL CHECK (reseau IN ('instagram', 'facebook')),
  id_meta TEXT NOT NULL,
  libelle TEXT NOT NULL,
  plafond_jour INTEGER,
  PRIMARY KEY (marque, reseau)
);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  marque TEXT NOT NULL,
  reseau TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('reel', 'image', 'carrousel', 'story', 'photo', 'video')),
  legende TEXT NOT NULL DEFAULT '',
  medias TEXT NOT NULL,
  date_prevue TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'programme' CHECK (statut IN ('programme', 'en_cours', 'publie', 'echec', 'annule')),
  tentatives INTEGER NOT NULL DEFAULT 0,
  erreur TEXT,
  id_conteneurs TEXT,
  id_publie TEXT,
  permalien TEXT,
  accord TEXT NOT NULL CHECK (length(trim(accord)) > 0),
  accord_le TEXT NOT NULL,
  cree_le TEXT NOT NULL,
  publie_le TEXT,
  alerte_echec_le TEXT,
  alerte_retard_le TEXT,
  verrou_jusqua TEXT,
  envoi_tente_le TEXT,
  prochain_essai TEXT,
  echoue_le TEXT,
  FOREIGN KEY (marque, reseau) REFERENCES comptes (marque, reseau)
);
CREATE INDEX IF NOT EXISTS posts_dus ON posts (statut, date_prevue);

CREATE TABLE IF NOT EXISTS mesures (
  post_id TEXT NOT NULL REFERENCES posts (id),
  releve_le TEXT NOT NULL,
  chiffres TEXT NOT NULL,
  PRIMARY KEY (post_id, releve_le)
);

CREATE TABLE IF NOT EXISTS journal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  horodatage TEXT NOT NULL,
  evenement TEXT NOT NULL,
  post_id TEXT,
  detail TEXT
);
CREATE INDEX IF NOT EXISTS journal_date ON journal (horodatage);
