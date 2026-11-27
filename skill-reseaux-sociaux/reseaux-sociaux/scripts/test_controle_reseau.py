#!/usr/bin/env python3
"""Lancer : python3 ~/.claude/skills/reseaux-sociaux/scripts/test_controle_reseau.py"""
import pathlib
import subprocess
import sys
import tempfile
import unittest

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from controle_reseau import ErreurMarque, avertissements, controler, lire_mots_interdits, lire_reglages  # noqa: E402

CORPS_PERSO = (
    "Votre page Facebook est peut-être encore au nom d'un salarié parti. "
    "Vérifiez qui a les clés : la fiche Google, la page, le nom de domaine. "
) * 6

FICHE = """# Ma marque sur les réseaux

## Voix

Le mot prix apparaît ici sans être interdit.

## Mots interdits

<!--
exemple | ligne en commentaire, ignorée
-->
- prix|tarif | aucun prix public : « devis gratuit »
* garanti | aucune promesse de résultat
concurrent-x | ne jamais citer ce concurrent

## Réglages du contrôle

- longueur-linkedin-perso | 600-900

## Comptes

prix | cette ligne est hors de la section
"""

REGLAGES = {"longueur-linkedin-perso": (600, 900)}


def raisons(texte, reseau, regles=()):
    return " | ".join(raison for _, _, raison in controler(texte, reseau, list(regles)))


def fiche_temporaire(contenu):
    dossier = tempfile.mkdtemp()
    chemin = pathlib.Path(dossier) / "test-marque.md"
    chemin.write_text(contenu, encoding="utf-8")
    return chemin


class Reseau(unittest.TestCase):
    def test_instagram_plus_de_trois_hashtags(self):
        texte = "Une réservation recopiée le soir. #restaurant #logiciel #reservation #cuisine"
        self.assertIn("hashtag", raisons(texte, "instagram"))

    def test_instagram_trois_hashtags_et_domaine_nu_passent(self):
        texte = "Une réservation recopiée le soir. Tout est sur monsite.fr #restaurant #logiciel #reservation"
        self.assertEqual(controler(texte, "instagram", []), [])

    def test_hashtags_colles_comptes(self):
        self.assertIn("hashtag", raisons("Texte. #a,#b,#c,#d", "instagram"))

    def test_facebook_demande_de_commentaire(self):
        self.assertIn("message", raisons("Commentez PLANNING pour recevoir le modèle.", "facebook"))

    def test_instagram_lien_dans_la_legende(self):
        self.assertIn("lien", raisons("Tout est sur https://monsite.fr/restaurants", "instagram"))

    def test_instagram_legende_trop_longue(self):
        self.assertIn("2 200", raisons("a" * 2201, "instagram"))

    def test_facebook_lien_dans_le_texte(self):
        self.assertIn("commentaire", raisons("Voir www.monsite.fr/restaurants", "facebook"))

    def test_linkedin_perso_longueur_jamais_bloquante(self):
        self.assertEqual(controler("Un post de trois lignes.", "linkedin-perso", []), [])
        self.assertEqual(controler(CORPS_PERSO * 2, "linkedin-perso", []), [])

    def test_linkedin_perso_dans_la_norme_passe(self):
        self.assertEqual(controler(CORPS_PERSO[:800], "linkedin-perso", []), [])

    def test_linkedin_perso_lien_dans_le_post(self):
        texte = CORPS_PERSO[:700] + " https://monsite.fr"
        self.assertIn("premier commentaire", raisons(texte, "linkedin-perso"))

    def test_linkedin_perso_domaine_nu(self):
        texte = CORPS_PERSO[:700] + " Tout est sur monsite.fr/restaurants"
        self.assertIn("premier commentaire", raisons(texte, "linkedin-perso"))

    def test_linkedin_perso_adresse_mail_passe(self):
        texte = CORPS_PERSO[:700] + " Écrivez à contact@monsite.fr"
        self.assertEqual(controler(texte, "linkedin-perso", []), [])

    def test_linkedin_page_lien_tolere(self):
        texte = "Notre nouvelle page métier : https://monsite.fr/restaurants"
        self.assertEqual(controler(texte, "linkedin-page", []), [])

    def test_linkedin_appat_a_commentaires(self):
        for appat in ("Commentez OUI et je vous envoie le guide.", "Tapez 1 en commentaire.", "Likez si vous êtes d'accord."):
            with self.subTest(appat=appat):
                self.assertIn("appât", raisons(appat, "linkedin-page"))

    def test_linkedin_pas_d_appat_sur_un_verbe_ordinaire(self):
        texte = "Je vais commenter les 3 erreurs les plus fréquentes."
        self.assertEqual(controler(texte, "linkedin-page", []), [])

    def test_linkedin_appat_mot_entre_guillemets(self):
        texte = "Écrivez « planning » en commentaire et je vous envoie la grille."
        self.assertIn("appât", raisons(texte, "linkedin-page"))

    def test_linkedin_plus_de_trois_hashtags(self):
        self.assertIn("hashtag", raisons("Texte. #a #b #c #d", "linkedin-page"))


