# Spécification produit — Au propre

Version : 31 octobre 2026. Session visée : concours internes 2027.

## 1. Le problème

- Environ 14 400 inscrits par an aux concours internes CAPES, CAPLP, CAPET et CAER (session 2026), dont près d'un tiers ne dépose jamais son dossier RAEP.
- Les règles de forme sont strictes : un dossier hors norme n'est pas évalué. En histoire-géographie 2026, 112 dossiers sur 1 252 (8,9 %) ont été écartés : 96 hors norme, 16 erreurs d'inscription.
- Dépôt de la session 2027 : au plus tard le **jeudi 3 décembre 2026 à 23 h 59**, en PDF, dans l'espace candidat Cyclades, rubrique « Mes justificatifs ».

## 2. La cible

Enseignants contractuels et maîtres délégués du privé surtout, mais aussi assistants d'éducation, AESH, professeurs des écoles, fonctionnaires d'autres corps, qui préparent un concours interne du second degré, souvent seuls et en parallèle de leur service.

## 3. La proposition

**V1 (gratuite)** : déposer son PDF et obtenir en quelques secondes un rapport qui dit, règle par règle, si le dossier respecte les normes officielles, où se trouvent les problèmes et comment les corriger. Le fichier ne quitte pas l'ordinateur.

**V1.5 (payante, après le lancement)** : relecture critique selon les critères officiels du jury et les constats des rapports de la discipline, correction des phrases du candidat, préparation aux questions de l'oral sur le dossier. Voir section 7.

Le produit **ne rédige jamais** le dossier (voir `CLAUDE.md`, règle absolue n° 1).

## 4. Parcours V1

1. **Accueil** : ce que fait l'outil, pour qui, l'échéance du 3 décembre, la garantie de confidentialité. Bouton « Vérifier mon dossier ». Depuis la clôture (7 décembre 2026), l'échéance laisse la place à « Les dossiers RAEP 2027 sont déposés », sous le bouton du hero et en titre de fin de page, chacun avec un lien vers le questionnaire sur l'oral tant qu'il est ouvert.
2. **Paramètres** : choix du concours (CAPES interne, CAER-CAPES, CAPLP interne, CAER-CAPLP, CAPET interne, CAER-CAPET, CPE interne) et de la discipline (liste officielle des sections ouvertes en 2027, sans discipline pour le CPE). Dépôt du PDF par glisser-déposer ou sélection. Mention visible : « Votre fichier est analysé dans votre navigateur et n'est envoyé nulle part. »
   - **Poids du fichier** : aucune limite officielle n'est publiée pour le RAEP. Au-delà de 50 Mo, l'outil refuse l'analyse, en le présentant comme une limite de l'outil et non comme une règle officielle. Au-delà de 10 Mo, il affiche : « Votre fichier est lourd. Aucune limite officielle n'est publiée pour le RAEP, mais vérifiez que Cyclades l'accepte bien avant la date limite ; compresser les images des annexes réduit la taille. » Les deux seuils sont réglables dans `measure.ts`.
3. **Découpage** : l'outil propose automatiquement, d'après les titres détectés, les pages de la couverture, de la partie 1, de la partie 2 et des annexes. L'utilisateur confirme ou corrige avec de simples sélecteurs de pages. Rien n'est analysé tant que le découpage n'est pas confirmé.
4. **Rapport** :
   - un résumé en tête (nombre d'erreurs, nombre d'avertissements) ;
   - trois groupes : « À corriger », « À vérifier », « Conforme » ;
   - pour chaque contrôle : titre, ce qui a été mesuré, pages concernées, comment corriger, source officielle (lien) ;
   - une **checklist manuelle** à cocher pour ce qui ne peut pas être vérifié automatiquement (section 6) ;
   - possibilité d'imprimer le rapport.
