# 02 — Architecture et cycle de vie

## Stack retenue (modifiable si justification)
React, TypeScript strict, Vite ou outil de build MV3 maintenu, CSS simple, validation runtime (Zod ou équivalent ; produire un JSON Schema compatible Prompt API), Vitest, Playwright si navigateur supporté. Noms de fichiers ci-dessous indicatifs.

```text
src/
  background/       # service worker : action, injection, messages, capture
  sidepanel/        # React, état UX, orchestration, IA, clipboard, canvas
  content/          # picker, contexte, registry, moteur DOM, journal local
  ai/               # AIProvider, ChromeAIProvider, provider de test, prompts
  shared/           # contrats, schémas, types, validation, diff et format Markdown
  export/           # composition PNG, noms de fichiers, rapport
fixtures/           # pages HTML et SPA synthétiques
 tests/             # unitaires, intégration et E2E
```

## Responsabilités
- Service worker MV3 : configurer l'ouverture du panel à l'action, établir l'accès temporaire à l'onglet, injecter le script empaqueté à la demande, router les messages et effectuer la capture. Il peut être suspendu : aucune donnée critique uniquement en mémoire du worker.
- Content script dans le monde isolé : surlignage (overlay isolé et non intrusif), registre de cibles, collecte limitée, exécution synchrone autant que possible, journal des transactions et références DOM vivantes. Une instance par document principal, injection idempotente. Ne pas accéder aux variables internes de React/Vue.
- Side panel : document React, interface, dialogue, session IA `LanguageModel`, gestion de génération/annulation, capture initiale/finale en coordination avec le worker, création des exports et clipboard. L'IA ne tourne pas dans le service worker.
- Shared : types discriminés, schémas et fonctions pures. L'exécution des mutations ne dépend pas du modèle.

## Manifest et API
Permissions envisagées : `activeTab`, `scripting`, `sidePanel` ; `storage` seulement si nécessaire pour métadonnées temporaires (pas de contenu sensible durable) ; `clipboardWrite` si requis ; `downloads` uniquement si le mécanisme de téléchargement choisi l'exige. Pas de `<all_urls>`, pas de permission `tabs` étendue si les accès temporaires suffisent. Pas de content scripts persistants sur tous les domaines. Refuser les URL non HTTP(S) en V1 même si la capture Chrome serait techniquement possible. Vérifier les permissions exactes et documenter les justifications.

`chrome.sidePanel`, `chrome.scripting.executeScript` (fichier local empaqueté), `chrome.runtime`/`chrome.tabs` messages, `chrome.tabs.captureVisibleTab`, Canvas API, Clipboard API. Captures visibles uniquement ; respecter les quotas Chrome, sérialiser les demandes. Utiliser un document extension pour la composition d'image et la copie clipboard.

## Sessions
Une session liée à `tabId`, `windowId`, `documentId` si accessible, nonce de document créé par le content script, route (détection des changements SPA), version de contexte, cible courante, métadonnées du cadrage et historique. Ne jamais appliquer un plan à un autre onglet ou document. Messages typés avec `requestId`, `sessionId`, `contextVersion`, réponse succès/erreur structurée. Vérifier `sender` et l'identité réelle de l'onglet côté récepteur. Pas de communication via `window.postMessage` avec la page en V1.

Le content script est l'autorité pour l'état des mutations ; le panel est l'autorité pour le dialogue et les captures de sa session. Une fermeture du panel peut interrompre la session : au retour, détecter les mutations encore présentes, proposer réinitialisation ou reprise si état complet récupérable, sinon demander une nouvelle session. Ne jamais fabriquer un état initial perdu. Prévoir un reset accessible même après perte de la connexion au panel. Les références DOM et inverses ne sont pas sérialisables : pas de promesse de restauration après navigation/rechargement. Les changements sont abandonnés après rechargement réel.

## Flux et messages indicatifs
`INIT`, `START_PICK`, `STOP_PICK`, `SELECTION_CHANGED`, `GET_CONTEXT`, `APPLY_PLAN`, `UNDO`, `REDO`, `PREVIEW_ORIGINAL`, `PREVIEW_PROPOSAL`, `GET_DIFF`, `PREPARE_CAPTURE`, `RESET`, `SESSION_INVALIDATED`. Retourner `applied`, `rejected`, `stale`, `unsupported`, etc. Le service worker doit être réentrant ; valider le document avant et après les opérations asynchrones sensibles.

## Références officielles (à revérifier au moment du build)
- https://developer.chrome.com/docs/ai/prompt-api
- https://developer.chrome.com/docs/ai/structured-output-for-prompt-api
- https://developer.chrome.com/docs/extensions/reference/api/sidePanel
- https://developer.chrome.com/docs/extensions/reference/api/scripting
- https://developer.chrome.com/docs/extensions/reference/api/tabs#method-captureVisibleTab
- https://developer.chrome.com/docs/extensions/develop/concepts/activeTab
- https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts
- https://developer.chrome.com/docs/extensions/develop/migrate/improve-security
- https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle

Les API Prompt API et capture ont été vérifiées dans la documentation officielle lors de la rédaction ; la compatibilité exacte du poste et du canal Chrome est à tester, pas à présumer.
