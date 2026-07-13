const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json({limit:'10mb'}));

// Gemeinsame Proxy-Funktion
async function atlassianProxy(req, res, baseUrl) {
  const domain = req.headers['x-jira-domain'];
  const email  = req.headers['x-jira-email'];
  const token  = req.headers['x-jira-token'];

  if (!domain || !email || !token) {
    return res.status(400).json({ error: 'Fehlende Credentials (x-jira-domain, x-jira-email, x-jira-token)' });
  }

  const path = req.params[0];
  const queryString = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  const url = `https://${domain}${baseUrl}${path}${queryString}`;
  const auth = Buffer.from(`${email}:${token}`).toString('base64');

  try {
    const response = await fetch(url, {
      method: req.method,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: ['POST', 'PUT', 'PATCH'].includes(req.method) ? JSON.stringify(req.body) : undefined
    });

    const data = await response.json().catch(() => ({}));
    res.status(response.status).json(data);
  } catch (e) {
    console.error('Proxy-Fehler:', e.message);
    res.status(500).json({ error: e.message });
  }
}

// Jira REST API
app.all('/jira/*', (req, res) => atlassianProxy(req, res, '/rest/api/3/'));

// Confluence REST API
app.all('/confluence/*', (req, res) => atlassianProxy(req, res, '/wiki/'));

// Health-Check
app.get('/health', (_, res) => res.json({ status: 'ok', service: 'massarbyte-jira-proxy' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`maßarbyte Proxy läuft auf Port ${PORT}`));
