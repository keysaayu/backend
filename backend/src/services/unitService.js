const { pool } = require('../config/db');
const unitRepository = require('../repositories/unitRepository');
const AppError = require('../utils/AppError');
const { formatScheduleWib, normalizeTimeString } = require('../utils/dateTime');

function normalizeCategory(category) {
  if (!category || category === 'Semua') return 'Semua';
  const clean = String(category).trim();
  if (clean === 'Mandiri' || clean === 'Fungsional / Mandiri') {
    return 'Fungsional / Mandiri';
  }
  if (clean === 'Operasional Tim') {
    return 'Operasional Tim';
  }
  return null;
}

function deriveShortUnitName(unitName, providedShort) {
  if (providedShort && String(providedShort).trim()) {
    return String(providedShort).trim();
  }
  return String(unitName || '').trim().replace(/^Unit\s+/i, '');
}

function formatUnitRow(row) {
  return {
    id: Number(row.id),
    unit_name: row.unit_name,
    unit_short_name: row.unit_short_name,
    category_type: row.category_type,
    check_in_schedule: formatScheduleWib(row.check_in_schedule),
    check_out_policy: row.check_out_policy,
    planned_staff_count: Number(row.planned_staff_count),
    registered_staff_count: Number(row.registered_staff_count || 0),
    icon_name: row.icon_name,
  };
}

