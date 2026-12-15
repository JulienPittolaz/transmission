# UI Assistant — instructions permanentes pour Codex

## Mission
Construire une extension Chrome interne permettant à un product manager (PM), un contributeur ou un développeur de modifier visuellement une interface web existante en langage naturel, puis de communiquer une proposition à son équipe à l'aide de captures avant/après et d'un rapport technique Markdown fidèle aux modifications effectivement appliquées.

Ce n'est pas un SaaS. Pas de compte, abonnement, serveur, analytics, partage distant ni intégration Git/Jira en V1. Le produit est un outil de communication interne, non un générateur de code de production.

## Documents à lire avant de coder
- `PROMPT.md` : mission d'implémentation et méthode de travail.
- `specs/01-product.md` : périmètre, UX, parcours.
- `specs/02-architecture.md` : architecture, modules et cycle de vie.
- `specs/03-ai-dom.md` : contexte, IA, contrat des opérations et moteur DOM.
- `specs/04-handoff.md` : journal, diff net, captures, export.
- `specs/05-security.md` : sécurité, confidentialité, limites.
- `specs/06-tests-delivery.md` : tests, jalons et définition de fini.

## Règles non négociables
1. Utiliser TypeScript strict, Manifest V3, React pour le side panel, build local reproductible. Préférer les dépendances minimales et les API navigateur aux abstractions lourdes.
2. IA locale Chrome Prompt API (`LanguageModel`, Gemini Nano), sans transmission réseau des données métier. Détection de capacité réelle, pas de faux fallback. Un provider déterministe de test est autorisé uniquement en mode développement explicitement signalé.
3. Aucune exécution de JavaScript généré par l'IA, aucun `eval`, `new Function`, code distant ni HTML brut non contrôlé. Les sorties IA sont des données non fiables, validées par schéma et par règles runtime. Les opérations sont limitées à une grammaire fermée.
4. Ne jamais provoquer volontairement une action métier réelle (clic, soumission, appel API, écriture serveur). Les pages restent sous le contrôle de leur application : ne jamais promettre une isolation absolue sur un site arbitraire. Toute modification est locale, éphémère et explicitement déclenchée par l'utilisateur.
5. Le rapport technique doit être calculé à partir du journal et des observations du navigateur, pas inventé par un LLM. Distinguer intentions, valeurs CSS écrites, valeurs observées et données simulées.
6. Ne jamais exposer silencieusement de secrets, valeurs de formulaire, données personnelles, captures ou contenu intranet. Permissions minimales, pas de télémétrie, pas de persistance durable par défaut.
7. Ne pas présenter comme réussi un test non exécuté. Documenter les limites et les API indisponibles. Ne pas remplacer une fonctionnalité essentielle par un mock silencieux.

## Conventions
UI et documentation utilisateur en français ; identifiants, code et tests en anglais. Messages d'erreur actionnables. Respecter l'accessibilité clavier, les contrastes et les états de focus. Ne pas toucher au dépôt de l'application cible. Respecter les conventions du dépôt existant si elles ne contredisent pas les exigences ci-dessus.
