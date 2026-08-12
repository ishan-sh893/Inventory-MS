require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const jwt = require('jsonwebtoken');

const secret = process.env.JWT_SECRET || 'dev-only-insecure-secret-do-not-use-in-prod';
const userId = process.env.TEST_USER_ID || '69da56516a6a4cfdc6f3ea4b';
const role = process.env.TEST_USER_ROLE || 'admin';
const token = jwt.sign({ userId, role, typ: 'access', v: 1 }, secret, { expiresIn: '1h' });
console.log(token);
