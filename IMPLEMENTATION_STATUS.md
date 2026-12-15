# Bilan de mise en œuvre

**Build de recette généré. IA réelle non validée.** Le dépôt initial était vide. Les spécifications jointes sont conservées dans specs/. L’installation réelle et la recette humaine restent nécessaires avant un usage interne.

## Parcours réalisé

1. React, TypeScript strict, Vite pour le panneau, esbuild pour deux scripts autonomes MV3. Le service worker configure l’action. Le panneau appelle directement les API Chrome et garde les images en mémoire.
2. Injection à la demande, sélection souris et clavier, identité d’onglet, fenêtre, document, nonce, route et version de contexte. Le panneau vérifie la session toutes les 500 ms au repos. La sélection expire si le panneau cesse de répondre. Le build demo est séparé.
3. Schéma Zod, résolution par registre local, vérifications de portée, parenté et cycle, liste CSS fermée, création inerte, lots réversibles, détection conservatrice des mutations externes. En cas de conflit, recharger plutôt qu’écraser les changements de la page.
4. ChromeAIProvider dans le panneau, disponibilité par langue, téléchargement, arrêt, réponse JSON contrainte et nouvelle validation dans le script de contenu. Le modèle est libéré après chaque demande. Les derniers échanges actifs sont bornés.
5. Journal par cible et propriété, écarts nets, positions, déclarations et observations, avertissements, comparaison de cadrage, composition Canvas et téléchargement PNG et Markdown. Repli sur les images séparées en cas d’échec de composition.
6. Tests négatifs et parcours intégré sur fixture, documentation de recette et permissions minimales.

## Résultats dans le cloud

| Vérification | Résultat |
| --- | --- |
| npm ci, npm run build, npm run demo | Réussis sur Node 24.22.3 et npm 11.19.1 |
| npm run dev | Fixture servie par HTTP, titre contrôlé |
| npm run typecheck et npm run lint | Réussis |
| npm test | 29 tests Vitest réussis et deux scripts Playwright réussis |
| Contrôle des builds | Les ressources du manifeste et du HTML sont présentes. Opération fixe uniquement dans demo |
| Chargement MV3 natif | Bloqué par la politique administrateur de Chromium 156 pendant la configuration |
| Documentation Chrome en ligne | Accès refusé HTTP 403. Types Chrome et dom-chromium-ai vérifiés à la compilation |

Les contrats testent les plans malformés, CSS, limites, filtres, Markdown, cadrage et le provider avec doublures. Le test navigateur exerce le DOM réel, la sélection, l’identité des nœuds, les annulations, le retour arrière après échec tardif, la grille, les variables, les ajouts inertes, les protections et un re-render. Aucune requête supplémentaire observée sur cette fixture. Le test intégré pilote le panneau compilé de démonstration et le script de page dans deux pages Chromium. Les API Chrome sont simulées, les images proviennent de Playwright. Le test contrôle le passage de 16 à 22 px, l’aperçu, les images, le Markdown et le reset.

## Limites et suite de recette

- À vérifier sur Chrome autorisé selon le [README](README.md) et [la recette](specs/06-tests-delivery.md) — installation, ouverture native, permissions, changement d’onglet, cycle de vie, presse-papiers, fichiers, modèle réel, qualité des prompts, langues, taille du schéma acceptée et performances. Aucun test métier sur intranet ou utilisateur réel.
- La capture Chrome cible la fenêtre active. Les vérifications avant et après et le rejet sur changement d’onglet réduisent les courses sans rendre atomiques la vérification et la capture. Défilement et zoom doivent être rétablis manuellement.
- L’observation de la zone peut refuser des modifications indépendantes dans cette zone. Les changements CSS externes, transitions et contenus dynamiques peuvent compliquer l’attribution des écarts. Les sélecteurs restent indicatifs. Les structures ajoutées sont résumées et les textes filtrés peuvent perdre des détails.
- Les protections ne constituent pas une isolation de l’application. Les pages non fiables, les données sensibles et le déploiement généralisé sortent de la recette actuelle. Les fonctions P1 avancées restent hors de ce premier build.
