const unitService = require('../services/unitService');
const { sendSuccess } = require('../utils/response');

async function getUnits(req, res, next) {
  try {
    const { search, category, page, limit } = req.query;
    const result = await unitService.listUnits({ search, category, page, limit });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data master unit & jam kerja berhasil diambil',
      data: result.data,
      meta: result.meta,
    });
  } catch (error) {
    return next(error);
  }
}

async function createUnit(req, res, next) {
  try {
    const unit = await unitService.createUnit(req.body);

    return sendSuccess(res, {
      statusCode: 201,
      message: `Unit kerja "${unit.unit_name}" berhasil ditambahkan.`,
      data: unit,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

async function updateUnit(req, res, next) {
  try {
    const unit = await unitService.updateUnit(req.params.id, req.body);

    return sendSuccess(res, {
      statusCode: 200,
      message: `Unit kerja "${unit.unit_name}" berhasil diperbarui.`,
      data: unit,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteUnit(req, res, next) {
  try {
    const deleted = await unitService.deleteUnit(req.params.id);

    return sendSuccess(res, {
      statusCode: 200,
      message: `Unit kerja "${deleted.unit_name}" berhasil dihapus.`,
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
  getUnits,
  createUnit,
  updateUnit,
  deleteUnit,
};
