/**
 * The onion dependency rule for IMSA West Chess, enforced by `npm run lint`.
 * Any violation is an error and fails the build.
 *
 *   domain        <- pure TypeScript. No React, no browser APIs, no npm packages.
 *   application   <- may use domain only.
 *   variants      <- may use domain, and chessops.
 *   adapters      <- may use domain (ports) and their own libraries.
 *   ui            <- may use domain types and application. Never adapters or variants.
 *   composition   <- the only layer that wires adapters and variants to ports.
 *
 * Plus: only one file may import each wrapped library (chessground, brackets-viewer,
 * pgn-viewer), so each has exactly one owner.
 */
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'domain-is-pure',
      comment: 'domain/ may only import other domain/ files. No npm packages, no other layers.',
      severity: 'error',
      from: { path: '^src/domain/' },
      to: { pathNot: '^src/domain/' },
    },
    {
      name: 'domain-no-node-builtins',
      severity: 'error',
      from: { path: '^src/domain/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'application-depends-on-domain-only',
      comment: 'application/ is use cases. It talks to the outside world only through ports.',
      severity: 'error',
      from: { path: '^src/application/' },
      to: { pathNot: '^src/(domain|application)/' },
    },
    {
      name: 'variants-only-domain-and-chessops',
      severity: 'error',
      from: { path: '^src/variants/' },
      to: { pathNot: ['^src/(domain|variants)/', '^node_modules/chessops/'] },
    },
    {
      name: 'adapters-not-inward-to-app-or-out-to-ui',
      comment: 'Adapters implement domain ports. They must not reach into ui, composition, application or variants.',
      severity: 'error',
      from: { path: '^src/adapters/' },
      to: { path: '^src/(ui|composition|application|variants)/' },
    },
    {
      name: 'ui-not-to-adapters-or-variants',
      comment: 'The UI receives services from composition. It never constructs adapters or touches chessops.',
      severity: 'error',
      from: { path: '^src/ui/' },
      to: { path: '^src/(adapters|variants|composition)/' },
    },
    {
      name: 'only-composition-wires',
      comment: 'Nothing but composition/ (and the entry file) may import composition/.',
      severity: 'error',
      from: { pathNot: '^src/(composition/|main\\.tsx$)' },
      to: { path: '^src/composition/' },
    },
    {
      name: 'chessground-only-in-Board',
      severity: 'error',
      from: { pathNot: '^src/ui/board/Board\\.tsx$' },
      to: { path: '^node_modules/@lichess-org/chessground/' },
    },
    {
      name: 'brackets-viewer-only-in-Bracket',
      severity: 'error',
      from: { pathNot: '^src/ui/bracket/Bracket\\.tsx$' },
      to: { path: '^node_modules/brackets-viewer/' },
    },
    {
      name: 'pgn-viewer-only-in-GameReview',
      severity: 'error',
      from: { pathNot: '^src/ui/review/GameReview\\.tsx$' },
      to: { path: '^node_modules/@lichess-org/pgn-viewer/' },
    },
    {
      name: 'chessops-only-in-variants',
      severity: 'error',
      from: { pathNot: '^src/variants/' },
      to: { path: '^node_modules/chessops/' },
    },
    {
      name: 'brackets-manager-only-in-adapter',
      severity: 'error',
      from: { pathNot: '^src/adapters/brackets/' },
      to: { path: '^node_modules/brackets-(manager|model)/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.(css)$' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
};
