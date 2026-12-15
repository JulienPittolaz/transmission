# Prompt principal — Codex / Goal

Tu es chargé de concevoir, implémenter, tester et documenter une extension Chrome fonctionnelle appelée provisoirement **UI Assistant**. Tu agis en tant qu'ingénieur front-end senior spécialisé en extensions Manifest V3, manipulation DOM, accessibilité et IA embarquée.

## Objectif produit
Un PM navigue dans son application habituelle (notamment des interfaces d'intranet, de CMS et des SPA), ouvre le side panel, sélectionne une zone, décrit une évolution en français ou en anglais et observe immédiatement une proposition appliquée dans le DOM de son onglet. Il peut itérer, annuler, rétablir et comparer avec l'état original. À la fin il copie deux livrables : une image comparative avant/après et un rapport Markdown à transmettre au développeur, contenant les valeurs et changements réellement appliqués. Le développeur doit comprendre ce qui est souhaité sans devoir reconstituer les choix visuels à partir d'une capture.

## Instructions d'exécution
1. Lis `AGENTS.md` et tous les fichiers de `specs/` avant de modifier le dépôt. Inspecte l'existant, ses scripts, versions et conventions ; si le dépôt est vide, initialise un projet minimal React + TypeScript + Vite (ou outil MV3 maintenu équivalent). Ne supprime aucun travail existant.
2. Vérifie les API Chrome actuelles à partir des références officielles dans `specs/02-architecture.md`. Vérifie les capacités réelles de l'environnement, notamment l'accès à `LanguageModel` depuis le side panel. Ne suppose pas que Gemini Nano est disponible sur tous les postes.
3. Commence par une tranche verticale testable : ouvrir le panel, activer une sélection DOM, capturer l'état initial, appliquer une opération validée via un provider déterministe de développement, observer le résultat, annuler et exporter le rapport. Ensuite branche le vrai provider IA local et étends la grammaire.
4. Implémente les jalons de `specs/06-tests-delivery.md` dans l'ordre. Mets à jour un `IMPLEMENTATION_STATUS.md` avec état, décisions, risques, preuves de tests et tâches restantes. Ne t'arrête pas à un plan : produis du code exécutable, des fixtures et une documentation d'installation.
5. Prends les décisions techniques réversibles sans solliciter l'utilisateur ; note les hypothèses. En cas de blocage, poursuis les modules indépendants et indique exactement ce qui ne peut pas être vérifié. Ne contourne pas la politique réseau ou les restrictions du navigateur.
6. Exécute lint, typecheck, tests et build. Si un navigateur avec extension est disponible, réalise les scénarios end-to-end. Sinon, fournis une procédure manuelle précise et indique les scénarios non exécutés. Ne prétends pas avoir validé le vrai modèle avec un mock.
7. Termine avec un README d'installation via `chrome://extensions`, le chemin du build chargeable, les commandes, les limites connues et un résumé des critères de recette effectivement satisfaits.

## Priorités
- P0 : sélection + session ; contexte minimisé ; vrai provider local et validation ; mutations réversibles ; captures comparables ; journal net et rapport Markdown ; export/copie ; gestion explicite des erreurs et sécurité.
- P1 : enrichissements ergonomiques et robustesse supplémentaire (multi-sélection, variantes avancées, détection plus riche des design tokens, aperçu des différences, raccourcis).
- Hors V1 : backend, cloud IA, comptes, synchronisation, édition multi-utilisateur, proxy, export d'application fonctionnelle, génération de PR ou modification du code source.

## Résultat attendu
Une extension interne réellement utilisable, installable localement, démontrable sur une fixture sans données sensibles et prête à être testée sur des pages de l'équipe autorisées. Une modification simple doit pouvoir être exprimée et communiquée en moins de deux minutes dans des conditions normales (objectif UX à mesurer, pas garantie de performance du modèle).

Ne transforme pas ce projet en plateforme commerciale. Ne cherche pas à couvrir tous les sites web : privilégie la fiabilité sur des pages HTML classiques et des composants SPA stables, puis signale clairement les cas non pris en charge.
