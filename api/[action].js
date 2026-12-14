// Vercel function: handles every POST /api/<action>.
const { serve } = require('../lib/game');

module.exports = (req, res) => {
  if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
  return serve(new URL(req.url, 'http://x').pathname.split('/').pop(), req, res);
};
