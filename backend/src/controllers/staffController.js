const staffService = require('../services/staffService');
const { sendSuccess } = require('../utils/response');

async function getStaff(req, res, next) {
  try {
    const { search, unit, unit_id, unit_label, status, page, limit } = req.query;
    const result = await staffService.listStaff({
      search,
      unit,
      unit_id,
      unit_label,
      status,
      page,
      limit,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data master pegawai berhasil diambil',
      data: result.data,
      meta: result.meta,
    });
  } catch (error) {
    return next(error);
  }
}

async function createStaff(req, res, next) {
  try {
    const staff = await staffService.createStaff(req.body);

    return sendSuccess(res, {
      statusCode: 201,
      message: `Pegawai baru "${staff.full_name}" berhasil ditambahkan.`,
      data: staff,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

async function updateStaff(req, res, next) {
  try {
    const staff = await staffService.updateStaff(req.params.id, req.body);

    return sendSuccess(res, {
      statusCode: 200,
      message: `Data pegawai "${staff.full_name}" berhasil diperbarui.`,
      data: staff,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteStaff(req, res, next) {
  try {
    const deleted = await staffService.deleteStaff(req.params.id);

    return sendSuccess(res, {
      statusCode: 200,
      message: `Pegawai "${deleted.full_name}" berhasil dihapus.`,
      data: {
        deleted_id: deleted.deleted_id,
      },
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getStaff,
  createStaff,
  updateStaff,
  deleteStaff,
};