class Avertissements(unittest.TestCase):
    def test_linkedin_perso_trop_court_averti(self):
        textes = " | ".join(raison for _, _, raison in avertissements("Un post de trois lignes.", "linkedin-perso", REGLAGES))
        self.assertIn("600 à 900", textes)

    def test_linkedin_perso_trop_long_averti(self):
        self.assertTrue(avertissements(CORPS_PERSO * 2, "linkedin-perso", REGLAGES))

    def test_linkedin_perso_dans_la_fourchette(self):
        self.assertEqual(avertissements(CORPS_PERSO[:800], "linkedin-perso", REGLAGES), [])

    def test_fourchette_reglable(self):
        self.assertEqual(avertissements(CORPS_PERSO * 2, "linkedin-perso", {"longueur-linkedin-perso": (600, 2000)}), [])

    def test_sans_reglage_aucun_avertissement(self):
        self.assertEqual(avertissements("Court.", "linkedin-perso", {}), [])

    def test_autres_reseaux_sans_avertissement_de_longueur(self):
        self.assertEqual(avertissements("Court.", "linkedin-page", REGLAGES), [])


class StyleCommun(unittest.TestCase):
    def test_tiret_cadratin_et_demi_cadratin_partout(self):
        for tiret in (chr(0x2014), chr(0x2013)):
            for reseau in ("instagram", "facebook", "linkedin-page"):
                with self.subTest(tiret=hex(ord(tiret)), reseau=reseau):
                    self.assertIn("tiret", raisons(f"Un souci {tiret} réglé.", reseau))

    def test_trait_d_union_ordinaire_passe(self):
        self.assertEqual(controler("Un porte-monnaie, un après-midi.", "facebook", []), [])

    def test_mots_valises(self):
        for mot in ("levier", "Crucial", "véritable", "au cœur de", "incontournable",
                    "leviers cruciaux", "cruciale", "cruciales", "véritables", "incontournables", "au cœur des", "au cœur du"):
            with self.subTest(mot=mot):
                self.assertIn("mot-valise", raisons(f"Un {mot} pour votre salle.", "facebook"))

    def test_pas_seulement_x_c_est_y(self):
        for tournure in ("Ce n'est pas seulement un outil, c'est un allié.", "Ce n’est pas qu’un logiciel."):
            with self.subTest(tournure=tournure):
                self.assertIn("pas seulement", raisons(tournure, "facebook"))

    def test_ouverture_mise_en_scene(self):
        for ouverture in ("Dans un monde où tout va vite, la salle aussi.", "À l'heure où les marges fondent."):
            with self.subTest(ouverture=ouverture):
                self.assertIn("ouverture", raisons(ouverture, "linkedin-page"))

    def test_promesse_creuse(self):
        self.assertIn("promesse", raisons("Passez au niveau supérieur avec notre outil.", "instagram"))

    def test_a_confirmer_reste_dans_le_texte(self):
        self.assertIn("confirmer", raisons("Déjà [À CONFIRMER : nombre de clients] restaurants.", "instagram"))

    def test_caracteres_invisibles(self):
        for code in (0x200B, 0x200D, 0x2060, 0xFEFF, 0x00AD):
            with self.subTest(code=hex(code)):
                self.assertIn("invisible", raisons(f"Un texte{chr(code)} propre.", "instagram"))

    def test_espaces_insecables_du_francais_passent(self):
        texte = f"Une question{chr(0x202F)}? Réponse{chr(0x00A0)}: oui."
        self.assertEqual(controler(texte, "facebook", []), [])

    def test_numero_de_ligne(self):
        constats = controler("Ligne propre.\nUn levier ici.", "facebook", [])
        self.assertEqual(constats[0][0], 2)


