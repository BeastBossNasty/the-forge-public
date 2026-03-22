const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');

const VAULT_ROOT = path.join(__dirname, '..', '..', 'vault');
const SKILLS_ROOT = path.join(__dirname, '..', '..', '.claude', 'skills');

// Read and parse a markdown file with frontmatter
function readNote(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const { data, content } = matter(raw);
    return {
      frontmatter: data,
      content: content.trim(),
      path: path.relative(VAULT_ROOT, filePath),
      filename: path.basename(filePath, '.md'),
      modified: fs.statSync(filePath).mtime
    };
  } catch (err) {
    return null;
  }
}

// Recursively find all .md files in a directory
function findMarkdown(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && !entry.name.startsWith('.')) {
      findMarkdown(full, results);
    } else if (entry.name.endsWith('.md') && entry.name !== '_INDEX.md') {
      const note = readNote(full);
      if (note) results.push(note);
    }
  }
  return results;
}

// Get all client slugs
function getClients() {
  const clientsDir = path.join(VAULT_ROOT, '_clients');
  if (!fs.existsSync(clientsDir)) return [];
  return fs.readdirSync(clientsDir, { withFileTypes: true })
    .filter(d => d.isDirectory() && d.name !== '_sandbox')
    .map(d => d.name);
}

// Get client display name from slug
function clientDisplayName(slug) {
  const names = {
    'truniagen': 'TruNiagen',
    'bella-luna': 'Bella Luna',
    'bowling': 'Bowling.com',
    'ggb': 'GGB',
    'haba': 'HABA',
    'tbe': 'TBE',
    'studio-cycles': 'Studio Cycles'
  };
  return names[slug] || slug;
}

// Get all notes for a specific client
function getClientNotes(slug) {
  const clientDir = path.join(VAULT_ROOT, '_clients', slug);
  return findMarkdown(clientDir);
}

// Get notes filtered by type
function getNotesByType(notes, type) {
  return notes.filter(n => n.frontmatter.type === type);
}

// Get all skills
function getSkills() {
  if (!fs.existsSync(SKILLS_ROOT)) return [];
  return fs.readdirSync(SKILLS_ROOT, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => {
      const skillFile = path.join(SKILLS_ROOT, d.name, 'SKILL.md');
      if (!fs.existsSync(skillFile)) return null;
      const raw = fs.readFileSync(skillFile, 'utf-8');
      // Extract description from frontmatter, or first paragraph after it
      let description = '';
      const fmMatch = raw.match(/^---\n([\s\S]*?)\n---/);
      if (fmMatch) {
        const descLine = fmMatch[1].split('\n').find(l => l.startsWith('description:'));
        if (descLine) description = descLine.replace(/^description:\s*/, '').trim();
      }
      if (!description) {
        const body = fmMatch ? raw.slice(fmMatch[0].length).trim() : raw.trim();
        const lines = body.split('\n');
        for (const line of lines) {
          if (line.startsWith('#') || line.trim() === '') { if (description) break; continue; }
          description += line + ' ';
        }
      }
      return {
        name: d.name,
        description: description.trim().substring(0, 200),
        modified: fs.statSync(skillFile).mtime
      };
    })
    .filter(Boolean);
}

