// Builds the data for the demo website: made-up mails go through the real server code, and the
// answers are saved as a file the website shows. Run it with: npm run demo-data
// It uses its own database, so it never touches your real mail.
import { writeFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDb } from '../src/config/db.js';

const HOUR = 3_600_000;
const now = Date.now();
const ago = (hours) => new Date(now - hours * HOUR).toISOString();
const inHours = (hours) => new Date(now + hours * HOUR);
const when = (hours) => inHours(hours).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

// Every name, address and link here is invented.
const SCANNED = [
  {
    gmailId: 'demo0', from: 'Frigga Cloud Labs', receivedAt: ago(4),
    text: `Subject: Technical Assessment – Software Developer Intern | Frigga Cloud\nAs the next step in the evaluation process, please complete the practical software development challenge.\nSubmit your solution by ${when(48)} at 6:00 PM.\nhttps://example.com/frigga-assessment`,
  },
  {
    gmailId: 'demo1', from: 'Training Cell', receivedAt: ago(5),
    text: `Subject: Mandatory resume workshop\nAll 2027 batch students must attend the resume workshop on ${when(78)} at 3:00 PM.\nJoin: https://meet.google.com/abc-defg-hij`,
  },
  {
    gmailId: 'demo2', from: 'Sample Cloud Careers', receivedAt: ago(8),
    text: `Subject: Placement drive for the 2027 batch\nEligible students can apply now. Package 6 LPA.\nApply here: https://example.com/apply\nLast date: ${when(60)}`,
  },
  {
    gmailId: 'demo3', from: 'Career Centre', receivedAt: ago(3),
    text: `Subject: Interview invitation\nYou have been shortlisted. Your technical interview is on ${when(100)} at 11:00 AM.\nReport to the placement office.`,
  },
  {
    gmailId: 'demo4', from: 'Examination Cell', receivedAt: ago(26),
    text: `Subject: Hall ticket for end semester exams\nYour hall ticket is ready. Download it from the portal before ${when(90)}.\nhttps://example.com/hall-ticket`,
  },
  {
    gmailId: 'demo5', from: 'Accounts Office', receivedAt: ago(30),
    text: `Subject: Fee payment reminder\nPlease pay the semester fee by ${when(120)}. A late fee applies after that date.`,
  },
  {
    gmailId: 'demo6', from: 'Coding Club', receivedAt: ago(50),
    text: `Subject: Hackathon registration\nRegister your team of three for the 24-hour hackathon by ${when(150)}.\nhttps://example.com/hackathon`,
  },
  {
    gmailId: 'demo7', from: 'Sample Store', receivedAt: ago(12),
    text: 'Subject: Weekend sale, 50% off\nBig discount offer this weekend only. Unsubscribe any time.',
  },
  {
    gmailId: 'demo8', from: 'Sample Jobs Alerts', receivedAt: ago(40),
    text: 'Subject: 12 new jobs for you\nRecently posted jobs that match your profile. Unsubscribe any time.',
  },
];

// A mail you "taught" that has already passed, so it shows as missed. It also makes the demo mail
// from the same sender rank higher, as a real taught mail would.
const TAUGHT = [
  {
    title: 'Aptitude test link', from: 'Training Cell', category: 'Placement', important: true,
    text: `Subject: Aptitude test link\nThe online aptitude test is on ${when(-200)}. Attempt it with the link below.\nhttps://example.com/aptitude`,
    deadline: inHours(-200).toISOString(),
  },
];

await connectDb('mongodb://127.0.0.1:27017/due_check_demo_build');
await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));

const api = request(createApp());
for (const mail of TAUGHT) await api.post('/api/mails').send(mail).expect(201);
for (const mail of SCANNED) await api.post('/api/mails/ingest').send(mail).expect(201);
await api.post('/api/watches').send({ sentence: 'I will get a mail from Accenture in the next 10 days' }).expect(201);

const get = async (path) => (await api.get(path).expect(200)).body;
const mails = await get('/api/mails');
const details = {};
for (const mail of mails) details[mail._id] = await get(`/api/mails/${mail._id}`);

const snapshot = { takenAt: now, mails, details, insights: await get('/api/mails/insights'), watches: await get('/api/watches') };
await writeFile(new URL('../../client/src/demo/snapshot.json', import.meta.url), JSON.stringify(snapshot, null, 1));
console.log(`Saved ${mails.length} made-up mails.`);
await mongoose.disconnect();
