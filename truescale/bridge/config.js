// TrueScale bridge configuration (3d-visual-lab).
module.exports = {
  servicePort: Number(process.env.ANSWERLY_PORT) || 5185,
  answerlyPollMs: 2000,
  answerlyJobTimeoutMs: 5 * 60 * 1000,
  answerlyWorkspaceId: '00abf543-4fc6-4b57-b7c2-84c27d0cb14d',
  // SECURITY: only these exact pages may call the bridge.
  // - The published TrueScale page on GitHub Pages.
  // - The copy the bridge serves itself at http://127.0.0.1:5185/.
  // Do NOT add 'null' (any website can send that from a sandboxed iframe)
  // or a wildcard like *.github.io (anyone can publish a GitHub Pages site).
  allowedOrigins: [
    'https://rajusd-repo.github.io',
    'http://127.0.0.1:5185',
    'http://localhost:5185'
  ]
};
