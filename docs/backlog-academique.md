# CareerMatch AI — Backlog académique

Le périmètre de la soutenance est le générateur de CV assisté par Ollama. Le scénario principal couvre la saisie du parcours, la génération du brouillon, la validation des suggestions et l’export PDF. La recherche d’emploi en Tunisie peut être présentée brièvement après ce scénario.

**P0** correspond aux exigences et aux livrables de remise. **P1** couvre la qualité et la préparation de la soutenance. **P2** correspond aux extensions qui peuvent être présentées si le parcours principal est prêt.

Le backend passe la vérification TypeScript et ses 48 tests automatisés. Une session en navigateur avec Ollama a validé le résumé, son application et son annulation sur un profil fictif.

## P0 — Exigences et livrables

| Réf. | Tâche | État actuel | Critère de fin et preuve |
| --- | --- | --- | --- |
| AC-01 | Empêcher l’envoi de données personnelles brutes à Ollama | Validé par les tests de transport. Les requêtes envoient uniquement des termes issus du catalogue serveur. | Vérifier le corps HTTP complet, y compris le schéma JSON, pour le résumé, les expériences, les projets, l’import PDF et l’analyse d’offre. Les fixtures couvrent les tiers inconnus, employeurs, établissements, coordonnées, dates, adresses et identifiants. |
| AC-02 | Vérifier les affirmations avant affichage | Implémenté et testé en français et en anglais. Les suggestions qui introduisent un métier, un chiffre, une compétence ou un terme de fond absent sont écartées. | Rejouer le cas développeur visant un poste comptable et les cas de compétences et de résultats inventés. La comparaison et l’approbation restent explicites. |
| AC-03 | Valider la sortie structurée du résumé | Implémenté et testé. Trois phrases distinctes, mots-clés issus du profil et refus des champs inattendus. Après rejet du texte généré, le résumé de secours peut reprendre trois compétences vérifiées. | Tester aussi un profil avec trop peu de termes reconnus. Le serveur demande un complément avant de consommer le quota. |
| AC-04 | Vérifier les erreurs de bout en bout | Tests backend et Chromium avec erreurs HTTP simulées. | Tester 403, 429, 502, 503 et 504. Le message correspondant est visible, le bouton est réactivé et le brouillon reste éditable. Ollama local fonctionne sans clé API. |
| AC-05 | Préparer un dépôt source reproductible | Vérifié dans deux clones temporaires. Les 10 migrations PostgreSQL, le démarrage NestJS, la compilation et les tests navigateur sont passés. | Utiliser les branches de remise des deux dépôts. Relancer les étapes des README avec ses propres variables d’environnement. |
| AC-06 | Rédiger le rapport technique | Rapport Word rédigé. Couverture et contributions à compléter. | Présenter l’architecture React, NestJS, PostgreSQL et Ollama, le flux des données, les choix de modèles et d’API, les prompts, la validation, les tests et leurs limites. Ajouter captures sur données fictives et références aux commits. |
| AC-07 | Préparer la démonstration dans le navigateur | Parcours à rejouer sur l’état final. | Avec un profil fictif, saisir le parcours, générer le brouillon, obtenir une suggestion, l’appliquer puis l’annuler, approuver et exporter le PDF. Présenter un cas d’échec et vérifier que le brouillon reste accessible. Terminer en 15 minutes. |
| AC-08 | Documenter le modèle et les prompts | Prompt et configuration présents dans le code. | Présenter le modèle utilisé pendant la démo, un exemple réel de prompt et son entrée filtrée, le JSON reçu, les règles de validation et la décision d’affichage. |

### Preuve de validation AC-01

La projection est effectuée par NestJS avant tout appel à Ollama. Les champs envoyés sont fixes et leurs valeurs sont composées de termes professionnels prédéfinis. Une section sans terme reconnu ne déclenche aucun appel et ne consomme aucun quota. L’import PDF sans compétence reconnue renvoie une liste vide. L’éditeur et l’export PDF conservent les données nécessaires au CV.

Dans `backend`, exécuter `npm.cmd test -- --runInBand ai.service.spec.ts`. Le test intercepte `fetch`, vérifie le JSON complet et contrôle qu’aucune valeur de test ne passe. Les suggestions basées sur des compétences hors catalogue peuvent être moins précises.

## P1 — Qualité et soutenance

| Réf. | Tâche | État actuel | Critère de fin et preuve |
| --- | --- | --- | --- |
| AC-09 | Contrôler la cohérence du CV | Un avertissement signale une fin d’expérience future. | Vérifier fin antérieure au début, expérience en cours, formation en cours et diplôme en double. Préserver les dates prévisionnelles légitimes. |
| AC-10 | Mesurer la qualité et la latence | À mesurer sur le modèle local. | Tester au minimum six profils fictifs couvrant les deux langues, un profil incomplet et un métier cible éloigné. Relever le temps de génération et les erreurs factuelles. Documenter le matériel utilisé et publier le tableau dans le rapport. |
| AC-11 | Préparer les supports et la répartition du groupe | À renseigner par l’équipe. | Prévoir une diapositive pour le problème, l’architecture, la confidentialité, le prompt, les résultats et les limites. Identifier les contributions réelles de chaque membre dans Git. Répéter avec tous les membres et préparer les réponses sur le choix du modèle et la validation. |

## P2 — Extensions

| Réf. | Tâche | Critère de fin |
| --- | --- | --- |
| AC-12 | Démontrer la recherche d’emploi en Tunisie | Montrer comment les préférences influencent une recherche et distinguer les offres réellement trouvées, l’absence de résultats et une source indisponible. |
| AC-13 | Déployer une démonstration accessible | Si l’environnement le permet, servir le parcours depuis une URL avec des profils fictifs et vérifier l’accès depuis un second poste. Documenter la configuration utilisée. |

## Ordre de réalisation

1. Inclure les tests AC-01 à AC-04 dans le rapport puis rejouer la démo avec le modèle réel.
2. Rejouer le parcours complet et le démarrage depuis un clone propre. Finaliser le rapport avec les résultats observés.
3. Répéter la soutenance de 15 minutes. Prévoir 2 minutes pour le besoin, 6 pour le parcours CV, 4 pour le modèle et les tests, puis 3 pour le PDF, les limites et les contributions.
4. Confirmer les jalons avec l’enseignant. Le sujet est validé en semaine 1, le point intermédiaire a lieu en semaine 3 et la remise en semaine 7. Le groupe compte 5 à 6 étudiants, tous présents à la soutenance.