5. **Inscription facultative par e-mail** (modifiée le 15 novembre 2026). Le rapport complet reste visible sans e-mail.
   - **Où** : un encart mis en évidence juste après le résumé du rapport, avant le détail des contrôles ; le même encart à la fin du rapport, après la checklist ; le bandeau du premier rapport ; une version compacte sur la page des règles. Partout le même formulaire.
   - **Ce qu'il propose** : un rappel avant la clôture du dépôt, date tirée de `src/content/session.ts`, et en option les nouveautés d'Au propre : un e-mail à la sortie de chaque nouvel outil, gratuit ou payant, comme la préparation à l'oral.
   - **Formulaire** (révisé le 15 novembre 2026) : dans la page, sans iframe ni script de Brevo. Un seul champ, l'adresse e-mail, puis un bouton par choix, de même style : « Rappel et nouveautés » (listes « Rappel 3 décembre » et « Nouveautés ») et « Rappel seul ». Le clic vaut consentement à ces listes, et à elles seules : rien n'est coché ni choisi d'avance, et la touche Entrée dans le champ amène sur le premier choix sans rien envoyer. Sous les boutons, en petit : « Pas de spam : le rappel le 1er décembre, puis un e-mail seulement à la sortie d'un nouvel outil d'Au propre, gratuit ou payant, comme la préparation à l'oral. Désinscription en un clic. » et un lien vers la politique de confidentialité. Rien ne part avant le clic ; ensuite, seuls l'adresse, la ou les listes, le champ piège (vide) et la langue partent directement à l'adresse du formulaire Brevo (noms de champs de son code d'intégration), sans cookie ni référent. Confirmation simple par e-mail ; sur place : « C'est noté ! Un e-mail de confirmation vient de vous être envoyé. »
   - **Bandeau** : avec le premier rapport de la visite, un bandeau fixé en bas de l'écran, non modal, demande « Voulez-vous un rappel avant la clôture du 3 décembre ? » et contient le formulaire, avec une version courte de la mention (« Pas de spam : un e-mail par nouvel outil, gratuit ou payant. Désinscription en un clic. »). « Non merci » est un vrai bouton, du même style que les deux choix ; lui ou Échap (sauf pendant la saisie) ferme le bandeau. Il occupe au plus 40 % de la hauteur visible de l'écran, clavier ouvert compris : au-delà, il défile, en gardant le champ et le premier choix visibles pendant la saisie. Il ne revient pas pendant la visite, sans rien stocker dans le navigateur.
   - **Après l'envoi du rappel** (`SESSION.rappel`, 1er décembre 2026 à 18 h) : plus de bandeau ; un seul choix, « Recevoir les nouveautés » (la touche Entrée l'envoie), sans nouveau déploiement.
   - Le site ne stocke rien et l'e-mail n'est jamais lié au dossier. Tant que l'adresse du formulaire est vide (`src/content/site.ts`), rien ne s'affiche.

## 5. Règles de conformité automatisées (V1)

Les mesures se font sur les pages de la partie 1 et de la partie 2, sauf mention contraire. Pour le concours interne de CPE, les sources propres au concours (S10, S11) remplacent S1 et S2, comme l'indique la colonne Source. La page de couverture et les annexes ne sont pas soumises aux règles de police et de marges. Les règles de contenu R14 à R17 portent sur toutes les pages sauf la couverture, annexes comprises.

Unités : 1 cm = 28,3465 pt. A4 = 595,28 × 841,89 pt. Tolérance par défaut : 2 pt.