async function listUnits({ search, category, page = 1, limit = 10 }) {
  const normalizedCategory = normalizeCategory(category);
  if (!normalizedCategory) {
    throw new AppError(
      'Kategori unit tidak valid. Gunakan Semua, Operasional Tim, atau Fungsional / Mandiri.',
      400,
      'VALIDATION_ERROR',
      [{ field: 'category', reason: 'Kategori unit tidak valid' }]
    );
  }

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));
  const offset = (safePage - 1) * safeLimit;
  const cleanSearch = search ? String(search).trim() : '';

  const [summary, listResult] = await Promise.all([
    unitRepository.getUnitsSummary(),
    unitRepository.findAllUnits({
      search: cleanSearch,
      category: normalizedCategory,
      limit: safeLimit,
      offset,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(listResult.totalItems / safeLimit));

  return {
    data: {
      summary,
      items: listResult.rows.map(formatUnitRow),
    },
    meta: {
      page: safePage,
      limit: safeLimit,
      total_items: listResult.totalItems,
      total_pages: totalPages,
    },
  };
}

async function createUnit(payload) {
  const unitName = String(payload.unit_name || '').trim();
  const normalizedCategory = normalizeCategory(payload.category_type || 'Operasional Tim');
  const normalizedTime = normalizeTimeString(payload.check_in_schedule);

  if (!normalizedCategory || normalizedCategory === 'Semua') {
    throw new AppError(
      'Kategori unit harus Operasional Tim atau Fungsional / Mandiri.',
      400,
      'VALIDATION_ERROR',
      [{ field: 'category_type', reason: 'Harus Operasional Tim atau Fungsional / Mandiri' }]
    );
  }

  if (!normalizedTime) {
    throw new AppError(
      'Format jam masuk wajib harus HH:mm atau HH:mm:ss.',
      400,
      'VALIDATION_ERROR',
      [{ field: 'check_in_schedule', reason: 'Gunakan format HH:mm atau HH:mm:ss' }]
    );
  }

  const plannedCount = Number.parseInt(payload.planned_staff_count ?? 1, 10);
  const insertId = await unitRepository.createUnit({
    unit_name: unitName,
    unit_short_name: deriveShortUnitName(unitName, payload.unit_short_name),
    category_type: normalizedCategory,
    check_in_schedule: normalizedTime,
    check_out_policy:
      String(payload.check_out_policy || '').trim() || 'Fleksibel (Selesai Tugas)',
    planned_staff_count: Number.isNaN(plannedCount) || plannedCount < 1 ? 1 : plannedCount,
    icon_name: String(payload.icon_name || '').trim() || 'Building2',
  });

  const created = await unitRepository.findUnitById(insertId);
  return formatUnitRow(created);
}

async function updateUnit(id, payload) {
  const unitId = Number.parseInt(id, 10);
  if (!unitId || unitId < 1) {
    throw new AppError('ID unit kerja tidak valid.', 400, 'VALIDATION_ERROR');
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const existing = await unitRepository.findUnitById(unitId, conn);
    if (!existing) {
      throw new AppError('Unit kerja tidak ditemukan.', 404, 'UNIT_NOT_FOUND');
    }

    const nextUnitName =
      payload.unit_name !== undefined
        ? String(payload.unit_name).trim()
        : existing.unit_name;

    const nextCategory =
      payload.category_type !== undefined
        ? normalizeCategory(payload.category_type)
        : existing.category_type;

    if (!nextCategory || nextCategory === 'Semua') {
      throw new AppError(
        'Kategori unit harus Operasional Tim atau Fungsional / Mandiri.',
        400,
        'VALIDATION_ERROR',
        [{ field: 'category_type', reason: 'Harus Operasional Tim atau Fungsional / Mandiri' }]
      );
    }

    const nextSchedule =
      payload.check_in_schedule !== undefined
        ? normalizeTimeString(payload.check_in_schedule)
        : existing.check_in_schedule;

    if (!nextSchedule) {
      throw new AppError(
        'Format jam masuk wajib harus HH:mm atau HH:mm:ss.',
        400,
        'VALIDATION_ERROR',
        [{ field: 'check_in_schedule', reason: 'Gunakan format HH:mm atau HH:mm:ss' }]
      );
    }

    const nextPlanned =
      payload.planned_staff_count !== undefined
        ? Number.parseInt(payload.planned_staff_count, 10)
        : Number(existing.planned_staff_count);

    const nextShortName =
      payload.unit_short_name !== undefined
        ? deriveShortUnitName(nextUnitName, payload.unit_short_name)
        : nextUnitName !== existing.unit_name
          ? deriveShortUnitName(nextUnitName)
          : existing.unit_short_name;

    await unitRepository.updateUnitById(
      unitId,
      {
        unit_name: nextUnitName,
        unit_short_name: nextShortName,
        category_type: nextCategory,
        check_in_schedule: nextSchedule,
        check_out_policy:
          payload.check_out_policy !== undefined
            ? String(payload.check_out_policy).trim() || existing.check_out_policy
            : existing.check_out_policy,
        planned_staff_count:
          Number.isNaN(nextPlanned) || nextPlanned < 1
            ? Number(existing.planned_staff_count)
            : nextPlanned,
        icon_name:
          payload.icon_name !== undefined
            ? String(payload.icon_name).trim() || existing.icon_name
            : existing.icon_name,
      },
      conn
    );

    if (nextUnitName !== existing.unit_name) {
      await unitRepository.syncStaffUnitLabelByUnitId(unitId, nextUnitName, conn);
    }

    const updated = await unitRepository.findUnitById(unitId, conn);
    await conn.commit();
    return formatUnitRow(updated);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

async function deleteUnit(id) {
  const unitId = Number.parseInt(id, 10);
  if (!unitId || unitId < 1) {
    throw new AppError('ID unit kerja tidak valid.', 400, 'VALIDATION_ERROR');
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const existing = await unitRepository.findUnitById(unitId, conn);
    if (!existing) {
      throw new AppError('Unit kerja tidak ditemukan.', 404, 'UNIT_NOT_FOUND');
    }

    // Putuskan relasi unit pada pegawai (unit_id = NULL & unit_label kosong) sebelum menghapus unit
    await unitRepository.clearStaffUnitByUnitId(unitId, conn);
    await unitRepository.deleteUnitById(unitId, conn);

    await conn.commit();
    return {
      deleted_id: unitId,
      unit_name: existing.unit_name,
    };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

module.exports = {
  listUnits,
  createUnit,
  updateUnit,
  deleteUnit,
};
