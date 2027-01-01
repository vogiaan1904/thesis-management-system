import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import { UserRole } from '@prisma/client';
import { startTestApp, TestApp } from './support/test-app';

describe('Authentication and roles (e2e)', () => {
  let t: TestApp;
  const password = 'e2e-password';
  const http = () => request(t.app.getHttpServer());

  beforeAll(async () => {
    t = await startTestApp();
    const hash = await bcrypt.hash(password, 4);
    await t.createUser({ email: 'active@example.test', password: hash });
    await t.createUser({
      email: 'inactive@example.test',
      password: hash,
      isActive: false,
    });
  });

  afterAll(() => t?.app.close());

  const login = (email: string, pass = password) =>
    http().post('/api/auth/login').send({ email, password: pass });

  it('should log in and use the returned token', async () => {
    const { body } = await login('active@example.test').expect(201);
    expect(body.user).not.toHaveProperty('password');

    const profile = await http()
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${body.access_token}`)
      .expect(200);

    expect(profile.body).toMatchObject({ email: 'active@example.test' });
  });

  it('should refuse a wrong password', () =>
    login('active@example.test', 'wrong').expect(401));

  it('should refuse login to an inactive user', () =>
    login('inactive@example.test').expect(401));

  it('should refuse a token whose user has since been deactivated', async () => {
    const user = await t.createUser({});
    const token = t.bearer(user);
    await http()
      .get('/api/auth/profile')
      .set('Authorization', token)
      .expect(200);

    await t.prisma.user.update({
      where: { id: user.id },
      data: { isActive: false },
    });

    await http()
      .get('/api/auth/profile')
      .set('Authorization', token)
      .expect(401);
  });

  it('should keep the health check public', () =>
    http().get('/api/health').expect(200));

  it('should require a token on other routes', () =>
    http().get('/api/course-enrollments').expect(401));

  it.each([
    [UserRole.STUDENT, 403],
    [UserRole.INSTRUCTOR, 403],
    [UserRole.ADMIN, 200],
  ])('should answer %s with %i on an admin route', async (role, status) => {
    const user = await t.createUser({ role });

    await http()
      .get('/api/course-enrollments')
      .set('Authorization', t.bearer(user))
      .expect(status);
  });
});
