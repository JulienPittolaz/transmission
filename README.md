# UI Assistant

Extension Chrome interne pour proposer une évolution visuelle sur une page HTTP(S) autorisée, comparer deux captures et transmettre un rapport Markdown. Les modifications restent dans l’onglet. Un rechargement les efface. La page peut observer les modifications et réagir.

**Statut de recette** — Le parcours de démonstration a été testé sous Chromium avec les API d’extension simulées. Le chargement dans Chrome et Gemini Nano restent à valider. Voir [le bilan](IMPLEMENTATION_STATUS.md).

## Installer et essayer

1. Utiliser Node 24 et npm 11. Depuis la racine, exécuter `npm ci`, puis `npm run build`. Si vous disposez déjà de l’archive compilée, décompressez-la et utilisez directement le répertoire qui contient `manifest.json`.
2. Dans un profil de test autorisé, ouvrir `chrome://extensions`, activer le mode développeur, choisir **Charger l’extension non empaquetée** et sélectionner **dist/**. Respecter les règles de votre organisation si le chargement est bloqué.
3. Lancer `npm run dev` pour servir la fixture synthétique. Ouvrir l’adresse HTTP indiquée par Vite. Cliquer sur l’icône de UI Assistant depuis cette page pour accorder l’accès temporaire et ouvrir le panneau.
4. Choisir FR ou EN, puis **Préparer le modèle**. Utiliser une version de Chrome de bureau compatible avec la [Prompt API](https://developer.chrome.com/docs/ai/prompt-api), sur un poste disposant de ressources et d’espace disque suffisants. Chrome peut télécharger le modèle lors de la première utilisation. La version minimale du manifeste ne garantit pas sa disponibilité. Si FR est indisponible, essayer EN avec une demande en anglais. Si les deux échouent, vérifier les politiques, la version, le matériel et les langues. Aucun relais cloud.
5. Choisir **Sélectionner une zone**, survoler le titre « Gravure » puis cliquer. Dans la page, Tab ou les flèches horizontales parcourent les cibles, ↑ et ↓ changent de niveau, Entrée confirme et Échap annule. Utiliser aussi les boutons Parent et Enfant du panneau.
6. Masquer toute donnée sensible visible, y compris hors sélection. Demander « Mets ce titre à 22 px », puis « Passe à 18 px ». Tester Annuler, Rétablir, Original et Proposition. La première capture précède la première modification.
7. Sans changer le zoom, la fenêtre ou le défilement, choisir **Exporter**. Vérifier les deux images et le texte avant de copier ou télécharger. Contrôler dans le tableau la taille initiale de 16 px et la taille finale de 18 px. Les valeurs intermédiaires restent dans les intentions. Si le presse-papiers est refusé, utiliser les fichiers.
8. **Réinitialiser** retire les changements si le journal est encore valide. En cas de conflit, préserver le travail non enregistré de la page puis recharger l’onglet. Fermer le panneau fait perdre la capture. Pour désinstaller, réinitialiser, retirer l’extension dans Chrome et recharger les pages concernées.

### Essai sans IA

`npm run demo` génère **demo/** séparément. Charger ce dossier seul sur la fixture. Le bandeau MODE DÉMO est obligatoire. Toute demande non vide applique une taille fixe de 22 px à la cible. Ce parcours vérifie le panneau, les captures et l’historique sans tester la compréhension linguistique. Pour revenir à l’IA, retirer la démo, charger dist et recharger la page.

### Validation avant diffusion interne

- Exécuter `npm run lint`, `npm run typecheck` et `npm test`. Les tests Playwright utilisent /usr/bin/chromium ou le chemin fourni par la variable CHROMIUM. Ils utilisent uniquement des données synthétiques. Relancer `npm run build` après modification du code, puis actualiser l’extension et l’onglet.
- Sur Chrome réel, essayer les deux demandes de taille, puis « Renomme ce titre en Estampe ». Choisir la grille via Parent et demander « Transforme cette grille en liste verticale avec 24 px entre les cartes ». Choisir la barre de filtres et demander « Ajoute un bouton Exporter fictif à la fin ». Vérifier que le bouton est inerte et le rapport explicite. Consigner disponibilité, téléchargement, annulation, réponse structurée, langue, latence et erreurs.
- Tester un changement d’onglet pendant la capture, une fermeture du panneau, une modification du zoom et « Recréer la grille » pendant la génération. Contrôler les refus et la reprise. Vérifier le PNG sans contour, les téléchargements et le collage sur le poste réel.
- Sur une SPA de recette autorisée, surveiller les requêtes de l’application et les effets de bord. Confier le scénario à un PM et les seuls exports à un développeur. Mesurer le temps et vérifier la compréhension. Faire approuver la version et ses permissions par l’équipe avant diffusion.

## Confidentialité et limites

- **activeTab** limite l’accès à l’onglet activé et permet la capture visible. **scripting** injecte le script local dans le document principal. **sidePanel** héberge l’interface. Aucun accès global, compte, stockage durable de session, télémétrie ni serveur IA. Le presse-papiers et les fichiers téléchargés restent sous votre responsabilité.
- Le contexte local est limité à 80 éléments, six niveaux sous la racine, environ 16 Ko de nœuds et 160 caractères par extrait. Formulaires, contenus cachés détectables et zones marquées `data-private` ou `data-confidential` sont exclus du contexte. Les filtres sont heuristiques. **Les captures incluent toute la partie visible de la page, sans masquage automatique.**
- Les opérations autorisées couvrent les styles, le texte simple, l’insertion, le déplacement, la duplication simplifiée, la suppression et le remplacement. Pour modifier la structure, sélectionner le parent. Les contrôles et structures à risque peuvent être refusés. Les duplications sont des représentations statiques. Les propriétés CSS, unités, mots-clés et variables admis sont définis dans [plan.ts](src/plan.ts) et vérifiés dans [engine.ts](src/engine.ts).
- Les iframes, le Shadow DOM, les canvas et les pages en réécriture continue ne sont pas pris en charge. Les observations de style dépendent du cadrage et de la cascade. Un écart de cadrage impose de rétablir la vue ou de recommencer. Les animations et le contenu dynamique ne sont pas figés.
