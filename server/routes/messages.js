// Branch <-> marketing team messaging.
// Each branch has one conversation. Admins and marketing users ("HQ") can
// read and reply to every branch; branch users only see their own branch.
const express = require('express');
const router = express.Router();
const { supabase, run, fetchAll, insertOne } = require('../db');
const { authenticateToken } = require('../auth');

router.use(authenticateToken);

const MAX_BODY_LENGTH = 4000;
const PAGE_LIMIT = 200;

const isHq = (user) => user.role === 'admin' || user.role === 'user';

// Branch users may only touch their own branch's conversation
function resolveBranchId(req, res) {
  const branchId = parseInt(req.params.branchId, 10);
  if (isNaN(branchId)) {
    res.status(400).json({ error: 'Invalid branch' });
    return null;
  }
  if (req.user.role === 'branch' && branchId !== req.user.branch_id) {
    res.status(403).json({ error: 'Access denied: You can only message from your own branch' });
    return null;
  }
  return branchId;
}

// Messages written by the other side that the viewer has not read yet
function unreadFilter(query, user) {
  return isHq(user)
    ? query.eq('sender_role', 'branch').eq('read_by_hq', 0)
    : query.neq('sender_role', 'branch').eq('read_by_branch', 0).eq('branch_id', user.branch_id);
}

// GET /api/messages/unread-count  (sidebar badge)
router.get('/unread-count', async (req, res) => {
  if (!isHq(req.user) && !req.user.branch_id) return res.json({ unread: 0 });
  const { count, error } = await unreadFilter(
    supabase.from('messages').select('id', { count: 'exact', head: true }),
    req.user
  );
  if (error) throw new Error(error.message);
  res.json({ unread: count || 0 });
});

// GET /api/messages/conversations
// HQ: every active branch with its latest message and unread count.
// Branch: just its own conversation.
router.get('/conversations', async (req, res) => {
  let branchQuery = supabase.from('branches').select('id, name, town').eq('active', 1).order('name');
  if (!isHq(req.user)) branchQuery = branchQuery.eq('id', req.user.branch_id);
  const [branches, messages] = await Promise.all([
    run(branchQuery),
    fetchAll(() => {
      let q = supabase
        .from('messages')
        .select('id, branch_id, body, attachment_name, sender_name, sender_role, read_by_hq, read_by_branch, created_at');
      if (!isHq(req.user)) q = q.eq('branch_id', req.user.branch_id);
      return q.order('id', { ascending: true });
    })
  ]);

  const byBranch = {};
  for (const m of messages) {
    const c = (byBranch[m.branch_id] = byBranch[m.branch_id] || { last: null, unread: 0 });
    c.last = m;
    const unread = isHq(req.user)
      ? m.sender_role === 'branch' && m.read_by_hq === 0
      : m.sender_role !== 'branch' && m.read_by_branch === 0;
    if (unread) c.unread += 1;
  }

  const conversations = branches.map((b) => {
    const c = byBranch[b.id] || { last: null, unread: 0 };
    return {
      branch_id: b.id,
      branch_name: b.name,
      branch_town: b.town,
      unread: c.unread,
      last_message: c.last
        ? {
            id: c.last.id,
            body: c.last.body,
            attachment_name: c.last.attachment_name,
            sender_name: c.last.sender_name,
            sender_role: c.last.sender_role,
            created_at: c.last.created_at
          }
        : null
    };
  });

  // Most recent activity first; branches with no messages keep alphabetical order
  conversations.sort((a, b) => (b.last_message?.id || 0) - (a.last_message?.id || 0));

  res.json(conversations);
});

// GET /api/messages/branch/:branchId?after=<id>
// Returns the conversation (or only messages newer than `after`) and marks
// the other side's messages as read for the viewer.
router.get('/branch/:branchId', async (req, res) => {
  const branchId = resolveBranchId(req, res);
  if (branchId === null) return;

  const after = parseInt(req.query.after, 10);
  let q = supabase.from('messages').select('*').eq('branch_id', branchId);
  if (!isNaN(after)) {
    q = q.gt('id', after).order('id', { ascending: true }).limit(PAGE_LIMIT);
  } else {
    // Latest PAGE_LIMIT messages, returned oldest-first
    q = q.order('id', { ascending: false }).limit(PAGE_LIMIT);
  }
  let messages = await run(q);
  if (isNaN(after)) messages = messages.reverse();

  const readColumn = isHq(req.user) ? 'read_by_hq' : 'read_by_branch';
  let markRead = supabase.from('messages').update({ [readColumn]: 1 }).eq('branch_id', branchId).eq(readColumn, 0);
  markRead = isHq(req.user) ? markRead.eq('sender_role', 'branch') : markRead.neq('sender_role', 'branch');
  await run(markRead);

  res.json(messages);
});

// POST /api/messages/branch/:branchId  { body, attachment_url?, attachment_name? }
router.post('/branch/:branchId', async (req, res) => {
  const branchId = resolveBranchId(req, res);
  if (branchId === null) return;

  const body = String(req.body.body || '').trim();
  const attachmentUrl = req.body.attachment_url ? String(req.body.attachment_url).trim() : null;

  if (!body && !attachmentUrl) {
    return res.status(400).json({ error: 'Message cannot be empty' });
  }
  if (body.length > MAX_BODY_LENGTH) {
    return res.status(400).json({ error: `Message is too long (max ${MAX_BODY_LENGTH} characters)` });
  }

  const branch = await run(supabase.from('branches').select('id').eq('id', branchId).maybeSingle());
  if (!branch) {
    return res.status(404).json({ error: 'Branch not found' });
  }

  const fromHq = isHq(req.user);
  const message = await insertOne('messages', {
    branch_id: branchId,
    sender_id: req.user.id,
    sender_name: req.user.name,
    sender_role: req.user.role,
    body,
    attachment_url: attachmentUrl,
    attachment_name: attachmentUrl ? (req.body.attachment_name || 'Attachment') : null,
    read_by_hq: fromHq ? 1 : 0,
    read_by_branch: fromHq ? 0 : 1
  });

  res.status(201).json(message);
});

module.exports = router;
