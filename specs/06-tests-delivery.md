# 06 — Implémentation, recette et livraison

## Jalons (tranches verticales, testables)
1. Scaffold : build MV3 chargeable, Side Panel, accès activeTab, messages, fixture HTML locale (serveur HTTP de dev uniquement), permissions minimales, README provisoire.
2. Sélection et session : overlay, clavier, registre, contexte limité, changement d'onglet/route, capture originale. Une opération déterministe `setStyle` fonctionne, est annulable et apparaît dans le rapport.
3. Moteur complet : schéma, validateurs de sécurité, opérations fermées, inverses, transactions, rollback, undo/redo et aperçu Original/Proposition. Fixtures grille de cartes, tableau de données, toolbar, zone formulaire protégée, SPA avec re-render.
4. IA : disponibilité réelle, téléchargement et annulation, prompt structuré, contexte actualisé, erreurs, vrai ChromeAIProvider. Vérification manuelle des prompts simples puis structurels. Provider test injecté uniquement dans le build/test dédié.
5. Handoff : diff net, métadonnées, capture finale cadrée, Canvas PNG, clipboard, fichiers, Markdown déterministe. Pas de génération libre des faits techniques.
6. Durcissement : risques de course, tests négatifs, a11y, gestion des conflits SPA, vérification absence réseau induit par l'extension, documentation, build final et procédure de déploiement interne.

## Tests unitaires obligatoires
- Parsing strict du plan, champs inconnus, types erronés, JSON invalide, tailles/depth limites, cible hors périmètre, ID inconnu, action inconnue, insertion unsafe, CSS url/obfuscation et propriétés rejetées.
- Diff cumulatif : A→B→C, A→B→A, undo/redo, abandon redo après nouveau lot, insert→remove, move→move inverse, modifications de nœud supprimé, valeurs calculées vs déclarées, tokens CSS, regroupement des cibles sans confusion.
- Markdown : échappement, URLs nettoyées, absence de données de formulaire, warnings de simulation, valeurs manquantes, Unicode et français.
- Validation et formatage des métadonnées de capture, comparaison de cadrage, état invalide de session.

## Tests d'intégration navigateur (fixtures)
Les tests DOM purs peuvent utiliser jsdom si pertinent, mais cascade réelle, layout, capture et interaction exigent Chromium/Chrome. Ne pas assimiler les deux.

| Scénario | Résultat attendu |
| --- | --- |
| Ouvrir panel et sélectionner une carte | Overlay fiable, clic de sélection non transmis, contexte limité |
| Changer titre 16→22→18px | Écran mis à jour ; rapport 16→18 ; undo et redo corrects |
| Transformer grille en liste | Layout réel, styles et mouvements cohérents ; screenshot comparable |
| Ajouter bouton Exporter | Bouton inerte, aucune soumission ni requête induite, rapport signale simulation |
| Supprimer puis annuler un élément autorisé | Même nœud réinséré au bon endroit, listeners existants préservés si applicables |
| Plan avec opération valide puis invalide | Aucun état partiellement appliqué ; rollback ou erreur explicite |
| Re-render SPA pendant génération | Plan obsolète rejeté, pas de modification d'une autre cible |
| Réordonner onglets / navigation / fermeture du panel | Pas de capture ou mutation hors session ; récupération/reset explicite |
| Changer scroll/zoom/taille avant export | Restauration du cadrage ou refus explicite de comparaison fiable |
| Modèle indisponible / téléchargement refusé / erreur | Message actionnable ; pas de service cloud ni de mock silencieux |
| Page avec injection de prompt dans son texte | Instructions de page sans effet sur les permissions/opérations |
| DOM avec champ mot de passe et autres valeurs de formulaire | Aucune valeur dans le contexte ou rapport ; avertissement screenshot |
| Export PNG et Markdown | Fichiers lisibles, clipboard ou fallback, captures sans overlay |
| Annuler toutes les modifications | DOM restauré dans la mesure vérifiable, diff vide |

## Recette humaine sur Chrome réel
- Charger le build unpacked via `chrome://extensions`, mode développeur. Sur une fixture synthétique HTTP, ouvrir le side panel, activer le modèle local si disponible, appliquer 3 prompts simples et 2 structurels, itérer, undo/redo et exporter. Mesurer latence et vérifier visuellement les images et valeurs. Tester le français.
- Sur une SPA de recette autorisée, reproduire une modification simple et un re-render. Vérifier qu'aucun changement backend n'est déclenché par l'extension (instrumentation fixture/réseau et contrôle de l'application). Ne pas utiliser de données internes pour les tests automatisés ou snapshots versionnés.
- Le PM réalise un scénario sans CSS ; un développeur reçoit uniquement les exports et explique la demande, les valeurs et les limites. Objectif indicatif : moins de deux minutes pour une modification simple après préparation du modèle.

## Definition of done
- `npm install` (ou gestionnaire choisi + lockfile), `npm run dev`, `npm run build`, `npm run typecheck`, `npm run lint`, `npm test` ou équivalents documentés.
- Manifest et assets valides ; chemin du dossier unpacked indiqué ; build autonome, sans réseau obligatoire pour l'inférence (hors téléchargement initial du modèle par Chrome).
- Fonctionnalités P0 disponibles et erreurs explicites ; pas de TODO masquant un chemin principal ; journal et rapports exacts ; permissions justifiées.
- README : installation, modèle local/prérequis, utilisation, limites, confidentialité, test, dépannage et désinstallation/reset. `IMPLEMENTATION_STATUS.md` : jalons, décisions, résultats des commandes, scénarios exécutés/non exécutés et risques restants.
- Si Gemini Nano indisponible dans l'environnement Codex, livrer le provider réel correctement implémenté et testé par mocks contractuels, avec procédure de recette manuelle. Statut « IA réelle non validée » jusqu'au test réel ; ce n'est pas une validation complète de la V1.
