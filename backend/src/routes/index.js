const express = require('express');
const healthRoutes = require('./healthRoutes');
const authRoutes = require('./authRoutes');
const publicRoutes = require('./publicRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const staffRoutes = require('./staffRoutes');
const unitRoutes = require('./unitRoutes');
const geofenceRoutes = require('./geofenceRoutes');
const attendanceRoutes = require('./attendanceRoutes');
const reportRoutes = require('./reportRoutes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/public', publicRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/staff', staffRoutes);
router.use('/units', unitRoutes);
router.use('/geofence', geofenceRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/reports', reportRoutes);

module.exports = router;