class Marque(unittest.TestCase):
    def test_lecture_de_la_section_seule(self):
        regles = lire_mots_interdits(fiche_temporaire(FICHE))
        self.assertEqual([raison for _, raison in regles], [
            "aucun prix public : « devis gratuit »",
            "aucune promesse de résultat",
            "ne jamais citer ce concurrent",
        ])

    def test_motif_en_expression_reguliere_sans_casse(self):
        regles = lire_mots_interdits(fiche_temporaire(FICHE))
        self.assertIn("aucun prix", raisons("Nos TARIFS sont en ligne.", "facebook", regles))
        self.assertIn("aucun prix", raisons("Le prix est juste.", "facebook", regles))
        self.assertIn("promesse", raisons("Résultat garanti.", "facebook", regles))

    def test_ligne_de_la_marque_avec_son_numero(self):
        regles = lire_mots_interdits(fiche_temporaire(FICHE))
        constats = controler("Bonjour.\nMieux que concurrent-x.", "instagram", regles)
        self.assertEqual(constats, [(2, "concurrent-x", "ne jamais citer ce concurrent")])

    def test_ligne_sans_raison_refusee(self):
        fiche = fiche_temporaire("## Mots interdits\n\nprix\n")
        with self.assertRaisesRegex(ErreurMarque, r"ligne 3.*motif \| raison"):
            lire_mots_interdits(fiche)

    def test_expression_invalide_refusee(self):
        fiche = fiche_temporaire("## Mots interdits\n\nprix( | parenthèse jamais fermée\n")
        with self.assertRaisesRegex(ErreurMarque, "ligne 3"):
            lire_mots_interdits(fiche)

    def test_tableau_markdown_accepte(self):
        fiche = fiche_temporaire("## Mots interdits\n\n| motif | raison |\n|---|---|\n| promo | pas de promo |\n")
        self.assertEqual(lire_mots_interdits(fiche)[0][1], "pas de promo")
        self.assertEqual(len(lire_mots_interdits(fiche)), 1)

    def test_reglages_lus(self):
        self.assertEqual(lire_reglages(fiche_temporaire(FICHE)), REGLAGES)

    def test_reglage_aucune_desactive(self):
        fiche = fiche_temporaire("## Réglages du contrôle\n\nlongueur-linkedin-perso | aucune\n")
        self.assertEqual(lire_reglages(fiche), {})

    def test_reglage_inconnu_refuse(self):
        fiche = fiche_temporaire("## Réglages du contrôle\n\nlongeur-linkedin | 600-900\n")
        with self.assertRaisesRegex(ErreurMarque, "ligne 3.*longueur-linkedin-perso"):
            lire_reglages(fiche)

    def test_reglage_illisible_refuse(self):
        fiche = fiche_temporaire("## Réglages du contrôle\n\nlongueur-linkedin-perso | 900-600\n")
        with self.assertRaisesRegex(ErreurMarque, "ligne 3"):
            lire_reglages(fiche)

    def test_fiche_sans_section(self):
        self.assertEqual(lire_mots_interdits(fiche_temporaire("# Ma marque\n\n## Voix\n")), [])

    def test_le_modele_livre_avec_le_skill_se_lit(self):
        modele = ICI.parent / "marques" / "ma-marque.md"
        lire_mots_interdits(modele)
        self.assertEqual(lire_reglages(modele), REGLAGES)


class LigneDeCommande(unittest.TestCase):
    def lancer(self, *arguments, entree=""):
        return subprocess.run(
            [sys.executable, str(ICI / "controle_reseau.py"), *arguments],
            input=entree, capture_output=True, text=True,
        )

    def test_codes_de_sortie(self):
        self.assertEqual(self.lancer("instagram", "ma-marque", entree="Un souci réglé.").returncode, 0)
        self.assertEqual(self.lancer("instagram", "ma-marque", entree="Voir https://x.fr").returncode, 1)
        self.assertEqual(self.lancer("tiktok", "ma-marque", entree="x").returncode, 2)

    def test_marque_inconnue(self):
        sortie = self.lancer("instagram", "marque-absente", entree="x")
        self.assertEqual(sortie.returncode, 2)
        self.assertIn("ma-marque", sortie.stderr)

    def test_fiche_donnee_par_son_chemin_et_fichier_lu(self):
        fiche = fiche_temporaire(FICHE)
        post = fiche.parent / "post.txt"
        post.write_text("Nos tarifs changent.", encoding="utf-8")
        sortie = self.lancer("facebook", str(fiche), str(post))
        self.assertEqual(sortie.returncode, 1)
        self.assertIn("ligne 1 : « tarif » : aucun prix public", sortie.stdout)

    def test_fiche_mal_remplie_code_2(self):
        fiche = fiche_temporaire("## Mots interdits\n\nprix\n")
        sortie = self.lancer("facebook", str(fiche), entree="x")
        self.assertEqual(sortie.returncode, 2)
        self.assertIn("motif | raison", sortie.stderr)

    def test_avertissement_sans_effet_sur_le_code_de_sortie(self):
        fiche = fiche_temporaire(FICHE)
        sortie = self.lancer("linkedin-perso", str(fiche), entree="Un post de trois lignes.")
        self.assertEqual(sortie.returncode, 0)
        self.assertIn("avertissement", sortie.stdout)
        self.assertIn("600 à 900", sortie.stdout)

    def test_fiche_sans_section_previent(self):
        fiche = fiche_temporaire("# Ma marque\n")
        sortie = self.lancer("facebook", str(fiche), entree="Un souci réglé.")
        self.assertEqual(sortie.returncode, 0)
        self.assertIn("Mots interdits", sortie.stderr)


if __name__ == "__main__":
    unittest.main()
