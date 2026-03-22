const express = require('express');
const router = express.Router();
const vault = require('./vault-reader');
const meta = require('./meta-api');

// Aggregate stats for command center
router.get('/stats', (req, res) => {
  res.json(vault.getStats());
});

// List all clients with health summaries
router.get('/clients', (req, res) => {
  const clients = vault.getClients();
  const summaries = clients.map(slug => vault.getClientHealth(slug));
  res.json(summaries);
});

// Single client detail
router.get('/clients/:slug', (req, res) => {
  const health = vault.getClientHealth(req.params.slug);
  if (!health) return res.status(404).json({ error: 'Client not found' });
  res.json(health);
});

// All skills
router.get('/skills', (req, res) => {
  res.json(vault.getSkills());
});

// Single skill detail
router.get('/skills/:name', (req, res) => {
  const detail = vault.getSkillDetail(req.params.name);
  if (!detail) return res.status(404).json({ error: 'Skill not found' });
  res.json(detail);
});

// Open tickets across all clients
router.get('/tickets', (req, res) => {
  const clients = vault.getClients();
  const allTickets = [];
  for (const slug of clients) {
    const health = vault.getClientHealth(slug);
    for (const ticket of health.tickets) {
      allTickets.push({ ...ticket, client: slug, clientName: health.name });
    }
  }
  allTickets.sort((a, b) => {
    const imp = { high: 0, medium: 1, low: 2 };
    return (imp[a.importance] || 2) - (imp[b.importance] || 2);
  });
  res.json(allTickets);
});

// Activity feed
router.get('/activity', (req, res) => {
  const limit = parseInt(req.query.limit) || 50;
  res.json(vault.getActivity(limit));
});

// Vault browser
router.get('/vault/browse', (req, res) => {
  const p = req.query.path || '';
  res.json(vault.browseVault(p));
});

// Vault search
router.get('/vault/search', (req, res) => {
  const q = req.query.q || '';
  res.json(vault.searchVault(q));
});

// Tickets with aging data
router.get('/tickets/enhanced', (req, res) => {
  res.json(vault.getTicketsWithAging());
});

// Pending meeting action items
router.get('/actions', (req, res) => {
  const limit = parseInt(req.query.limit) || 20;
  res.json(vault.getPendingActions(limit));
});

// Vault health score
router.get('/vault-health', (req, res) => {
  res.json(vault.getVaultHealth());
});

// Meta routes are mounted directly in server.js (Express 5 router async workaround)

module.exports = router;
