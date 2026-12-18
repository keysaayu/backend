const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const staffController = require('../controllers/staffController');

const router = express.Router();

const validateCreateStaff = validateRequest((req) => {
  const errors = [];
  const { full_name, unit_id } = req.body || {};

  if (!full_name || typeof full_name !== 'string' || !full_name.trim()) {
    errors.push({ field: 'full_name', reason: 'Nama lengkap pegawai wajib diisi' });
  }
  const parsedUnitId = Number.parseInt(unit_id, 10);
  if (!parsedUnitId || parsedUnitId < 1) {
    errors.push({ field: 'unit_id', reason: 'Unit kerja (unit_id) wajib diisi dengan ID valid' });
  }

  return errors;
});

router.use(authMiddleware);

router.get('/', staffController.getStaff);
router.post('/', validateCreateStaff, staffController.createStaff);
router.put('/:id', staffController.updateStaff);
router.delete('/:id', staffController.deleteStaff);

module.exports = router;