| ID | Règle | Seuil ou méthode | Gravité | Source |
| --- | --- | --- | --- | --- |
| R00 | PDF lisible | Si aucune couche texte n'est trouvée (scan), arrêter l'analyse et expliquer pourquoi | Bloquant | — |
| R01 | Page de couverture présente | Heuristique sur la page 1 (mots-clés du formulaire Cyclades, à calibrer sur un vrai formulaire) + confirmation manuelle. Avertissement si la page 1 est sans texte (scan), commence par « Première partie », ne contient aucun mot-clé de couverture (concours, session, RAEP, nom, prénom, attestation sur l'honneur, signature…) ou mentionne une autre session que celle attendue (`SESSION_ATTENDUE`, 2027). Sinon info : « Couverture détectée : vérifiez dans la checklist qu'il s'agit du formulaire 2027 téléchargé dans Cyclades. » | Avertissement ou info | S2, S3, S5 |
| R02 | Partie 1 : 2 pages maximum | Nombre de pages de la partie 1 > 2 | Erreur | S1, S2 ; S10, S11 pour le CPE |
| R03 | Partie 2 : 6 pages maximum | Nombre de pages de la partie 2 > 6 | Erreur | S1, S2 ; S10, S11 pour le CPE |
| R04 | Annexes : 10 pages maximum | Nombre de pages d'annexes > 10. Pour le CPE, le détail ajoute : « Pour le CPE, le jury ne prend pas en considération les annexes au-delà de 10 pages. » (rapport du jury 2026, p. 18) | Erreur | S1, S2 ; S11 pour le CPE |
| R05 | Police Arial | Police majoritaire du corps de texte ≠ Arial / ArialMT → erreur. Police de substitution métrique (Liberation Sans, Arimo) → avertissement : « votre traitement de texte a remplacé Arial » | Erreur ou avertissement | S1, S2 ; S10, S11 pour le CPE |
| R06 | Taille 11 pt | Corps de texte hors [10,5 ; 11,5] pt → erreur. Titres d'une autre taille → avertissement (les jurys recommandent d'unifier) | Erreur ou avertissement | S1, S2, S8 ; S10, S11, S8 pour le CPE |
| R07 | Interligne simple | Écart médian entre lignes d'un même paragraphe rapporté à la taille de police > 1,35 → avertissement (mesure approximative) | Avertissement | S1, S2 ; S10, S11 pour le CPE |
| R08 | Marges gauche et droite de 2,5 cm | Texte du corps à moins de 2,5 cm − tolérance du bord gauche ou droit → erreur | Erreur | S1, S2 ; S10, S11 pour le CPE |
| R09 | En-tête et pied de page à 1,25 cm du bord | Texte à moins de 1,25 cm − tolérance du bord haut ou bas → erreur | Erreur | S1, S2 ; S10, S11 pour le CPE |
| R10 | Pas de retrait en début de paragraphe | Premières lignes décalées de plus de 5 pt par rapport aux lignes suivantes, de façon récurrente → avertissement | Avertissement | S1, S2 ; S10, S11 pour le CPE |
| R11 | Format A4 | Taille de page différente de l'A4 au-delà de la tolérance → erreur | Erreur | S1, S2 ; S10, S11 pour le CPE |
| R12 | Pagination | Aucun numéro de page détecté dans les parties → avertissement. Pour le CPE, le détail précise que la recommandation vient du jury d'un autre concours (CAPES interne de lettres) et qu'elle est donnée comme bonne pratique | Avertissement | S8 |
| R13 | Texte en noir | Texte coloré dans les parties → avertissement. Pour le CPE, même précision (CAPES interne d'arts plastiques) | Avertissement | S7 |
| R14 | Pas de sommaire | Titre « Sommaire » ou « Table des matières » (ligne courte qui commence par le mot), ou au moins 3 lignes courtes consécutives terminées par un numéro de page croissant, avec points de suite ou tabulation → avertissement. Le mot cité dans une phrase est ignoré | Avertissement | S5, S7 |
| R15 | Pas de CV | « CV » ou « Curriculum vitae » en titre → avertissement. Cité dans une phrase → info : « Citer un curriculum vitae dans le texte est possible. En revanche, les jurys demandent de ne pas joindre de CV au dossier. » | Avertissement ou info | S5, S7 ; S5, S7, S11 pour le CPE |
| R16 | Pas de lettre de recommandation ni de rapport d'inspection | « lettre de recommandation », « rapport d'inspection », « visite-conseil » en titre, dans les annexes ou en tête d'un bloc (document probablement joint) → erreur. Cité dans le texte des parties 1 et 2 → info : « Mentionner une visite ou une inspection est possible. En revanche, joindre un rapport d'inspection, de visite-conseil ou une lettre de recommandation écarte le dossier. » | Erreur ou info | S9 ; S9, S11 pour le CPE |
| R17 | Liens et QR codes non lus | URL dans le texte ou annotations de lien → avertissement | Avertissement | S6 |
| R18 | HGGSP en histoire-géographie | Si discipline = histoire-géographie et « HGGSP » présent dans la partie 2 ou les annexes → avertissement. Une mention dans la partie 1 (parcours) est ignorée | Avertissement | S5 |
| R19 | Nom du fichier | Ne ressemble pas à NOM_Prénom.pdf → avertissement | Avertissement | S4 |

Les seuils marqués « approximatif » doivent être calibrés sur les fichiers de test réels avant la mise en ligne. En cas de doute sur la fiabilité d'une mesure, la règle reste en avertissement.

## 6. Checklist manuelle (affichée dans le rapport)

- [ ] La page de couverture est celle de l'année 2027, téléchargée dans mon espace Cyclades (S2, S3).
- [ ] J'ai signé le dossier (S5, S6).
- [ ] La discipline de ma séquence est celle choisie à l'inscription (S5). Point absent pour le CPE, qui n'a pas de discipline.
- [ ] J'atteste sur l'honneur l'authenticité de toutes les informations (S2).
- [ ] Mes annexes sont 1 ou 2 exemples liés à la situation décrite et ne prolongent pas l'analyse (S2, S5).
- [ ] Mes annexes en image (pages scannées, photos) ne contiennent ni CV, ni lettre de recommandation, ni rapport d'inspection ou de visite-conseil, ni lien ou QR code : l'outil ne lit pas le texte des images (S5, S7, S9, S6, sources de R15 à R17). Le rapport cite les pages d'annexes sans texte quand il y en a.
- [ ] Les élèves sont anonymisés dans le texte et les annexes (S5, S7).
- [ ] Chaque citation est entre guillemets et référencée (S5).
- [ ] J'ai vérifié la pagination après l'export en PDF (S5).
- [ ] Je dépose avant le jeudi 3 décembre 2026 à 23 h 59, rubrique « Mes justificatifs » (S3).

## 7. V1.5 (payante) — à ne pas développer avant la mise en ligne de la V1

- **Relecture critique** : retours organisés selon les six critères officiels (pertinence du choix, maîtrise des enjeux, structuration, prise de recul, justification des choix, qualité de l'expression) et les constats des rapports de jury de la discipline.
- **Correction de langue** : suggestions sur les phrases du candidat, acceptées une par une, sans ajout de contenu.
- **Préparation de l'oral** : questions probables du jury sur le dossier.
- **Interdits** : rédiger un paragraphe, une partie ou une séquence ; proposer des formulations types communes à plusieurs utilisateurs.
- **Paiement** : Stripe Checkout, paiement unique, 39 € (relecture) et 59 € (relecture + oral).
- **Données** : envoi du texte à l'API après consentement explicite, aucun stockage, aucune réutilisation.

## 8. Critères d'acceptation de la V1

- Le fichier de test conforme ne produit aucune erreur.
- Chaque fichier de test non conforme déclenche la règle attendue, et seulement les règles attendues.
- Analyse d'un PDF de 18 pages en moins de 5 secondes sur un ordinateur portable courant.
- Fonctionne sur les dernières versions de Chrome, Firefox, Safari et Edge ; affichage correct sur mobile.
- Aucune requête réseau ne transmet le PDF (vérifié dans les outils de développement).
- Score d'accessibilité Lighthouse ≥ 95.

## 9. Pages et contenus de la V1

- Accueil.
- Vérificateur.
- « Les règles officielles du RAEP » : chaque règle, expliquée simplement, avec sa source. Page utile aux candidats et au référencement.
- Une page par concours visé (ajout du 11 novembre 2026), pour le référencement : `/capes-interne/`, `/caplp-interne/`, `/capet-interne/`, `/caer/` (CAER-CAPES, CAER-CAPLP, CAER-CAPET), `/cpe-interne/`. Chaque page : un titre ciblé, les règles de forme avec leurs sources (celles du CPE sur sa page), ce qui varie selon la section, les erreurs relevées par les jurys, un lien vers le vérificateur. Aucune règle propre à une page sans source : quand un concours n'a pas de rapport de jury lu en entier (CAPLP, CAPET), la page reprend les constats des jurys du CAPES interne et le dit. Les pages sont reliées depuis « Les règles officielles du RAEP » et depuis le pied de page de tout le site (« Par concours »).
- Confidentialité : ce qui est traité, où, ce qui n'est jamais collecté, l'inscription facultative par e-mail (Brevo) quand elle est active, et le questionnaire (Tally pour la collecte, Brevo pour l'envoi des e-mails) quand son adresse est renseignée.
- Questionnaire sur les besoins pour l'oral (ajout du 7 décembre 2026) : `/questionnaire/`, non indexée et hors du sitemap. Titre « Vos besoins pour l'oral (questionnaire de 3 minutes) », trois puces (10 questions, presque tout en clics ; −15 % sur le premier achat au lancement des outils payants ; le guide gratuit des questions du jury sur le dossier, dès sa sortie), bouton-lien « Répondre au questionnaire » vers le formulaire Tally, mention d'hébergement et d'indépendance, lien vers la politique de confidentialité. Le paramètre `?src=` (lettres, chiffres et tiret, 20 caractères au plus, sinon ignoré) est transmis à Tally en `?source=` ; sans lui, `source=site`, y compris sans JavaScript. Encarts : sur l'accueil (`?src=accueil`) et dans le rapport, après l'encart d'inscription du haut (`?src=rapport`, nouvel onglet) ; liens courts sous le bouton du hero (`?src=accueil-hero`) et en fin d'accueil (`?src=accueil-fin`). Réponses envoyées sans adresse e-mail : supprimées 12 mois après la clôture, le 31 janvier 2028. Adresse vide ou date de fin passée (`SITE.questionnaire`) : la page dit « Le questionnaire est fermé. Merci à tous ! » et les encarts et liens disparaissent, sans nouveau déploiement.
- Mentions légales.
- Page 404.
- Référencement : titre et description par page, adresse canonique, balises Open Graph, sitemap, robots.txt, favicon.

## 10. Sources

| Code | Source |
| --- | --- |
| S1 | Les épreuves du CAPES interne, section lettres — https://www.devenirenseignant.gouv.fr/les-epreuves-du-capes-interne-section-lettres-565 |
| S2 | Conseils pour l'épreuve de RAEP de certains concours internes — https://www.devenirenseignant.gouv.fr/conseils-pour-l-epreuve-de-reconnaissance-des-acquis-de-l-experience-professionnelle-raep-de-1124 |
| S3 | Calendrier des concours du second degré, session 2027 — https://www.devenirenseignant.gouv.fr/le-calendrier-des-concours-de-recrutement-d-enseignants-du-second-degre-de-la-session-2027-1562 |
| S4 | Note de service, BO n° 36 de 2026 — https://www.education.gouv.fr/bo/2026/Hebdo36/MENH2622420N |
| S5 | Rapport de jury CAPES interne histoire-géographie 2026 — https://www.devenirenseignant.gouv.fr/media/20558/download |
| S6 | Rapport de jury CAPES interne mathématiques 2026 — https://www.devenirenseignant.gouv.fr/media/20992/download |
| S7 | Rapport de jury CAPES interne arts plastiques 2026 — https://www.devenirenseignant.gouv.fr/media/20876/download |
| S8 | Rapport de jury CAPES interne lettres 2026 — https://www.devenirenseignant.gouv.fr/media/21286/download |
| S9 | Rapport de jury CAPES interne SES 2025 — https://ses.ens-lyon.fr/fichiers/enseigner/rapport-de-jury-capes-interne-2025.pdf |
| S10 | Les épreuves du concours interne de recrutement de conseillers principaux d'éducation — https://www.education.gouv.fr/les-epreuves-du-concours-interne-de-recrutement-de-conseillers-principaux-d-education-12956 |
| S11 | Rapport de jury CPE interne 2026 — https://www.education.gouv.fr/sites/default/files/document/rapport-du-jury-du-concours-interne-de-recrutement-de-cpe-de-la-session-2026-518831.pdf |

Le contenu de devenirenseignant.gouv.fr est sous licence etalab-2.0 (réutilisation libre avec mention de la source).
