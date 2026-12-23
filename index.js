const express = require('express');
const crypto = require('crypto');
const app = express();

app.use(express.urlencoded({ extended: true }));

// Change 'admin123' to your own secret password (or set ADMIN_PASSWORD in Render)
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

const requests = {};

function getVisitorId(req, res) {
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/visitorId=([a-zA-Z0-9_-]+)/);
  if (match) return match[1];

  const newId = crypto.randomBytes(8).toString('hex');
  res.setHeader('Set-Cookie', `visitorId=${newId}; Path=/; HttpOnly`);
  return newId;
}

// 1. SHAREABLE VISITOR LINK (/join)
app.get('/join', (req, res) => {
  const visitorId = getVisitorId(req, res);

  if (!requests[visitorId]) {
    requests[visitorId] = {
      id: visitorId,
      status: 'pending',
      time: new Date().toLocaleTimeString()
    };
  }

  const userRecord = requests[visitorId];

  if (userRecord.status === 'approved') {
    return res.send(`
      <div style="font-family: sans-serif; text-align: center; margin-top: 80px;">
        <h1 style="color: green;">✅ Access Approved!</h1>
        <p>Welcome! Your access has been approved by the admin.</p>
      </div>
    `);
  }

  if (userRecord.status === 'denied') {
    return res.send(`
      <div style="font-family: sans-serif; text-align: center; margin-top: 80px;">
        <h1 style="color: red;">❌ Access Denied</h1>
        <p>The admin declined your request.</p>
      </div>
    `);
  }

  res.send(`
    <div style="font-family: sans-serif; text-align: center; margin-top: 80px;">
      <h2>⏳ Waiting for Admin Approval...</h2>
      <p>Your Request ID: <strong>${visitorId}</strong></p>
      <p>This page will automatically unlock once the admin approves you.</p>
      <script>setTimeout(() => location.reload(), 5000);</script>
    </div>
  `);
});

// 2. ADMIN DASHBOARD (/admin)
app.get('/admin', (req, res) => {
  if (req.query.pw !== ADMIN_PASSWORD) {
    return res.send(`
      <form method="GET" action="/admin" style="font-family: sans-serif; text-align: center; margin-top: 80px;">
        <h2>Admin Login</h2>
        <input type="password" name="pw" placeholder="Enter Admin Password" required />
        <button type="submit">Login</button>
      </form>
    `);
  }

  const rows = Object.values(requests).map(r => `
    <tr>
      <td style="padding: 8px; border: 1px solid #ccc;">${r.id}</td>
      <td style="padding: 8px; border: 1px solid #ccc;">${r.time}</td>
      <td style="padding: 8px; border: 1px solid #ccc;"><strong>${r.status.toUpperCase()}</strong></td>
      <td style="padding: 8px; border: 1px solid #ccc;">
        <a href="/admin/action?id=${r.id}&status=approved&pw=${encodeURIComponent(ADMIN_PASSWORD)}">Approve</a> | 
        <a href="/admin/action?id=${r.id}&status=denied&pw=${encodeURIComponent(ADMIN_PASSWORD)}">Deny</a>
      </td>
    </tr>
  `).join('');

  res.send(`
    <div style="font-family: sans-serif; max-width: 600px; margin: 40px auto;">
      <h2>Admin Approval Queue</h2>
      <p><a href="/admin?pw=${encodeURIComponent(ADMIN_PASSWORD)}">🔄 Refresh List</a></p>
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <th style="padding: 8px; border: 1px solid #ccc;">Visitor ID</th>
          <th style="padding: 8px; border: 1px solid #ccc;">Time</th>
          <th style="padding: 8px; border: 1px solid #ccc;">Status</th>
          <th style="padding: 8px; border: 1px solid #ccc;">Action</th>
        </tr>
        ${rows || '<tr><td colspan="4" style="padding: 8px; text-align: center;">No requests yet</td></tr>'}
      </table>
    </div>
  `);
});

// 3. ADMIN ACTION HANDLER
app.get('/admin/action', (req, res) => {
  const { id, status, pw } = req.query;
  if (pw === ADMIN_PASSWORD && requests[id]) {
    requests[id].status = status;
  }
  res.redirect(`/admin?pw=${encodeURIComponent(pw)}`);
});

app.get('/', (req, res) => res.redirect('/join'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
