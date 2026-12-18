const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const unitController = require('../controllers/unitController');

const router = express.Router();

const validateCreateUnit = validateRequest((req) => {
  const errors = [];
  const { unit_name, check_in_schedule } = req.body || {};

  if (!unit_name || typeof unit_name !== 'string' || !unit_name.trim()) {
    errors.push({ field: 'unit_name', reason: 'Nama unit kerja wajib diisi' });
  }
  if (!check_in_schedule || typeof check_in_schedule !== 'string' || !check_in_schedule.trim()) {
    errors.push({ field: 'check_in_schedule', reason: 'Jam masuk wajib harus diisi (HH:mm)' });
  }

  return errors;
});

router.use(authMiddleware);

router.get('/', unitController.getUnits);
router.post('/', validateCreateUnit, unitController.createUnit);
router.put('/:id', unitController.updateUnit);
router.delete('/:id', unitController.deleteUnit);

module.exports = router;
