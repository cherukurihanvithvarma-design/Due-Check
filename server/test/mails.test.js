import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { timeFromGmailId } from '../src/services/receivedAt.js';
import { Mail } from '../src/models/Mail.js';
import { useTestApp } from './helpers.js';

const soon = () => new Date(Date.now() + 24 * 3_600_000).toISOString();
const sample = (overrides = {}) => ({
  title: 'Take home assignment',
  from: 'Example Labs',
  text: 'Please submit your project on the portal before the date given in this mail.',
  category: 'Assignment',
  deadline: soon(),
  checklist: [{ text: 'Write README' }, { text: 'Push to GitHub' }],
  ...overrides,
});

const DRIVE = `Subject: Example Labs campus placement drive
Eligible batch 2027. Package 6 LPA. Apply now at https://example.com/apply
Last date: 30-12-2099`;

describe('mails API', () => {
  const api = useTestApp();
  const create = async (overrides) => (await api.post('/api/mails').send(sample(overrides))).body;

  it('reads a pasted mail without saving it', async () => {
    const response = await api.post('/api/mails/analyse').send({ text: DRIVE });

    assert.equal(response.body.category, 'Job or internship drive');
    assert.deepEqual(response.body.familiar, { match: 'new' });
    assert.equal(response.body.title, 'Example Labs campus placement drive');
    assert.equal(response.body.link, 'https://example.com/apply');
    assert.ok(response.body.deadline);
    assert.equal((await api.get('/api/mails')).body.length, 0);
    assert.equal((await api.post('/api/mails/analyse').send({ text: '  ' })).status, 400);
  });

  it('learns from a correction you save', async () => {
    const text = 'Subject: Sarthaka update\nSarthaka drive code released for your batch. Check the portal today.';
    for (let i = 0; i < 3; i++) await create({ title: 'Sarthaka update', text, category: 'Results', deadline: null });

    const response = await api.post('/api/mails/analyse').send({ text });

    assert.equal(response.body.category, 'Results');
    assert.equal(response.body.familiar.match, 'same');
    assert.equal(response.body.learnedFrom, 3);
  });

  it('learns a kind you name yourself and recognises the next one', async () => {
    const text = 'Hostel mess menu has changed for block C. Please vote for next week dishes today.';
    await create({ title: 'Mess menu', text, category: 'Hostel', deadline: null });

    const next = await api.post('/api/mails/analyse').send({ text: 'Hostel mess menu has changed for block D. Please vote for dishes today.' });

    assert.equal(next.body.category, 'Hostel');
    assert.equal(next.body.familiar.match, 'similar');
  });

  it('ranks by seriousness and reports what it learned', async () => {
    await create({ title: 'Fest', category: 'Event', deadline: null, text: 'You are invited to the cultural fest. Join us for the celebration and music on campus.' });
    await create({ title: 'Due tomorrow' });

    const list = (await api.get('/api/mails')).body;
    const learned = (await api.get('/api/mails/insights')).body;

    assert.deepEqual(list.map((mail) => [mail.title, mail.severity.level]), [['Due tomorrow', 'high'], ['Fest', 'low']]);
    assert.equal(learned.total, 2);
    assert.deepEqual(learned.senders, [{ _id: 'Example Labs', count: 2 }]);
  });

  it('keeps every scanned mail once, with the important ones on top', async () => {
    const important = { gmailId: 'a', from: 'HR', text: 'You are shortlisted for the interview. Deadline: 30-12-2099' };
    const noise = { gmailId: 'b', from: 'Shop', text: 'Discount sale newsletter, unsubscribe any time.' };

    assert.equal((await api.post('/api/mails/ingest').send(important)).status, 201);
    assert.equal((await api.post('/api/mails/ingest').send(important)).status, 409);
    assert.equal((await api.post('/api/mails/ingest').send(noise)).body.mail.severity.level, 'low');
    assert.deepEqual((await api.get('/api/mails')).body.map((mail) => mail.gmailId), ['a', 'b']);
    assert.equal((await api.get('/api/mails/insights')).body.total, 0); // not confirmed by you yet
  });

  it('rejects a command pasted by mistake', async () => {
    const response = await api.post('/api/mails/analyse').send({ text: 'npm --prefix "$HOME/Documents/client" run dev' });

    assert.equal(response.status, 400);
  });

  it('reads text copied from Gmail, header lines and all', async () => {
    const text = ['Career Centre via example.in', '6:35 PM (5 hours ago)', 'to batch_2027, HoD, Director', 'Good evening all',
      'Sample Campus Quiz 2026, a national quiz competition, is still open.', 'Registration Link: https://example.com/q',
      'Revised Last Date to Register: 18th December 2099'].join('\n');

    const { body } = await api.post('/api/mails/analyse').send({ text });

    assert.equal(body.from, 'Career Centre');
    assert.match(body.title, /^Sample Campus Quiz/);
    assert.ok(body.highlights.some((line) => line.includes('Last Date')));
    assert.ok(!body.text.includes('HoD'));
  });

  it('flags scanned mail that looks like what you taught, even without a deadline', async () => {
    const text = 'The hostel committee has posted the weekly mess menu for all blocks to read.';
    await create({ title: 'Mess menu', from: 'Warden', text, category: 'Other', deadline: null });

    const scanned = await api.post('/api/mails/ingest').send({ gmailId: 'w', from: 'Warden', text: 'Fresh notice about timings.' });

    assert.equal(scanned.status, 201);
    assert.equal(scanned.body.mail.source, 'scanned');
    assert.equal(scanned.body.mail.related.sameSender, 1);
    assert.equal((await api.get('/api/mails/insights')).body.total, 1);
  });

  it('ranks by your own mark, deadline or not', async () => {
    const mail = await create({ category: 'Event', deadline: null });

    const yes = await api.patch(`/api/mails/${mail._id}`).send({ important: true });
    const no = await api.patch(`/api/mails/${mail._id}`).send({ important: false });

    assert.equal(yes.body.severity.level, 'medium');
    assert.equal(no.body.severity.level, 'low');
  });

  it('keeps routine alerts and codes at the bottom', async () => {
    for (const title of ['1 person viewed your profile', 'Your verification code', 'Network Engineer at Sample and 12 more jobs']) {
      const mail = await create({ title, category: 'Assignment', deadline: null });

      assert.equal(mail.severity.level, 'low', title);
    }
  });

  it('lists the mail received between two times', async () => {
    const send = (gmailId, receivedAt) =>
      api.post('/api/mails/ingest').send({ gmailId, from: 'Office', text: `Subject: ${gmailId}\nNotice`, receivedAt });
    await send('early', '2026-11-05T10:00:00Z');
    await send('inside', '2026-12-03T10:00:00Z');

    const list = await api.get('/api/mails?after=2026-12-01T00:00:00Z&before=2026-12-08T00:00:00Z');

    assert.deepEqual(list.body.map((mail) => mail.gmailId), ['inside']);
    assert.equal((await api.get('/api/mails?after=soon')).status, 400);
  });

  it('remembers what mattered in a past period, even once it has expired', async () => {
    const send = (gmailId, text) =>
      api.post('/api/mails/ingest').send({ gmailId, from: 'Office', text, receivedAt: '2026-10-05T10:00:00Z' });
    await send('h1', 'Subject: Fee\nThe last date is 12 October 2026.');
    await send('h2', 'Subject: Notice\nThe library has new chairs.');

    const list = await api.get('/api/mails?after=2026-10-01T00:00:00Z&before=2026-11-01T00:00:00Z');
    const byId = Object.fromEntries(list.body.map((mail) => [mail.gmailId, mail]));

    assert.equal(byId.h1.severity.level, 'missed');
    assert.equal(byId.h1.mattered, true);
    assert.equal(byId.h2.mattered, false);
  });

  it('reads the arrival time from a Gmail id', () => {
    assert.equal(timeFromGmailId('1a27e2271b6d1ad4').getTime(), 0x1a27e2271b6);
    assert.equal(timeFromGmailId('not-an-id'), null);
  });

  it('flags new mail from a sender you taught, or about your application', async () => {
    await create({ title: 'Hiring process', important: true, from: 'Sample Talent', category: 'Job or internship drive', deadline: null,
      text: 'Subject: Hiring process\nYour application has moved to the next round. Our team will share the details.' });
    const send = (gmailId, from, text) =>
      api.post('/api/mails/ingest').send({ gmailId, from, text, receivedAt: new Date().toISOString() });

    const sameSender = await send('s1', 'Sample Talent', 'Subject: An update\nWe have reviewed your profile.');
    const similar = await send('s2', 'Another Firm', 'Subject: Process update\nYour application has moved to the next round. Our team will share the details.');
    const unrelated = await send('s3', 'Third Firm', 'Subject: Hello\nThe weather has been pleasant lately.');

    assert.equal(sameSender.body.mail.severity.level, 'medium');
    assert.equal(similar.body.mail.severity.level, 'medium');
    assert.equal(unrelated.body.mail.severity.level, 'low');
  });

  it('puts the mail you said you were expecting on top', async () => {
    await api.post('/api/watches').send({ sentence: 'I will get a mail from Zentro in the next 10 days' }).expect(201);
    const res = await api.post('/api/mails/ingest').send({ gmailId: 'w1', from: 'no-reply', text: 'Subject: Registration\nZentro registration is open for you.', receivedAt: new Date().toISOString() });

    assert.equal(res.body.mail.severity.level, 'high');
    assert.equal(res.body.mail.expected, 'Zentro');
    await api.post('/api/watches').send({ sentence: 'flag something soon' }).expect(400);
  });

  it('treats a do-it-now mail with no date as urgent', async () => {
    const text = [
      'Subject: Assessment update',
      'Hi Candidate,',
      "Congratulations! You've cleared our first round. To proceed, please participate in the Coding Assessment immediately. Do not exit the assessment browser.",
      'Important: Failure to participate will lead to disqualification.',
    ].join('\n');
    const res = await api.post('/api/mails/ingest').send({ gmailId: 'u1', from: 'donotreply', address: 'donotreply@mail.sample-corp.com', text, receivedAt: new Date().toISOString() });

    assert.equal(res.body.mail.severity.level, 'high');
    assert.equal(res.body.mail.severity.urgent, true);
  });

  it('keeps an old open deadline in the list after hundreds of newer mails', async () => {
    const mine = await create({ title: 'Due soon', deadline: new Date(Date.now() + 86_400_000).toISOString() });
    await Mail.insertMany(Array.from({ length: 320 }, (_, i) => ({ title: `Notice ${i}`, text: 'A short notice.' })));

    const list = await api.get('/api/mails');

    assert.equal(list.body[0]._id, mine._id);
    assert.equal(list.body[0].text, undefined);
  });

  it('completes a mail that was first saved with only its preview', async () => {
    const send = (text) =>
      api.post('/api/mails/ingest').send({ gmailId: 'p1', from: 'Office', text, receivedAt: '2026-12-15T10:00:00Z' });
    await send('Subject: Event\nYou are invited').expect(201);

    const again = await send('Subject: Event\nYou are invited to the annual meet, which runs 18-20 December 2026.');

    assert.equal(again.status, 200);
    assert.match(again.body.mail.deadline, /^2026-12-20/);
    await send('Subject: Event\nYou are invited').expect(409);
    assert.equal((await api.get('/api/mails')).body.length, 1);
  });

  it('keeps a job offer flagged after it has been opened', async () => {
    const res = await api.post('/api/mails/ingest').send({ gmailId: 'o1', from: 'HR', text: 'Subject: Visit\nCongratulations on securing a job offer with us.' });
    await api.put(`/api/mails/${res.body.mail._id}/seen`).expect(204);

    assert.equal((await api.get(`/api/mails/${res.body.mail._id}`)).body.severity.level, 'medium');
  });

  it('puts an upcoming session on top and keeps this month\u2019s past one in view', async () => {
    const send = (gmailId, sent) =>
      api.post('/api/mails/ingest').send({ gmailId, from: 'Mentor', receivedAt: sent.toISOString(), text: 'Subject: Session\nTimings: 11:00 PM to 11:59 PM\nhttps://teams.microsoft.com/l/meetup-join/sample' });
    const today = new Date();
    const earlier = new Date(today.getFullYear(), today.getMonth(), 1, 0, 0);

    const next = await send('m1', today);
    assert.equal(next.body.mail.severity.level, 'high');
    if (today.getDate() > 1) {
      const past = await send('m2', earlier);
      assert.equal(past.body.mail.severity.level, 'medium');
      assert.equal(past.body.mail.severity.ended, true);
    }
  });

  it('flags recruiting mail from a company never seen before', async () => {
    const bodies = [
      'We are recruiting for trainee roles and found your resume.',
      'Complete your registration here: https://example.com/register',
      'Your exam link: https://example.com/exam',
      'Thank you for attending the interview. We will get back to you.',
    ];
    for (const [index, body] of bodies.entries()) {
      const res = await api.post('/api/mails/ingest').send({ gmailId: `n${index}`, from: 'Unheard Of Labs', address: 'team@unheard-sample.com', text: `Subject: Hello\n${body}`, receivedAt: new Date().toISOString() });

      assert.equal(res.body.mail.severity.level, 'medium', body);
    }
  });

  it('flags company mail until it is opened', async () => {
    const send = (gmailId, address, receivedAt = new Date().toISOString()) =>
      api.post('/api/mails/ingest').send({ gmailId, from: 'Recruitment', address, text: 'Subject: Process update\nYour profile is being reviewed.', receivedAt });

    const fresh = await send('c1', 'hr@accenture.com');
    const old = await send('c2', 'hr@accenture.com', '2025-01-01T00:00:00Z');
    const board = await send('c3', 'jobs@linkedin.com');

    assert.equal(fresh.body.mail.severity.level, 'medium');
    assert.equal(old.body.mail.severity.level, 'low');
    assert.equal(board.body.mail.severity.level, 'low');

    // Nothing is unread any more, so the mail counts as opened.
    await api.post('/api/mails/unread').send({ since: '2026-01-01T00:00:00Z', ids: [] }).expect(204);
    const opened = await api.get(`/api/mails/${fresh.body.mail._id}`);
    assert.equal(opened.body.severity.level, 'low');
    await api.post('/api/mails/unread').send({ since: 'soon', ids: [] }).expect(400);
    await api.post('/api/mails/opened').send({ ids: [1] }).expect(400);
  });

  it('keeps a mail opened in Gmail as opened when it is scanned', async () => {
    const send = (gmailId, opened) => api.post('/api/mails/ingest').send({
      gmailId, opened, from: 'Recruitment', address: 'hr@accenture.com', text: 'Subject: Process update\nYour profile is being reviewed.', receivedAt: new Date().toISOString(),
    });
    assert.equal((await send('p1', true)).body.mail.severity.level, 'low');
    assert.equal((await send('p2', false)).body.mail.severity.level, 'medium');
  });

  it('marks only the named mail as opened', async () => {
    const send = (gmailId) => api.post('/api/mails/ingest').send({
      gmailId, from: 'Recruitment', address: 'hr@accenture.com', text: 'Subject: Process update\nYour profile is being reviewed.', receivedAt: new Date().toISOString(),
    });
    const first = await send('o1');
    const second = await send('o2');
    await api.post('/api/mails/opened').send({ ids: ['o1'] }).expect(204);

    assert.equal((await api.get(`/api/mails/${first.body.mail._id}`)).body.severity.level, 'low');
    assert.equal((await api.get(`/api/mails/${second.body.mail._id}`)).body.severity.level, 'medium');
  });

  it('ticks, adds and protects newer changes', async () => {
    const mail = await create();
    await api.patch(`/api/mails/${mail._id}/checklist/${mail.checklist[0]._id}`).send({ done: true });

    const added = await api.post(`/api/mails/${mail._id}/checklist`).send({ text: 'Record a demo' });
    const stale = await api.patch(`/api/mails/${mail._id}`).send(mail);

    assert.deepEqual(added.body.checklist.map((item) => item.done), [true, false, false]);
    assert.equal(stale.status, 409);
    assert.equal((await api.delete(`/api/mails/${mail._id}`)).status, 204);
    assert.equal((await api.get(`/api/mails/${mail._id}`)).status, 404);
  });

  for (const [name, fields] of Object.entries({
    'no title': { title: '' },
    'very long kind': { category: 'x'.repeat(41) },
    'bad date': { deadline: 'tomorrow' },
    'script link': { link: 'javascript:alert(1)' },
    'empty item': { checklist: [null] },
    'object title': { title: { a: 1 } },
  })) {
    it(`rejects ${name} with a 400`, async () => {
      assert.equal((await api.post('/api/mails').send(sample(fields))).status, 400);
    });
  }

  it('refuses requests addressed to another host name', async () => {
    assert.equal((await api.get('/api/mails').set('Host', 'evil.example')).status, 403);
  });
});
