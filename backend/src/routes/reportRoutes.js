const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const reportController = require('../controllers/reportController');

const router = express.Router();

router.use(authMiddleware);

router.get('/attendance', reportController.getAttendanceReport);
router.get('/attendance/export.csv', reportController.exportAttendanceCsv);

module.exports = router;
