const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const geofenceController = require('../controllers/geofenceController');

const router = express.Router();

router.use(authMiddleware);

router.get('/', geofenceController.getGeofence);
router.put('/', geofenceController.updateGeofence);
router.post('/reset', geofenceController.resetGeofence);

module.exports = router;
