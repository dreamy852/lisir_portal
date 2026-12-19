import {describe, expect, it} from 'vitest';
import {createTestHarness} from './helpers/test-app';

function buildValidRegistration(overrides: Record<string, unknown> = {}) {
  return {
    courseId: 'crs_s4_math_w1s1',
    studentName: 'Chan Tai Man',
    schoolName: 'Sample Secondary School',
    levelId: 'lvl_s4',
    guardianName: 'Chan Parent',
    guardianEmail: 'parent@example.com',
    guardianPhone: '91234567',
    relationship: 'mother',
    preferredLanguage: 'zh-HK',
    paymentMethod: 'fps',
    remarks: '',
    privacyAcknowledged: true,
    guardianConsentAcknowledged: true,
    marketingOptIn: false,
    turnstileToken: 'dev-local-pass',
    ...overrides,
  };
}

describe('Registration, Capacity/Waitlist, Receipt Upload & Manual Payment Verification', () => {
  it('enforces required guardian consent and form validation', async () => {
    const {request} = createTestHarness();
    const res = await request('/api/registrations', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(buildValidRegistration({guardianConsentAcknowledged: false})),
    });
    expect(res.status).toBe(400);
  });

  it('creates registration, blocks duplicates, and rejects closed courses', async () => {
    const {request, loginAsDevAdmin} = createTestHarness();

    const first = await request('/api/registrations', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(buildValidRegistration()),
    });
    expect(first.status).toBe(201);
    const created = (await first.json()) as {referenceCode: string; status: string};
    expect(created.referenceCode).toMatch(/^LSC-/);
    expect(created.status).toBe('pending_payment');

    // Duplicate check
    const dup = await request('/api/registrations', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(buildValidRegistration()),
    });
    expect(dup.status).toBe(409);

    // Closed course rejection
    const token = await loginAsDevAdmin();
    await request('/api/admin/courses/crs_s5_phys_w1s2/status', {
      method: 'PATCH',
      headers: {'Content-Type': 'application/json', Authorization: `Bearer ${token}`},
      body: JSON.stringify({enrolmentStatus: 'closed'}),
    });
    const closedAttempt = await request('/api/registrations', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(buildValidRegistration({courseId: 'crs_s5_phys_w1s2'})),
    });
    expect(closedAttempt.status).toBe(400);
  });

  it('places registrants on waitlist when full and waitlist_enabled, or rejects when disabled', async () => {
    const {request, sqlite} = createTestHarness();

    sqlite
      .prepare(`UPDATE courses SET max_capacity = 1, waitlist_enabled = 1 WHERE id = 'crs_s6_phys_w2s1'`)
      .run();

    const seat1 = await request('/api/registrations', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(
        buildValidRegistration({courseId: 'crs_s6_phys_w2s1', studentName: 'Student One'}),
      ),
    });
    expect(seat1.status).toBe(201);

    const seat2Waitlist = await request('/api/registrations', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(
        buildValidRegistration({
          courseId: 'crs_s6_phys_w2s1',
          studentName: 'Student Two',
          guardianEmail: 'parent2@example.com',
        }),
      ),
    });
    expect(seat2Waitlist.status).toBe(201);
    const waitJson = (await seat2Waitlist.json()) as {status: string};
    expect(waitJson.status).toBe('waitlisted');

    // Disable waitlist and ensure 409 full
    sqlite.prepare(`UPDATE courses SET waitlist_enabled = 0 WHERE id = 'crs_s6_phys_w2s1'`).run();
    const seat3Full = await request('/api/registrations', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(
        buildValidRegistration({
          courseId: 'crs_s6_phys_w2s1',
          studentName: 'Student Three',
          guardianEmail: 'parent3@example.com',
        }),
      ),
    });
    expect(seat3Full.status).toBe(409);
  });

  it('validates receipt file type/signature/size, blocks public access, and requires manual admin verification', async () => {
    const {request, loginAsDevAdmin} = createTestHarness();

    const regRes = await request('/api/registrations', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(buildValidRegistration()),
    });
    const {referenceCode} = (await regRes.json()) as {referenceCode: string};

    // 1. Reject invalid file type
    const badForm = new FormData();
    badForm.append('email', 'parent@example.com');
    badForm.append('file', new File(['alert(1)'], 'evil.html', {type: 'text/html'}));
    const badTypeRes = await request(`/api/registrations/${referenceCode}/receipt`, {
      method: 'POST',
      body: badForm,
    });
    expect(badTypeRes.status).toBe(400);

    // 2. Reject spoofed magic bytes
    const spoofForm = new FormData();
    spoofForm.append('email', 'parent@example.com');
    spoofForm.append('file', new File(['NOT_A_PNG'], 'fake.png', {type: 'image/png'}));
    const spoofRes = await request(`/api/registrations/${referenceCode}/receipt`, {
      method: 'POST',
      body: spoofForm,
    });
    expect(spoofRes.status).toBe(400);

    // 3. Reject oversized (> 8 MB)
    const bigBytes = new Uint8Array(8 * 1024 * 1024 + 10);
    bigBytes.set([0x89, 0x50, 0x4e, 0x47]);
    const bigForm = new FormData();
    bigForm.append('email', 'parent@example.com');
    bigForm.append('file', new File([bigBytes], 'big.png', {type: 'image/png'}));
    const bigRes = await request(`/api/registrations/${referenceCode}/receipt`, {
      method: 'POST',
      body: bigForm,
    });
    expect(bigRes.status).toBe(400);

    // 4. Upload valid PNG receipt
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const validForm = new FormData();
    validForm.append('email', 'parent@example.com');
    validForm.append('paymentMethod', 'fps');
    validForm.append('file', new File([pngBytes], 'fps-receipt.png', {type: 'image/png'}));
    const uploadRes = await request(`/api/registrations/${referenceCode}/receipt`, {
      method: 'POST',
      body: validForm,
    });
    expect(uploadRes.status).toBe(201);
    const uploadJson = (await uploadRes.json()) as {
      receiptId: string;
      paymentStatus: string;
      registrationStatus: string;
    };
    // MUST NOT auto-confirm!
    expect(uploadJson.paymentStatus).toBe('awaiting_verification');
    expect(uploadJson.registrationStatus).toBe('awaiting_verification');

    // 5. Public users must NEVER access private R2 files or admin receipt endpoint
    const unauthReceipt = await request(`/api/admin/receipts/${uploadJson.receiptId}/file`);
    expect(unauthReceipt.status).toBe(401);

    const publicMediaHack = await request(`/api/media/private/receipts/${uploadJson.receiptId}`);
    expect(publicMediaHack.status).toBe(403);

    // 6. Authenticated owner can retrieve private receipt and manually approve/reject
    const token = await loginAsDevAdmin();
    const adminReceipt = await request(`/api/admin/receipts/${uploadJson.receiptId}/file`, {
      headers: {Authorization: `Bearer ${token}`},
    });
    expect(adminReceipt.status).toBe(200);
    expect(adminReceipt.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const paymentsList = await request('/api/admin/payments', {
      headers: {Authorization: `Bearer ${token}`},
    });
    const payJson = (await paymentsList.json()) as {payments: Array<{id: string; reference_code: string}>};
    const payment = payJson.payments.find((p) => p.reference_code === referenceCode)!;

    const approveRes = await request(`/api/admin/payments/${payment.id}/verify`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Authorization: `Bearer ${token}`},
      body: JSON.stringify({decision: 'confirmed', adminRemarks: 'FPS matched'}),
    });
    expect(approveRes.status).toBe(200);

    const statusRes = await request(
      `/api/registrations/status?ref=${encodeURIComponent(referenceCode)}&email=parent@example.com`,
    );
    const statusJson = (await statusRes.json()) as {
      registration: {registration_status: string; payment_status: string};
    };
    expect(statusJson.registration.registration_status).toBe('confirmed');
    expect(statusJson.registration.payment_status).toBe('confirmed');
  });
});
