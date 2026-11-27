#!/usr/bin/env python3
"""Contrôle un post avant de le montrer : règles du réseau, style commun, mots interdits de la marque.

Usage : controle_reseau.py instagram|facebook|linkedin-perso|linkedin-page <marque> [fichier]
  <marque> : nom d'une fiche de marques/ (ma-marque pour marques/ma-marque.md) ou chemin d'un fichier .md
  Sans fichier : lit l'entrée standard.
Code de sortie : 0 si rien n'est signalé, 1 sinon, 2 si l'appel ou la fiche de marque est incorrect.
Les avertissements (longueur d'un post LinkedIn perso) s'affichent sans changer le code de sortie.

Les mots interdits de la marque se lisent dans la section « ## Mots interdits » de sa fiche,
une ligne par motif : `motif | raison`. Le motif est un texte ou une expression régulière,
sans tenir compte des majuscules. La section « ## Réglages du contrôle » accepte
`longueur-linkedin-perso | 600-900` (fourchette de caractères, ou `aucune`).
"""
import pathlib
import re
import sys

DOSSIER_MARQUES = pathlib.Path(__file__).resolve().parents[1] / "marques"
RESEAUX = ("instagram", "facebook", "linkedin-perso", "linkedin-page")

HASHTAG = re.compile(r"(?<![\w/&])#[\wÀ-ÿ]+")
LIEN = re.compile(r"https?://\S+|\bwww\.\S+", re.IGNORECASE)
DOMAINE_NU = re.compile(r"(?<![@\w.])[a-z0-9-]+\.(?:fr|com|net|org|io|app|eu)\b(?:/\S*)?", re.IGNORECASE)
APPAT = re.compile(
    r"\b(?i:commentez|tapez|écrivez|mettez)\s+(?:\S+\s+){0,3}?(?:«[^»]{1,20}»|\"[^\"]{1,20}\"|\b[A-ZÀ-Ý]{2,}\b|\b\d\b)"
    r"|(?i:\blikez\b[^.\n]{0,15}\bsi\b)"
    r"|(?i:\bréagissez\b[^.\n]{0,15}\bsi\b)"
)
DEMANDE_COMMENTAIRE = re.compile(r"\bcommentez\b|\ben commentaires?\b", re.IGNORECASE)
PLAFOND_HASHTAGS = {"instagram": 3, "linkedin-perso": 3, "linkedin-page": 3}

INVISIBLES = "".join(chr(code) for code in (0x200B, 0x200C, 0x200D, 0x2060, 0xFEFF, 0x00AD))
STYLE = [
    (f"[{chr(0x2014)}{chr(0x2013)}]", "tiret long : point, virgule, deux points ou parenthèse"),
    (f"[{INVISIBLES}]", "caractère invisible : le retirer (souvent laissé par un outil d'IA ou un copier-coller)"),
    (r"\b(crucia(l|le|les|ux)|véritables?|leviers?|au cœur d(e|u|es)|incontournables?)\b", "mot-valise : dire la chose concrète"),
    (r"ce n.est pas seulement|n.est pas qu.une?\b", "tournure « pas seulement X, c'est Y » : dire la chose directement"),
    (r"dans un monde où|à l.heure où|aujourd.hui plus que jamais|\bplongeons\b", "ouverture mise en scène : entrer par le fait"),
    (r"libére[rz] (le|votre) potentiel|passe[rz] au niveau supérieur|fai(re|t) toute la différence", "promesse creuse : donner le résultat concret"),
    (r"\[À CONFIRMER", "à confirmer encore dans le texte"),
]


class ErreurMarque(Exception):
    pass


def lignes_de_section(chemin, titre, entete):
    """Rend (numéro, gauche, droite) pour chaque ligne `gauche | droite` de la section « ## titre »."""
    chemin = pathlib.Path(chemin)
    texte = chemin.read_text(encoding="utf-8")
    texte = re.sub(r"<!--.*?-->", lambda trouve: "\n" * trouve.group(0).count("\n"), texte, flags=re.S)
    lignes = []
    dans_section = False
    for numero, ligne in enumerate(texte.splitlines(), 1):
        if ligne.startswith("## "):
            dans_section = ligne[3:].strip().lower() == titre
            continue
        if not dans_section:
            continue
        ligne = re.sub(r"^\s*[-*]\s+", "", ligne).strip().strip("|").strip()
        if not ligne or re.fullmatch(r"[\s|:-]+", ligne):
            continue
        if " | " not in ligne:
            raise ErreurMarque(f"{chemin}, ligne {numero} : écrire `{entete}`, avec des espaces autour de la barre.")
        gauche, droite = (morceau.strip() for morceau in ligne.rsplit(" | ", 1))
        if f"{gauche} | {droite}".lower() != entete:
            lignes.append((numero, gauche, droite))
    return lignes


def lire_mots_interdits(chemin):
    regles = []
    for numero, motif, raison in lignes_de_section(chemin, "mots interdits", "motif | raison"):
        try:
            regles.append((re.compile(motif, re.IGNORECASE), raison))
        except re.error as erreur:
            raise ErreurMarque(f"{chemin}, ligne {numero} : motif « {motif} » illisible ({erreur}).")
    return regles


