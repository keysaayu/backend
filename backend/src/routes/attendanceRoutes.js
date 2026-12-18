const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const attendanceController = require('../controllers/attendanceController');

const router = express.Router();

// Endpoint publik untuk presensi mandiri staf (halaman '/')
router.post('/check', attendanceController.checkAttendance);

// Endpoint terproteksi khusus admin
router.post('/backup', authMiddleware, attendanceController.createBackup);
router.post('/exception', authMiddleware, attendanceController.createException);
router.delete('/:id', authMiddleware, attendanceController.deleteAttendance);

module.exports = router;
