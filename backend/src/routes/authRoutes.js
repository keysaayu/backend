const express = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const { sendError } = require('../utils/response');

const router = express.Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    sendError(res, {
      statusCode: 429,
      message: 'Terlalu banyak percobaan login. Silakan coba lagi beberapa saat lagi.',
      errorCode: 'TOO_MANY_REQUESTS',
    }),
});

const validateLoginPayload = validateRequest((req) => {
  const errors = [];
  const { username, password } = req.body || {};

  if (!username || typeof username !== 'string' || !username.trim()) {
    errors.push({ field: 'username', reason: 'Username wajib diisi' });
  }
  if (!password || typeof password !== 'string') {
    errors.push({ field: 'password', reason: 'Kata sandi wajib diisi' });
  }

  return errors;
});

router.post('/login', loginRateLimiter, validateLoginPayload, authController.login);
router.get('/me', authMiddleware, authController.me);
router.post('/logout', authMiddleware, authController.logout);

module.exports = router;
