const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const attendanceController = require('../controllers/attendanceController');

const router = express.Router();

router.get('/monitoring', authMiddleware, attendanceController.getMonitoring);

module.exports = router;
