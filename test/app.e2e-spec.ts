import { DiscoveryWorker } from '../src/discovery.worker';
import { NotificationsService } from '../src/notifications/notifications.service';
import {
  before as beforeAll,
  after as afterAll,
  it,
  describe,
} from 'node:test';
import assert from 'node:assert/strict';
import { Test } from '@nestjs/testing';
import { ValidationPipe, INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { MailerService } from '../src/auth/mailer.service';
import { DataSource } from 'typeorm';
describe('Workspace PostgreSQL', () => {
  let app: INestApplication;
  let token = '';
  const reset = async (_email: string, value: string) => {
    token = value;
  };
  const password = 'Test!Pass2026';
  const email = randomUUID() + '@example.com';
  const other = randomUUID() + '@example.com';
  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL)
      throw new Error(
        'Set TEST_DATABASE_URL to a migrated disposable database',
      );
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.JWT_SECRET = randomUUID();
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue({ sendPasswordReset: reset })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });
  afterAll(async () => {
    if (app) {
      await app
        .get(DataSource)
        .query('DELETE FROM users WHERE email IN ($1,$2)', [email, other]);
      await app.close();
    }
  });
  it('validates requests, persists private resources and revokes sessions', async () => {
    const r = request(app.getHttpServer());
    await r.get('/health').expect(200);
    await r.get('/profile').expect(401);
    await r.post('/auth/register').send({}).expect(400);
    const register = (address: string) =>
      r.post('/auth/register').send({
        firstName: 'Case',
        lastName: 'Example',
        password,
        email: address,
        termsAccepted: true,
      });
    const a = 'Bearer ' + (await register(email).expect(201)).body.accessToken;
    const b = 'Bearer ' + (await register(other).expect(201)).body.accessToken;
    await register(email).expect(409);
    const get = (path: string) =>
      r
        .get('/' + path)
        .set('Authorization', a)
        .expect(200);
    for (const path of [
      'auth/me',
      'account',
      'profile',
      'preferences',
      'templates',
      'applications',
      'applications/simulated',
      'notifications',
      'notification-preferences',
      'dashboard/summary',
      'dashboard/activity',
      'cvs',
      'bookmarks',
      'discovery/sources',
    ])
      await get(path);
    const profile = {
      ...(await get('profile')).body,
      fullName: 'Example Person',
      email,
      skills: [{ name: 'SQL', level: 'Advanced' }],
    };
    await r.put('/profile').set('Authorization', a).send(profile).expect(200);
    await r
      .put('/profile')
      .set('Authorization', a)
      .send({ ...profile, skills: [{ name: 42 }] })
      .expect(400);
    assert.equal(
      (await r.get('/profile').set('Authorization', b)).body.fullName,
      '',
    );
    const job = 'demo-frontend-developer';
    const draft = {
      fullName: profile.fullName,
      email,
      targetOpportunityId: job,
      templateId: 'builtin-classic',
      summary: 'Example',
      skills: 'SQL',
      phone: '',
      headline: '',
      location: '',
      experienceHighlights: '',
      educationHighlights: '',
      projects: '',
      certificationHighlights: '',
      languages: '',
    };
    const version = (
      await r
        .post('/resumes')
        .set('Authorization', a)
        .send({ draft, approve: false })
        .expect(201)
    ).body.id;
    assert.deepEqual((await get('resumes/' + version)).body, draft);
    await r
      .get('/resumes/' + version + '/file')
      .set('Authorization', a)
      .expect(404);
    await r
      .get('/resumes/' + version)
      .set('Authorization', b)
      .expect(404);
    assert.deepEqual(
      (await r.get('/resumes').set('Authorization', b)).body,
      [],
    );
    await r
      .post('/resumes')
      .set('Authorization', b)
      .send({ draft, approve: true })
      .expect(400);
    await r
      .post('/ai/fit')
      .set('Authorization', a)
      .send({ job, consent: true, revision: 'obsolete' })
      .expect(409);
    assert.ok(
      (await get('resume-targets')).body.some(
        (item: { id: string }) => item.id === job,
      ),
    );
    const preferences = {
      ...(await get('preferences')).body,
      jobTitles: ['Developer'],
      locations: ['Canada'],
    };
    await r
      .put('/preferences')
      .set('Authorization', a)
      .send(preferences)
      .expect(200);
    assert.equal(
      (await get('opportunities/demo-frontend-developer/match')).body.score,
      60,
    );
    const source =
      '\\documentclass{article}\\begin{document}Demo\\end{document}';
    const template = (
      await r
        .post('/templates')
        .set('Authorization', a)
        .send({ name: 'Demo', source })
        .expect(201)
    ).body;
    await r
      .put('/templates/default')
      .set('Authorization', a)
      .send({ templateId: template.id })
      .expect(200);
    await r
      .put('/templates/' + template.id)
      .set('Authorization', a)
      .send({ name: 'Changed', source })
      .expect(200);
    await r
      .delete('/templates/' + template.id)
      .set('Authorization', a)
      .expect(200);
    assert.equal(
      (await get('templates')).body.defaultTemplateId,
      'builtin-modern-minimal',
    );
    await r
      .put('/notification-preferences')
      .set('Authorization', a)
      .send({ job: false, application: true, cv: true, discovery: true })
      .expect(200);
    const role = (await get('opportunities?limit=50')).body.items[0].id;
    await r
      .put('/bookmarks/' + role)
      .set('Authorization', a)
      .expect(200);
    await r.get('/bookmarks').set('Authorization', b).expect(200, { ids: [] });
    assert.equal((await get('notifications')).body.total, 0);
    const post = (path: string, data = {}) =>
      r
        .post('/' + path)
        .set('Authorization', a)
        .send(data)
        .expect(201);
    await post('applications/simulated', { opportunityId: role });
    await post('applications/simulated', { opportunityId: role });
    assert.equal((await get('applications/simulated')).body.length, 1);
    await r
      .put('/discovery/sources')
      .set('Authorization', a)
      .send({ sources: ['company-sites'], frequency: 'weekly' })
      .expect(200);
    assert.deepEqual((await get('discovery/sources')).body.sources, [
      'company-sites',
    ]);
    const run = (await post('discovery/runs')).body;
    await post('discovery/runs/' + run.id + '/cancel');
    await r
      .get('/discovery/runs/' + run.id)
      .set('Authorization', b)
      .expect(404);
    const entry = (
      await post('applications', {
        jobTitle: 'Analyst',
        company: 'Example',
        applicationDate: '2026-01-10',
        cvVersion: '1',
        notes: '',
        status: 'planned',
      })
    ).body;
    await r
      .delete('/applications/' + entry.id)
      .set('Authorization', b)
      .expect(404);
    await r
      .patch('/applications/' + entry.id)
      .set('Authorization', a)
      .send({ notes: 'Applied', nextStatus: 'applied' })
      .expect(200);
    assert.equal((await get('applications')).body[0].history.length, 2);
    const cv = (
      await r
        .post('/cvs')
        .set('Authorization', a)
        .attach('file', Buffer.from('%PDF-1.5'), 'resume.pdf')
        .expect(201)
    ).body;
    await r
      .get('/cvs/' + cv.id + '/file')
      .set('Authorization', b)
      .expect(404);
    await r
      .patch('/cvs/' + cv.id)
      .set('Authorization', a)
      .send({
        fullName: 'Example',
        email,
        phone: '',
        headline: '',
        location: '',
        skills: ['SQL'],
      })
      .expect(200);
    assert.equal((await get('cvs')).body[0].corrections.skills[0], 'SQL');
    assert.equal((await get('dashboard/summary')).body.cvs, 1);
    await r
      .delete('/cvs/' + cv.id)
      .set('Authorization', a)
      .expect(200);
    await r
      .get('/cvs/' + cv.id + '/file')
      .set('Authorization', a)
      .expect(404);
    await r
      .patch('/account')
      .set('Authorization', a)
      .send({ language: 'fr', privateProfile: true })
      .expect(200);
    assert.equal((await get('account')).body.settings.language, 'fr');
    await r
      .patch('/account')
      .set('Authorization', a)
      .send({ email: other })
      .expect(403);
    await post('notifications/read-all');
    assert.equal((await get('notifications?status=unread')).body.total, 0);
    await post('auth/forgot-password', { email });
    assert.ok(token);
    await post('auth/reset-password', { token, newPassword: password + '1' });
    await r
      .post('/auth/reset-password')
      .send({ token, newPassword: password })
      .expect(401);
    await r.get('/account').set('Authorization', a).expect(401);
    const session = (
      await r
        .post('/auth/login')
        .send({ email, password: password + '1', rememberMe: false })
        .expect(201)
    ).body;
    await r
      .post('/auth/logout')
      .set('Authorization', 'Bearer ' + session.accessToken)
      .expect(201);
    await r
      .get('/account')
      .set('Authorization', 'Bearer ' + session.accessToken)
      .expect(401);
    await r
      .delete('/account')
      .set('Authorization', b)
      .send({ password })
      .expect(200);
    await r.get('/profile').set('Authorization', b).expect(401);
  });
  it('deduplicates scheduled work and preserves the catalog after failed retries', async () => {
    const db = app.get(DataSource);
    app.get(DiscoveryWorker).onModuleDestroy();
    const tick = () =>
      new DiscoveryWorker(db, app.get(NotificationsService)).tick();
    const address = randomUUID() + '@example.com';
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: address,
        password,
        firstName: 'Test',
        lastName: 'Run',
        termsAccepted: true,
      })
      .expect(201);
    const [owner] = await db.query('SELECT id FROM users WHERE email=$1', [
      address,
    ]);
    const timezone = new Date().getUTCHours() < 8 ? 'Etc/GMT-10' : 'UTC';
    await db.query(
      "INSERT INTO discovery_sources(user_id,sources,frequency,timezone,scheduled) VALUES($1,ARRAY['greenhouse'],'daily',$2,true) ON CONFLICT(user_id) DO UPDATE SET sources=excluded.sources,frequency='daily',timezone=$2,scheduled=true",
      [owner.id, timezone],
    );
    await db.query(
      'INSERT INTO job_preferences(user_id,data) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data',
      [
        owner.id,
        {
          discovery: { enabled: true, frequency: 'daily' },
          jobTitles: ['Developer'],
        },
      ],
    );
    const original = global.fetch;
    const runs = () =>
      db.query(
        'SELECT status,attempts FROM discovery_runs WHERE user_id=$1 ORDER BY created_at',
        [owner.id],
      );
    try {
      global.fetch = async () =>
        Response.json({
          jobs: [
            {
              id: 990001,
              title: 'Test Developer',
              content: 'Python development',
              absolute_url: 'https://example.com/fixture',
              location: { name: 'Remote' },
              updated_at: '2026-01-01',
            },
          ],
        });
      await tick();
      await tick();
      assert.deepEqual(await runs(), [{ status: 'completed', attempts: 1 }]);
      await db.query(
        "UPDATE discovery_sources SET frequency='weekly' WHERE user_id=$1",
        [owner.id],
      );
      global.fetch = async () => new Response('', { status: 429 });
      for (let n = 0; n < 3; n++) {
        await db.query(
          "UPDATE discovery_runs SET claimed_at=now()-interval '2 minutes' WHERE user_id=$1 AND status='queued'",
          [owner.id],
        );
        await tick();
      }
      assert.deepEqual((await runs())[1], { status: 'failed', attempts: 3 });
      assert.equal(
        (
          await db.query(
            "SELECT data FROM job_opportunities WHERE id='greenhouse-canonical-990001'",
          )
        )[0].data.active,
        true,
      );
      await db.query(
        "UPDATE discovery_sources SET frequency='never' WHERE user_id=$1",
        [owner.id],
      );
      await tick();
      assert.equal((await runs()).length, 2);
    } finally {
      global.fetch = original;
      await db.query('DELETE FROM users WHERE id=$1', [owner.id]);
    }
  });
});
