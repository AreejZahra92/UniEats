/**
 * Tests the image-upload pipeline WITHOUT real Cloudinary keys by swapping the Cloudinary client for a fake.
 * It verifies everything on our side: permissions, file-type/size validation, saving image IDs, and that
 * replaced / abandoned / deleted images are cleaned up. (Real Cloudinary is tested by uploading a photo in the UI.)
 *
 *   node scripts/uploadTest.js     (needs MONGODB_URI, JWT_SECRET and an admin: SMOKE_ADMIN_EMAIL / SMOKE_ADMIN_PASSWORD)
 */
const path = require('path');
const destroyed = [];
let counter = 0;
const fake = {
  cloudinary: {
    uploader: {
      upload_stream: (opts, cb) => ({ end: () => { const id = `unieats/foods/fake${String(++counter).padStart(4, '0')}`; cb(null, { secure_url: `https://res.cloudinary.com/demo/image/upload/${id}.webp`, public_id: id }); } }),
      destroy: async (id) => { destroyed.push(id); return { result: 'ok' }; },
    },
  },
  cloudinaryConfigured: true,
};
const cfgPath = require.resolve(path.join(__dirname, '../config/cloudinary.js'));
require.cache[cfgPath] = { id: cfgPath, filename: cfgPath, loaded: true, exports: fake };

const env = require('../config/env');
const mongoose = require('mongoose');
const app = require('../app');

let passed = 0, failed = 0;
const check = (n, c, x = '') => { c ? passed++ : failed++; console.log(`  ${c ? 'PASS' : 'FAIL'}  ${n} ${c ? '' : x}`); };

(async () => {
  await mongoose.connect(env.mongoUri);
  const server = app.listen(0);
  const base = `http://localhost:${server.address().port}/api`;
  const call = async (method, p, token, body) => {
    const res = await fetch(base + p, { method, headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && !(body instanceof FormData) && { 'Content-Type': 'application/json' }) }, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
    let json = {}; try { json = await res.json(); } catch { /* */ }
    return { status: res.status, body: json, data: json.data };
  };
  const file = (bytes, type, name = 'x.png') => { const fd = new FormData(); fd.append('image', new Blob([new Uint8Array(bytes)], { type }), name); return fd; };

  const login = (email, password) => call('POST', '/auth/login', null, { email, password }).then((r) => r.data.token);
  const ta = await login(process.env.SMOKE_ADMIN_EMAIL, process.env.SMOKE_ADMIN_PASSWORD);
  const run = Date.now();
  const stu = await call('POST', '/auth/register', null, { fullName: 'Upload Student', email: `up${run}@example.com`, studentId: `UP${run % 1e7}`, password: 'Passw0rdUp1' });
  const ts = stu.data.token;

  console.log('\nImage upload pipeline');
  let r = await call('POST', '/uploads/food-image', null, file(100, 'image/png'));
  check('no login -> 401', r.status === 401);
  r = await call('POST', '/uploads/food-image', ts, file(100, 'image/png'));
  check('student cannot upload (403)', r.status === 403);
  r = await call('POST', '/uploads/food-image', ta, new FormData());
  check('no file -> 400', r.status === 400 && r.body.error.code === 'NO_FILE');
  r = await call('POST', '/uploads/food-image', ta, file(100, 'text/plain', 'a.txt'));
  check('wrong file type rejected (400)', r.status === 400 && r.body.error.code === 'INVALID_FILE_TYPE');
  r = await call('POST', '/uploads/food-image', ta, file(3 * 1024 * 1024, 'image/png'));
  check('file over 2 MB rejected (413)', r.status === 413);
  r = await call('POST', '/uploads/food-image', ta, file(2048, 'image/png'));
  check('valid image accepted', r.status === 200 && r.data.imageUrl.startsWith('https://') && r.data.imagePublicId.startsWith('unieats/foods/'), JSON.stringify(r.body));
  const up1 = r.data;

  const cat = (await call('GET', '/categories')).data.categories[0]._id;
  r = await call('POST', '/foods', ta, { name: `Upload Test ${run}`, price: 100, category: cat, imageUrl: up1.imageUrl, imagePublicId: up1.imagePublicId });
  check('food saved with image', r.status === 201 && r.data.item.imagePublicId === up1.imagePublicId);
  const foodId = r.data.item._id;

  r = await call('DELETE', '/uploads/food-image', ta, { publicId: up1.imagePublicId });
  check('cannot delete an image that a food item uses (409)', r.status === 409);
  r = await call('DELETE', '/uploads/food-image', ta, { publicId: 'someone/elses/file123' });
  check('cannot delete files outside unieats/foods/ (400)', r.status === 400);
  r = await call('DELETE', '/uploads/food-image', ts, { publicId: 'unieats/foods/zzzzzzzz' });
  check('student cannot delete uploads (403)', r.status === 403);

  r = await call('POST', '/uploads/food-image', ta, file(2048, 'image/webp', 'y.webp'));
  const up2 = r.data;
  r = await call('DELETE', '/uploads/food-image', ta, { publicId: up2.imagePublicId });
  check('abandoned (unsaved) upload can be removed', r.status === 200 && destroyed.includes(up2.imagePublicId));

  r = await call('POST', '/uploads/food-image', ta, file(2048, 'image/jpeg', 'z.jpg'));
  const up3 = r.data;
  r = await call('PATCH', `/foods/${foodId}`, ta, { imageUrl: up3.imageUrl, imagePublicId: up3.imagePublicId });
  check('replacing the photo updates the food', r.status === 200 && r.data.item.imagePublicId === up3.imagePublicId);
  check('old photo was deleted from Cloudinary on replace', destroyed.includes(up1.imagePublicId));

  r = await call('PATCH', `/foods/${foodId}`, ta, { imageUrl: '', imagePublicId: '' });
  check('removing the photo clears it', r.status === 200 && r.data.item.imageUrl === '');
  check('removed photo deleted from Cloudinary', destroyed.includes(up3.imagePublicId));

  r = await call('PATCH', `/foods/${foodId}`, ta, { imageUrl: up2.imageUrl, imagePublicId: 'unieats/foods/finalimg1' });
  r = await call('DELETE', `/foods/${foodId}`, ta);
  check('deleting a food deletes its photo', r.status === 200 && destroyed.includes('unieats/foods/finalimg1'));

  console.log(`\n${passed} passed, ${failed} failed`);
  await mongoose.connection.collection('users').deleteMany({ email: new RegExp(`^up${run}@`) });
  server.close(); await mongoose.disconnect();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
