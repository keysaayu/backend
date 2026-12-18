const express = require('express');
const attendanceController = require('../controllers/attendanceController');

const router = express.Router();

router.get('/attendance-bootstrap', attendanceController.getPublicBootstrap);

module.exports = router;
