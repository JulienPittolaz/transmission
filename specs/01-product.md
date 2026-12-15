# 01 — Produit et expérience utilisateur

## Utilisateurs
- PM / PO : formuler une demande sans connaître CSS ou le code.
- Développeur : recevoir des éléments précis, proposer une variante.
- Contributeur CMS : illustrer une évolution de composant.

## Parcours nominal
1. L'utilisateur ouvre une page HTTP(S) autorisée, clique sur l'action de l'extension ; le side panel s'ouvre et reste utilisable pendant la navigation dans la page.
2. Il clique « Sélectionner une zone ». Au survol, afficher un contour non intrusif et une indication de cible. Clic pour sélectionner ; Échap pour quitter ; permettre de remonter au parent et de revenir à l'enfant sélectionné. Pendant la sélection uniquement, intercepter le clic de sélection sans l'activer dans la page. Fournir une alternative clavier (navigation parent/enfant, confirmation, annulation).
3. Le panel affiche la cible, son tag, un libellé court, et un moyen de changer de sélection. Pour une demande globale, autoriser une sélection explicite du conteneur principal ; pas de collecte intégrale silencieuse.
4. Le PM saisit « Transforme ces cartes en liste verticale, avec les images à gauche et la date à droite ». Avant toute première mutation, enregistrer la capture initiale et les métadonnées de cadrage. Afficher la préparation de l'IA et l'état du modèle.
5. L'IA propose un plan d'opérations. Le moteur valide et applique uniquement les opérations supportées ; les échecs sont explicites. Le résultat est visible dans la page et accompagné d'un résumé court. Aucun changement serveur.
6. L'utilisateur peut itérer (« Réduis l'espace à 16px »), sélectionner un autre élément dans le même cadrage, annuler/rétablir chaque lot et revenir visuellement à l'original. Si le contexte a changé, demander une nouvelle session plutôt que forcer des sélecteurs obsolètes.
7. « Exporter » ouvre un aperçu des captures avant/après et du rapport Markdown ; l'utilisateur copie ou télécharge les PNG, puis copie le texte pour Jira, Teams, mail, etc.

## Side panel
- En-tête : nom, onglet/page liée (URL sans query ni fragment par défaut), état de session/modèle, bouton réinitialiser.
- Zone de sélection : cible courante, état actif, parent/enfant, désélection.
- Conversation : prompts, résultat concis, avertissements (notamment mock fonctionnel et opérations impossibles), erreurs et retry. Annulation de la génération en cours.
- Composer : champ multiligne, Envoyer, bouton stop ; empêcher deux transactions concurrentes.
- Barre d'actions : Annuler, Rétablir, Original/Proposition, Exporter.
- Export : aperçu des deux images, copie PNG comparatif, téléchargement avant/après/comparatif et copie Markdown ; repli téléchargement du .md si clipboard indisponible.

## États explicites
Initialisation, aucun onglet accessible, modèle indisponible/téléchargeable/en téléchargement/prêt, sélection active, session prête, génération, validation/application, erreur récupérable, contexte obsolète, aperçu original, export prêt. Les boutons doivent refléter l'état réel. Un résultat vide signifie « aucune modification » et ne crée pas de transaction.

## Exemple de demandes P0
- « Renomme ce bouton en Ajouter un utilisateur. »
- « Mets les titres à 18px, graisse 600, et ajoute 8px d'espacement. »
- « Réorganise cette grille en liste. »
- « Déplace la date à droite. »
- « Supprime cette colonne. » (portée explicite)
- « Ajoute une quatrième carte fictive. »
- « Ajoute un bouton Exporter à côté du filtre. » (bouton inerte, signalé comme simulé)
- « Remplace cette section par une proposition de formulaire en trois étapes. » (présentation statique, aucune soumission, pas de logique métier)

## Non-objectifs
Pas d'éditeur Figma, drag-and-drop complet, workflows fonctionnels, responsive multi-breakpoint automatique, capture pleine page, modification du code source, intégration au design system du repository, publication Chrome Web Store obligatoire, SaaS ou gestion de tickets. Les pages avec iframes, Shadow DOM fermé, canvas ou re-rendu SPA agressif peuvent être explicitement non supportées en V1.

## Critères d'utilité
Un PM sans connaissance CSS doit pouvoir réussir un scénario simple ; un développeur doit identifier la zone, les changements demandés, les valeurs écrites/observées et les limites fonctionnelles à partir des seuls exports. L'extension ne modifie pas l'application des autres utilisateurs. Les changements sont des propositions visuelles, non des garanties de faisabilité métier.
