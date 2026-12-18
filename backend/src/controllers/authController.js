const authService = require('../services/authService');
const { sendSuccess } = require('../utils/response');

async function login(req, res, next) {
  try {
    const { username, password, remember_me = false } = req.body;
    const result = await authService.loginAdmin({
      username,
      password,
      remember_me: Boolean(remember_me),
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login admin berhasil',
      data: result,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

async function me(req, res, next) {
  try {
    const profile = await authService.getCurrentAdminProfile(req.admin.id);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Sesi admin valid',
      data: profile,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

async function logout(req, res, next) {
  try {
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Sesi admin berhasil diakhiri',
      data: null,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  login,
  me,
  logout,
};
