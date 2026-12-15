# 04 — Journal, diff, screenshots et developer handoff

## Journal de vérité
Le journal est alimenté exclusivement par le moteur à partir d'opérations effectivement appliquées. Un lot contient ID, date, intention utilisateur filtrée, état, opérations et inverses, observations et warnings. Capturer l'état initial de chaque propriété/élément au premier changement (avant toute mutation du lot, si possible dès enregistrement de la cible) ; noter si la référence est relative à un état intermédiaire ou si la page a changé indépendamment. Ne pas inférer un ancien état inconnu.

Pour un style : ID stable de la cible, libellé, sélecteur CSS lisible si disponible, nombre d'éléments, propriété, déclaration inline initiale (valeur, priorité, présence), valeur calculée initiale, déclaration écrite finale, valeur calculée finale, unité/token, viewport et warnings. Le journal interne peut aussi conserver les références DOM nécessaires aux inverses ; celles-ci ne doivent pas figurer dans les exports.

Pour une structure : type, cible, parent/position avant et après, description du nœud ajouté/supprimé, éventuelle structure statique assainie, caractère simulé. Pour un texte : avant/après filtrés, pas de valeur de formulaire sensible. Les sélecteurs sont des indices DOM et non des chemins de composants ou fichiers source vérifiés.

## Diff net cumulatif
Calculer le delta entre l'état de départ et l'état final des transactions actives (exclure les lots annulés et la branche redo). Ne pas lister toutes les hésitations. Exemple 16 → 22 → 20 → 18px : rapport 16 → 18px. Si la valeur revient exactement à son état initial, aucune différence nette. Un nœud ajouté puis supprimé disparaît du diff ; un nœud ajouté puis déplacé est décrit à sa position finale ; les modifications d'un nœud supprimé sont absorbées par la suppression ; les changements des clones ne se confondent pas avec leurs originaux. Un déplacement revenu au même parent/position ne compte pas. Comparer présence/priorité de déclarations, pas uniquement styles calculés. Distinguer les effets indirects constatés (héritage/layout) des valeurs explicitement écrites. Ne pas produire un diff pour une observation attribuable à la page et non à l'extension ; indiquer un conflit si attribution incertaine.

Groupement lisible par composant/élément et propriété, regrouper les sélecteurs similaires seulement si les changements sont réellement identiques. Pour `getComputedStyle`, indiquer que la valeur est observée à un viewport donné : `width: 342px` calculé ne veut pas dire qu'il faut coder `width: 342px`. Préserver les unités relatives, `var(--token)` et valeurs déclarées. Ne jamais inventer de token ou de valeur source non inspectée.

## Captures
- Initiale : après stabilisation du panneau (son ouverture peut changer la largeur de la page), avant première mutation, même viewport, même position de scroll et même onglet/document ; enlever overlays, surlignages, menus de sélection. Attendre le rendu et si nécessaire les polices avec timeout raisonnable. Métadonnées : largeur/hauteur CSS, résolution PNG, devicePixelRatio, zoom si accessible, scroll X/Y, identité du document, horodatage et route filtrée.
- Finale : seulement sur action explicite d'export, masquer overlays, vérifier l'onglet actif et l'identité avant/après, restaurer le cadrage initial si possible (sans simuler de navigation), attendre le rendu, capturer via `chrome.tabs.captureVisibleTab`. Ne jamais capturer un autre onglet en réponse à une course. Si viewport, route, scroll ou zoom diffèrent de façon non résoluble, afficher l'avertissement et exiger un nouveau cadrage/nouvelle session pour une comparaison présentée comme fidèle. Ne pas prétendre que le contenu dynamique est figé ; l'état initial enregistré reste la référence.
- V1 : zone visible uniquement, pas de stitching pleine page. Captures PNG natives sans redimensionnement individuel ; composer côte à côte (ou verticalement si trop large) via Canvas, étiquettes « Avant » / « Après », fond neutre, sans déformation. Vérifier les limites mémoire/canvas ; conserver les deux PNG séparés si la composition échoue. Respecter le quota de capture et restaurer l'overlay si nécessaire.
- Si l'utilisateur veut changer de cadrage, proposer de démarrer une nouvelle session ; ne pas recapturer un faux original depuis un DOM déjà muté. Possibilité d'annuler proprement les modifications et redémarrer.

## Export
Aperçu explicite avant copie, téléchargement `avant.png`, `apres.png`, `comparaison.png`, `modifications.md` (préfixe horodaté et slug sans données sensibles si utile). Copier PNG comparatif via Clipboard API `ClipboardItem` si supporté et sur geste utilisateur ; copier Markdown via `writeText`. Gérer refus et proposer téléchargement. Aucune copie automatique, aucun upload, pas de lien public.

## Rapport Markdown — format de référence
Les valeurs suivantes sont fictives et illustrent le format, pas des données codées en dur. Le rapport réel doit être déterministe, généré même si l'IA est indisponible après application. Le résumé métier peut être reformulé localement par IA en option, mais les valeurs, opérations, warnings et faits ne viennent jamais d'une génération libre. Par défaut conserver la demande utilisateur filtrée et un résumé déterministe.

```markdown
# Évolution de la liste d'actualités

Page : /actualites (URL nettoyée)
Viewport : 1280 × 800 CSS px — zoom 100 %

## Intention
Afficher les actualités en liste verticale, avec les images à gauche et les dates à droite.

## Modifications structurelles
- `.news-list` : grille réorganisée en liste verticale.
- `.news-card__date` : déplacée après le bloc titre/description (3 cartes).

## Styles appliqués
| Cible DOM | Propriété | Avant (observé) | Après (déclaré) | Après (observé) |
| --- | --- | --- | --- | --- |
| `.news-list` | display | grid | flex | flex |
| `.news-list` | flex-direction | row (non applicable à grid) | column | column |
| `.news-list` | gap | 16px | var(--spacing-lg) | 24px |
| `.news-card__title` | font-size | 16px | 18px | 18px |
| `.news-card__title` | font-weight | 400 | 600 | 600 |
| `.news-card__image` | width | 96px | 120px | 120px |
| `.news-card__image` | object-fit | fill | cover | cover |

## Contenus modifiés / ajoutés
- Aucun.

## Limites et points à vérifier
- Proposition locale, non intégrée au code source.
- Responsive non vérifié hors du viewport capturé.
- Les sélecteurs sont des repères ; adapter au composant et au design system.
- Aucune logique métier ou API n'a été implémentée.
```

Si un bouton Exporter est ajouté, le rapport mentionne « bouton fictif, comportement/API/permissions à définir », sans affirmer qu'une API est nécessaire ou existante. Si une cascade empêche le rendu souhaité, afficher les valeurs écrites/observées et le warning. Escape des tables Markdown (pipes, retours ligne, backticks) ; limiter les longueurs ; filtrer URL, tokens et textes sensibles. Les métadonnées non disponibles sont « non vérifié », pas des valeurs inventées.