// Get full skill detail (parses SKILL.md into structured sections)
function getSkillDetail(skillName) {
  const skillFile = path.join(SKILLS_ROOT, skillName, 'SKILL.md');
  if (!fs.existsSync(skillFile)) return null;
  const raw = fs.readFileSync(skillFile, 'utf-8');

  // Parse frontmatter
  const fmMatch = raw.match(/^---\n([\s\S]*?)\n---/);
  const frontmatter = {};
  if (fmMatch) {
    fmMatch[1].split('\n').forEach(line => {
      const [key, ...val] = line.split(':');
      if (key && val.length) frontmatter[key.trim()] = val.join(':').trim();
    });
  }

  // Parse markdown sections
  const body = fmMatch ? raw.slice(fmMatch[0].length).trim() : raw.trim();
  const sections = [];
  let currentSection = null;

  for (const line of body.split('\n')) {
    const h2 = line.match(/^## (.+)/);
    const h3 = line.match(/^### (.+)/);
    if (h2) {
      currentSection = { title: h2[1], level: 2, content: [] };
      sections.push(currentSection);
    } else if (h3) {
      currentSection = { title: h3[1], level: 3, content: [] };
      sections.push(currentSection);
    } else if (currentSection) {
      currentSection.content.push(line);
    }
  }

  // Clean up content
  sections.forEach(s => { s.content = s.content.join('\n').trim(); });

  // Extract key parts
  const purpose = sections.find(s => s.title === 'Purpose')?.content || frontmatter.description || '';
  const steps = sections.find(s => s.title === 'Steps')?.content || '';
  const output = sections.find(s => s.title === 'Output Format' || s.title === 'Output')?.content || '';
  const rules = sections.find(s => s.title === 'Rules')?.content || '';

  return {
    name: skillName,
    displayName: frontmatter.name || skillName,
    description: frontmatter.description || '',
    purpose,
    steps,
    output,
    rules,
    sections,
    raw: body,
    modified: fs.statSync(skillFile).mtime
  };
}

// Get client health summary
function getClientHealth(slug) {
  const notes = getClientNotes(slug);
  const tickets = getNotesByType(notes, 'ticket');
  const openTickets = tickets.filter(t => t.frontmatter.status === 'open' || t.frontmatter.status === 'in-progress' || t.frontmatter.status === 'pending');
  const decisions = getNotesByType(notes, 'decision');
  const pendingDecisions = decisions.filter(d => d.frontmatter.status === 'pending-review');
  const meetings = getNotesByType(notes, 'meeting');
  const anomalies = getNotesByType(notes, 'anomaly');
  const snapshots = getNotesByType(notes, 'snapshot');
  const latestSnapshot = snapshots.sort((a, b) => new Date(b.frontmatter.date) - new Date(a.frontmatter.date))[0];

  return {
    slug,
    name: clientDisplayName(slug),
    openTickets: openTickets.length,
    pendingDecisions: pendingDecisions.length,
    totalDecisions: decisions.length,
    recentMeetings: meetings.length,
    anomalies: anomalies.length,
    totalNotes: notes.length,
    latestSnapshot: latestSnapshot ? latestSnapshot.frontmatter : null,
    tickets: openTickets.map(t => ({
      title: t.content.split('\n')[0].replace(/^#\s*/, ''),
      status: t.frontmatter.status,
      importance: t.frontmatter.importance,
      due: t.frontmatter.due,
      date: t.frontmatter.date,
      filename: t.filename
    })),
    decisions: decisions.slice(-5).map(d => ({
      title: d.content.split('\n')[0].replace(/^#\s*/, ''),
      status: d.frontmatter.status,
      date: d.frontmatter.date,
      confidence: d.frontmatter.confidence,
      filename: d.filename
    })),
    meetings: meetings.sort((a, b) => new Date(b.frontmatter.date) - new Date(a.frontmatter.date)).slice(0, 5).map(m => ({
      title: m.content.split('\n')[0].replace(/^#\s*/, ''),
      date: m.frontmatter.date,
      filename: m.filename
    }))
  };
}

// Browse vault directory
function browseVault(relativePath = '') {
  const fullPath = path.resolve(VAULT_ROOT, relativePath);
  // Path traversal guard
  if (!fullPath.startsWith(VAULT_ROOT + path.sep) && fullPath !== VAULT_ROOT) {
    return { error: 'Access denied' };
  }
  if (!fs.existsSync(fullPath)) return { error: 'Path not found' };

  const entries = fs.readdirSync(fullPath, { withFileTypes: true });
  const items = entries
    .filter(e => !e.name.startsWith('.'))
    .map(e => ({
      name: e.name,
      type: e.isDirectory() ? 'directory' : 'file',
      path: path.join(relativePath, e.name).replace(/\\/g, '/'),
      modified: fs.statSync(path.join(fullPath, e.name)).mtime
    }))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  return { path: relativePath || '/', items };
}

// Search vault
function searchVault(query) {
  if (!query || query.length < 2) return [];
  const allNotes = findMarkdown(VAULT_ROOT);
  const q = query.toLowerCase();
  return allNotes
    .filter(n => {
      const searchable = (n.filename + ' ' + n.content + ' ' + JSON.stringify(n.frontmatter)).toLowerCase();
      return searchable.includes(q);
    })
    .slice(0, 50)
    .map(n => ({
      title: n.content.split('\n')[0].replace(/^#\s*/, ''),
      path: n.path,
      type: n.frontmatter.type,
      client: n.frontmatter.client,
      date: n.frontmatter.date,
      snippet: extractSnippet(n.content, q)
    }));
}

function extractSnippet(content, query) {
  const idx = content.toLowerCase().indexOf(query);
  if (idx === -1) return content.substring(0, 150) + '...';
  const start = Math.max(0, idx - 60);
  const end = Math.min(content.length, idx + query.length + 60);
  return (start > 0 ? '...' : '') + content.substring(start, end) + (end < content.length ? '...' : '');
}

// Get recent activity across the whole vault
function getActivity(limit = 50) {
  const allNotes = findMarkdown(VAULT_ROOT);
  return allNotes
    .sort((a, b) => new Date(b.modified) - new Date(a.modified))
    .slice(0, limit)
    .map(n => ({
      title: n.content.split('\n')[0].replace(/^#\s*/, ''),
      path: n.path,
      type: n.frontmatter.type,
      client: n.frontmatter.client,
      status: n.frontmatter.status,
      date: n.frontmatter.date,
      modified: n.modified,
      importance: n.frontmatter.importance
    }));
}

// Aggregate stats
function getStats() {
  const clients = getClients();
  const allNotes = findMarkdown(VAULT_ROOT);
  const skills = getSkills();

  let totalTickets = 0;
  let openTickets = 0;
  let totalDecisions = 0;
  let pendingDecisions = 0;
  let totalMeetings = 0;

  for (const note of allNotes) {
    const type = note.frontmatter.type;
    const status = note.frontmatter.status;
    if (type === 'ticket') {
      totalTickets++;
      if (status === 'open' || status === 'in-progress' || status === 'pending') openTickets++;
    }
    if (type === 'decision') {
      totalDecisions++;
      if (status === 'pending-review') pendingDecisions++;
    }
    if (type === 'meeting') totalMeetings++;
  }

  return {
    clients: clients.length,
    skills: skills.length,
    totalNotes: allNotes.length,
    totalTickets,
    openTickets,
    totalDecisions,
    pendingDecisions,
    totalMeetings
  };
}

// Get pending action items from recent meetings (across all clients)
function getPendingActions(limit = 20) {
  const allNotes = findMarkdown(VAULT_ROOT);
  const meetings = allNotes.filter(n => n.frontmatter.type === 'meeting');
  const actions = [];

  for (const meeting of meetings) {
    // Parse action items from meeting content (lines starting with - [ ] or checkbox patterns)
    const lines = meeting.content.split('\n');
    let inActionSection = false;
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (lower.includes('action item') || lower.includes('next step') || lower.includes('to-do') || lower.includes('todo')) {
        inActionSection = true;
        continue;
      }
      if (line.startsWith('#')) inActionSection = false;

      // Match unchecked checkboxes or bullet items in action sections
      const unchecked = line.match(/^[\s]*[-*]\s*\[\s*\]\s*(.+)/);
      if (unchecked) {
        actions.push({
          text: unchecked[1].trim(),
          client: meeting.frontmatter.client,
          meetingDate: meeting.frontmatter.date,
          source: meeting.filename,
        });
      } else if (inActionSection) {
        const bullet = line.match(/^[\s]*[-*]\s+(.+)/);
        if (bullet && !line.includes('[x]') && !line.includes('[X]')) {
          actions.push({
            text: bullet[1].trim(),
            client: meeting.frontmatter.client,
            meetingDate: meeting.frontmatter.date,
            source: meeting.filename,
          });
        }
      }
    }
  }

  // Sort by date descending, most recent first
  actions.sort((a, b) => {
    const da = a.meetingDate ? new Date(a.meetingDate) : new Date(0);
    const db = b.meetingDate ? new Date(b.meetingDate) : new Date(0);
    return db - da;
  });

  return actions.slice(0, limit);
}

// Compute vault health score (0-100)
function getVaultHealth() {
  const clients = getClients();
  const issues = [];
  let totalScore = 100;

  for (const slug of clients) {
    const notes = getClientNotes(slug);
    const hasDecisions = notes.some(n => n.frontmatter.type === 'decision');
    const hasBenchmarks = notes.some(n => n.frontmatter.type === 'benchmark');
    const hasBrand = notes.some(n => n.frontmatter.type === 'brand');
    const hasMeetings = notes.some(n => n.frontmatter.type === 'meeting');

    // Check for missing essentials
    if (!hasBenchmarks) {
      issues.push({ client: slug, issue: 'Missing benchmarks', severity: 'high' });
      totalScore -= 5;
    }
    if (!hasBrand) {
      issues.push({ client: slug, issue: 'Missing brand docs', severity: 'medium' });
      totalScore -= 3;
    }

    // Check for stale decisions (pending review > 14 days)
    const staleDecisions = notes.filter(n => {
      if (n.frontmatter.type !== 'decision' || n.frontmatter.status !== 'pending-review') return false;
      const date = n.frontmatter.date ? new Date(n.frontmatter.date) : null;
      if (!date) return false;
      return (Date.now() - date.getTime()) > 14 * 24 * 60 * 60 * 1000;
    });
    if (staleDecisions.length > 0) {
      issues.push({ client: slug, issue: `${staleDecisions.length} stale decision(s) pending review`, severity: 'high' });
      totalScore -= staleDecisions.length * 3;
    }

    // Check for overdue tickets
    const overdueTickets = notes.filter(n => {
      if (n.frontmatter.type !== 'ticket') return false;
      if (n.frontmatter.status !== 'open' && n.frontmatter.status !== 'in-progress') return false;
      if (!n.frontmatter.due) return false;
      return new Date(n.frontmatter.due) < new Date();
    });
    if (overdueTickets.length > 0) {
      issues.push({ client: slug, issue: `${overdueTickets.length} overdue ticket(s)`, severity: 'high' });
      totalScore -= overdueTickets.length * 4;
    }

    // Check for notes missing frontmatter fields
    const missingFields = notes.filter(n => !n.frontmatter.type || !n.frontmatter.date);
    if (missingFields.length > 3) {
      issues.push({ client: slug, issue: `${missingFields.length} notes missing frontmatter`, severity: 'low' });
      totalScore -= 2;
    }
  }

  // Check agency-wide
  const agencyNotes = findMarkdown(path.join(VAULT_ROOT, '_agency'));
  const forgeNotes = findMarkdown(path.join(VAULT_ROOT, '_forge'));

  return {
    score: Math.max(0, Math.min(100, totalScore)),
    issues: issues.sort((a, b) => {
      const sev = { high: 0, medium: 1, low: 2 };
      return (sev[a.severity] || 2) - (sev[b.severity] || 2);
    }),
    stats: {
      clients: clients.length,
      agencyNotes: agencyNotes.length,
      forgeNotes: forgeNotes.length,
    }
  };
}

// Enhanced ticket data with aging
function getTicketsWithAging() {
  const clients = getClients();
  const allTickets = [];
  const now = new Date();

  for (const slug of clients) {
    const health = getClientHealth(slug);
    for (const ticket of health.tickets) {
      const created = ticket.date ? new Date(ticket.date) : null;
      const due = ticket.due ? new Date(ticket.due) : null;
      const daysOpen = created ? Math.floor((now - created) / (24 * 60 * 60 * 1000)) : null;
      const daysUntilDue = due ? Math.floor((due - now) / (24 * 60 * 60 * 1000)) : null;
      const isOverdue = due ? due < now : false;

      allTickets.push({
        ...ticket,
        client: slug,
        clientName: health.name,
        daysOpen,
        daysUntilDue,
        isOverdue,
      });
    }
  }

  allTickets.sort((a, b) => {
    // Overdue first, then by importance
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    const imp = { high: 0, medium: 1, low: 2 };
    return (imp[a.importance] || 2) - (imp[b.importance] || 2);
  });

  return allTickets;
}

module.exports = {
  getClients,
  clientDisplayName,
  getClientNotes,
  getClientHealth,
  getSkills,
  getSkillDetail,
  browseVault,
  searchVault,
  getActivity,
  getStats,
  readNote,
  getPendingActions,
  getVaultHealth,
  getTicketsWithAging,
  VAULT_ROOT
};
