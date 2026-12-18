const { pool } = require('../config/db');
const staffRepository = require('../repositories/staffRepository');
const unitRepository = require('../repositories/unitRepository');
const AppError = require('../utils/AppError');

const VALID_EMPLOYMENT_STATUSES = ['Aktif', 'Nonaktif'];

function formatStaffRow(row) {
  return {
    id: Number(row.id),
    full_name: row.full_name,
    unit_id: row.unit_id !== null ? Number(row.unit_id) : null,
    unit_label: row.unit_label,
    employment_status: row.employment_status,
  };
}

async function listStaff({ search, unit, unit_id, unit_label, status, page = 1, limit = 5 }) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 5));
  const offset = (safePage - 1) * safeLimit;
  const cleanSearch = search ? String(search).trim() : '';
  const unitFilter = unit_id || unit || unit_label || 'Semua';
  const statusFilter = status ? String(status).trim() : 'Semua';

  if (statusFilter !== 'Semua' && !VALID_EMPLOYMENT_STATUSES.includes(statusFilter)) {
    throw new AppError(
      'Status pegawai harus Aktif atau Nonaktif.',
      400,
      'VALIDATION_ERROR',
      [{ field: 'status', reason: 'Gunakan Aktif, Nonaktif, atau Semua' }]
    );
  }

  const [summary, listResult] = await Promise.all([
    staffRepository.getStaffSummary(),
    staffRepository.findAllStaff({
      search: cleanSearch,
      unit: String(unitFilter).trim(),
      status: statusFilter,
      limit: safeLimit,
      offset,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(listResult.totalItems / safeLimit));

  return {
    data: {
      summary,
      items: listResult.rows.map(formatStaffRow),
    },
    meta: {
      page: safePage,
      limit: safeLimit,
      total_items: listResult.totalItems,
      total_pages: totalPages,
    },
  };
}

async function createStaff(payload) {
  const fullName = String(payload.full_name || '').trim();
  const unitId = Number.parseInt(payload.unit_id, 10);
  const employmentStatus = payload.employment_status
    ? String(payload.employment_status).trim()
    : 'Aktif';

  if (!VALID_EMPLOYMENT_STATUSES.includes(employmentStatus)) {
    throw new AppError(
      'Status kepegawaian harus Aktif atau Nonaktif.',
      400,
      'VALIDATION_ERROR',
      [{ field: 'employment_status', reason: 'Gunakan Aktif atau Nonaktif' }]
    );
  }

  const unit = await unitRepository.findUnitById(unitId);
  if (!unit) {
    throw new AppError(
      'Unit kerja penempatan tidak ditemukan.',
      404,
      'UNIT_NOT_FOUND'
    );
  }

  const unitLabel =
    payload.unit_label && String(payload.unit_label).trim()
      ? String(payload.unit_label).trim()
      : unit.unit_name;

  const insertId = await staffRepository.createStaff({
    full_name: fullName,
    unit_id: unit.id,
    unit_label: unitLabel,
    employment_status: employmentStatus,
    is_active: employmentStatus === 'Aktif' ? 1 : 0,
  });

  const created = await staffRepository.findStaffById(insertId);
  return formatStaffRow(created);
}

async function updateStaff(id, payload) {
  const staffId = Number.parseInt(id, 10);
  if (!staffId || staffId < 1) {
    throw new AppError('ID pegawai tidak valid.', 400, 'VALIDATION_ERROR');
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const existing = await staffRepository.findStaffById(staffId, conn);
    if (!existing) {
      throw new AppError('Data pegawai tidak ditemukan.', 404, 'STAFF_NOT_FOUND');
    }

    const nextFullName =
      payload.full_name !== undefined
        ? String(payload.full_name).trim()
        : existing.full_name;

    if (!nextFullName) {
      throw new AppError(
        'Nama lengkap pegawai tidak boleh kosong.',
        400,
        'VALIDATION_ERROR',
        [{ field: 'full_name', reason: 'Nama lengkap pegawai wajib diisi' }]
      );
    }

    let nextUnitId = existing.unit_id;
    let nextUnitLabel = existing.unit_label;

    if (payload.unit_id !== undefined) {
      const parsedUnitId = Number.parseInt(payload.unit_id, 10);
      const unit = await unitRepository.findUnitById(parsedUnitId, conn);
      if (!unit) {
        throw new AppError('Unit kerja penempatan tidak ditemukan.', 404, 'UNIT_NOT_FOUND');
      }
      nextUnitId = unit.id;
      nextUnitLabel =
        payload.unit_label && String(payload.unit_label).trim()
          ? String(payload.unit_label).trim()
          : unit.unit_name;
    } else if (payload.unit_label && String(payload.unit_label).trim()) {
      nextUnitLabel = String(payload.unit_label).trim();
    }

    const nextStatus =
      payload.employment_status !== undefined
        ? String(payload.employment_status).trim()
        : existing.employment_status;

    if (!VALID_EMPLOYMENT_STATUSES.includes(nextStatus)) {
      throw new AppError(
        'Status kepegawaian harus Aktif atau Nonaktif.',
        400,
        'VALIDATION_ERROR',
        [{ field: 'employment_status', reason: 'Gunakan Aktif atau Nonaktif' }]
      );
    }

    await staffRepository.updateStaffById(
      staffId,
      {
        full_name: nextFullName,
        unit_id: nextUnitId,
        unit_label: nextUnitLabel,
        employment_status: nextStatus,
        is_active: nextStatus === 'Aktif' ? 1 : 0,
      },
      conn
    );

    const updated = await staffRepository.findStaffById(staffId, conn);
    await conn.commit();
    return formatStaffRow(updated);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

async function deleteStaff(id) {
  const staffId = Number.parseInt(id, 10);
  if (!staffId || staffId < 1) {
    throw new AppError('ID pegawai tidak valid.', 400, 'VALIDATION_ERROR');
  }

  const existing = await staffRepository.findStaffById(staffId);
  if (!existing) {
    throw new AppError('Data pegawai tidak ditemukan.', 404, 'STAFF_NOT_FOUND');
  }

  await staffRepository.deleteStaffById(staffId);
  return {
    deleted_id: staffId,
    full_name: existing.full_name,
  };
}

module.exports = {
  listStaff,
  createStaff,
  updateStaff,
  deleteStaff,
};
