const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
const app = express();

// CORS für alle Origins erlauben (nur dein Dashboard ruft das auf)
app.use(cors());
app.use(express.json());

// Jira-Proxy: leitet alle /jira/* Anfragen an Atlassian weiter
app.all('/jira/*', async (req, res) => {
  const path = req.params[0];
  const domain = req.headers['x-jira-domain'];
  const email  = req.headers['x-jira-email'];
  const token  = req.headers['x-jira-token'];

  if (!domain || !email || !token) {
    return res.status(400).json({ error: 'Fehlende Credentials (x-jira-domain, x-jira-email, x-jira-token)' });
  }

  // Query-String übernehmen
  const queryString = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  const url = `https://${domain}/rest/api/3/${path}${queryString}`;
  const auth = Buffer.from(`${email}:${token}`).toString('base64');

  try {
    const response = await fetch(url, {
      method: req.method,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: ['POST', 'PUT'].includes(req.method) ? JSON.stringify(req.body) : undefined
    });

    const data = await response.json().catch(() => ({}));
    res.status(response.status).json(data);
  } catch (e) {
    console.error('Proxy-Fehler:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// Health-Check für Render.com
app.get('/health', (_, res) => res.json({ status: 'ok', service: 'massarbyte-jira-proxy' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`maßarbyte Jira-Proxy läuft auf Port ${PORT}`));