def lire_reglages(chemin):
    reglages = {}
    for numero, nom, valeur in lignes_de_section(chemin, "réglages du contrôle", "réglage | valeur"):
        if nom != "longueur-linkedin-perso":
            raise ErreurMarque(f"{chemin}, ligne {numero} : réglage « {nom} » inconnu (seul réglage possible : longueur-linkedin-perso).")
        if valeur.lower() == "aucune":
            continue
        fourchette = re.fullmatch(r"(\d+)\s*-\s*(\d+)", valeur)
        if not fourchette or int(fourchette.group(1)) > int(fourchette.group(2)):
            raise ErreurMarque(f"{chemin}, ligne {numero} : écrire `longueur-linkedin-perso | 600-900` (minimum-maximum) ou `aucune`.")
        reglages[nom] = (int(fourchette.group(1)), int(fourchette.group(2)))
    return reglages


def regles_reseau(texte, reseau):
    constats = []
    corps = texte.strip()
    hashtags = HASHTAG.findall(corps)
    plafond = PLAFOND_HASHTAGS.get(reseau)
    if plafond is not None and len(hashtags) > plafond:
        constats.append((0, f"{len(hashtags)} hashtags", f"{plafond} hashtags au plus sur {reseau}"))
    liens = LIEN.findall(corps)
    if reseau in ("facebook", "linkedin-perso"):
        liens += DOMAINE_NU.findall(corps)
    if liens and reseau == "instagram":
        constats.append((0, liens[0], "lien non cliquable dans une légende : « lien en bio » ou page métier en bio"))
    if liens and reseau == "facebook":
        constats.append((0, liens[0], "lien dans le texte : format le moins diffusé (0,20 %), le mettre en commentaire"))
    if liens and reseau == "linkedin-perso":
        constats.append((0, liens[0], "lien dans un post perso : -27 % d'impressions, le mettre en premier commentaire"))
    if reseau == "facebook":
        for trouve in DEMANDE_COMMENTAIRE.finditer(corps):
            constats.append((0, trouve.group(0), "Facebook déclasse les demandes de commentaire : « Écrivez MOT en message »"))
    if reseau == "instagram" and len(corps) > 2200:
        constats.append((0, f"{len(corps)} caractères", "légende Instagram : 2 200 caractères au plus"))
    if reseau == "linkedin-page" and len(corps) > 3000:
        constats.append((0, f"{len(corps)} caractères", "LinkedIn : 3 000 caractères au plus"))
    if reseau.startswith("linkedin"):
        for trouve in APPAT.finditer(corps):
            constats.append((0, trouve.group(0), "appât à commentaires : LinkedIn le pénalise, finir sur une vraie question"))
    return constats


def avertissements(texte, reseau, reglages):
    fourchette = reglages.get("longueur-linkedin-perso")
    longueur = len(texte.strip())
    if reseau != "linkedin-perso" or fourchette is None or fourchette[0] <= longueur <= fourchette[1]:
        return []
    return [(0, f"{longueur} caractères", f"la fiche marque vise {fourchette[0]} à {fourchette[1]} caractères (réglage de lisibilité, pas une règle de LinkedIn)")]


def regles_par_ligne(texte, regles):
    constats = []
    for numero, ligne in enumerate(texte.splitlines(), 1):
        for motif, raison in regles:
            for trouve in motif.finditer(ligne):
                constats.append((numero, trouve.group(0), raison))
    return constats


STYLE_COMPILE = [(re.compile(motif, re.IGNORECASE), raison) for motif, raison in STYLE]


def controler(texte, reseau, regles_marque):
    return regles_reseau(texte, reseau) + regles_par_ligne(texte, STYLE_COMPILE) + regles_par_ligne(texte, regles_marque)


def trouver_fiche(marque):
    if marque.endswith(".md"):
        return pathlib.Path(marque)
    return DOSSIER_MARQUES / f"{marque}.md"


def main(arguments):
    if len(arguments) not in (2, 3) or arguments[0] not in RESEAUX:
        print(__doc__, file=sys.stderr)
        return 2
    reseau, marque = arguments[0], arguments[1]
    fiche = trouver_fiche(marque)
    if not fiche.is_file():
        connues = sorted(chemin.stem for chemin in DOSSIER_MARQUES.glob("*.md"))
        print(f"Fiche de marque introuvable : {fiche}. Fiches connues : {', '.join(connues) or 'aucune'}.", file=sys.stderr)
        return 2
    try:
        regles_marque = lire_mots_interdits(fiche)
        reglages = lire_reglages(fiche)
    except ErreurMarque as erreur:
        print(erreur, file=sys.stderr)
        return 2
    if "## Mots interdits" not in fiche.read_text(encoding="utf-8"):
        print(f"Attention : {fiche} n'a pas de section « ## Mots interdits », seules les règles communes s'appliquent.", file=sys.stderr)
    if len(arguments) == 3:
        texte = pathlib.Path(arguments[2]).read_text(encoding="utf-8")
    else:
        texte = sys.stdin.read()
    constats = controler(texte, reseau, regles_marque)
    for numero, extrait, raison in constats:
        lieu = f"ligne {numero}" if numero else "post"
        print(f"{lieu} : « {extrait} » : {raison}")
    alertes = avertissements(texte, reseau, reglages)
    for _, extrait, raison in alertes:
        print(f"avertissement : « {extrait} » : {raison}")
    print(f"{len(constats)} signalement(s), {len(alertes)} avertissement(s), {reseau}, {fiche.stem}")
    return 1 if constats else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
