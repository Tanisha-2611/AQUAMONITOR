/**
 * Unified Database Adapter
 * Seamlessly handles both Supabase (Cloud PostgreSQL) and SQLite (Local Fallback).
 */

const sqliteDb = require('./database');
const supabaseManager = require('./supabase');
const { calculateWaterHealthIndex, DEFAULT_THRESHOLDS } = require('../services/healthCalculator');
const { evaluateSampleAlerts } = require('../services/alertEngine');

class DatabaseAdapter {
  isUsingSupabase() {
    return supabaseManager.isConfigured();
  }

  getEngineName() {
    return this.isUsingSupabase() ? 'Supabase PostgreSQL (Cloud)' : 'SQLite 3 (Embedded WASM)';
  }

  getStorageType() {
    return this.isUsingSupabase() ? 'Cloud PostgreSQL Relational DB' : 'Persistent Local Disk File';
  }

  // ==========================================================================
  // AUTH OPERATIONS
  // ==========================================================================
  async getUserByUsername(username) {
    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      const { data, error } = await client
        .from('users')
        .select('*')
        .eq('username', username)
        .single();
      if (error && error.code !== 'PGRST116') console.error('Supabase auth query error:', error);
      return data || null;
    } else {
      await sqliteDb.ready();
      return sqliteDb.prepare('SELECT * FROM users WHERE username = ?').get(username) || null;
    }
  }

  async getFirstUserByRole(role = 'admin') {
    const targetUsername = role === 'admin' ? 'admin' : 'operator';
    return this.getUserByUsername(targetUsername);
  }

  // ==========================================================================
  // WATER SAMPLES OPERATIONS
  // ==========================================================================
  async getNextSampleId() {
    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      const { data } = await client
        .from('water_samples')
        .select('sample_id');
      
      let maxNum = 0;
      (data || []).forEach(r => {
        const match = (r.sample_id || '').match(/WQ-(\d+)/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxNum) maxNum = num;
        }
      });
      return `WQ-${(maxNum + 1).toString().padStart(3, '0')}`;
    } else {
      await sqliteDb.ready();
      const rows = sqliteDb.prepare('SELECT sample_id FROM water_samples').all();
      let maxNum = 0;
      rows.forEach(r => {
        const match = r.sample_id.match(/WQ-(\d+)/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxNum) maxNum = num;
        }
      });
      return `WQ-${(maxNum + 1).toString().padStart(3, '0')}`;
    }
  }

  async getLocations() {
    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      const { data } = await client
        .from('water_samples')
        .select('location')
        .order('location', { ascending: true });
      const unique = [...new Set((data || []).map(d => d.location).filter(Boolean))];
      return unique;
    } else {
      await sqliteDb.ready();
      const rows = sqliteDb.prepare('SELECT DISTINCT location FROM water_samples ORDER BY location ASC').all();
      return rows.map(r => r.location);
    }
  }

  async getSamples(options = {}) {
    const {
      search = '',
      location = '',
      status = '',
      minPh = '',
      maxPh = '',
      minTds = '',
      maxTds = '',
      startDate = '',
      endDate = '',
      sortBy = 'sample_date',
      sortOrder = 'DESC',
      page = 1,
      limit = 10
    } = options;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      let query = client.from('water_samples').select('*', { count: 'exact' });

      if (search && search.trim()) {
        const term = `%${search.trim()}%`;
        query = query.or(`sample_id.ilike.${term},location.ilike.${term},notes.ilike.${term}`);
      }
      if (location && location !== 'ALL') {
        query = query.eq('location', location);
      }
      if (status && status !== 'ALL') {
        query = query.eq('status', status.toUpperCase());
      }
      if (minPh !== '' && !isNaN(parseFloat(minPh))) {
        query = query.gte('ph', parseFloat(minPh));
      }
      if (maxPh !== '' && !isNaN(parseFloat(maxPh))) {
        query = query.lte('ph', parseFloat(maxPh));
      }
      if (minTds !== '' && !isNaN(parseFloat(minTds))) {
        query = query.gte('tds', parseFloat(minTds));
      }
      if (maxTds !== '' && !isNaN(parseFloat(maxTds))) {
        query = query.lte('tds', parseFloat(maxTds));
      }
      if (startDate) query = query.gte('sample_date', startDate);
      if (endDate) query = query.lte('sample_date', endDate);

      const validSort = ['sample_date', 'sample_id', 'location', 'ph', 'tds', 'temperature', 'turbidity', 'status', 'health_index'].includes(sortBy) ? sortBy : 'sample_date';
      query = query.order(validSort, { ascending: sortOrder.toUpperCase() === 'ASC' })
                   .range(offset, offset + limitNum - 1);

      const { data, count, error } = await query;
      if (error) throw error;

      const locations = await this.getLocations();

      return {
        samples: data || [],
        total: count || 0,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil((count || 0) / limitNum) || 1,
        locations
      };
    } else {
      // Local SQLite
      await sqliteDb.ready();
      const conditions = [];
      const params = [];

      if (search.trim()) {
        conditions.push('(sample_id LIKE ? OR location LIKE ? OR notes LIKE ?)');
        const searchWildcard = `%${search.trim()}%`;
        params.push(searchWildcard, searchWildcard, searchWildcard);
      }
      if (location && location !== 'ALL') {
        conditions.push('location = ?');
        params.push(location);
      }
      if (status && status !== 'ALL') {
        conditions.push('status = ?');
        params.push(status.toUpperCase());
      }
      if (minPh !== '' && !isNaN(parseFloat(minPh))) {
        conditions.push('ph >= ?');
        params.push(parseFloat(minPh));
      }
      if (maxPh !== '' && !isNaN(parseFloat(maxPh))) {
        conditions.push('ph <= ?');
        params.push(parseFloat(maxPh));
      }
      if (minTds !== '' && !isNaN(parseFloat(minTds))) {
        conditions.push('tds >= ?');
        params.push(parseFloat(minTds));
      }
      if (maxTds !== '' && !isNaN(parseFloat(maxTds))) {
        conditions.push('tds <= ?');
        params.push(parseFloat(maxTds));
      }
      if (startDate) {
        conditions.push('sample_date >= ?');
        params.push(startDate);
      }
      if (endDate) {
        conditions.push('sample_date <= ?');
        params.push(endDate);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const countResult = sqliteDb.prepare(`SELECT COUNT(*) as count FROM water_samples ${whereClause}`).get(...params);
      const total = countResult ? countResult.count : 0;

      const validSort = ['sample_date', 'sample_id', 'location', 'ph', 'tds', 'temperature', 'turbidity', 'status', 'health_index'].includes(sortBy) ? sortBy : 'sample_date';
      const validOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

      const dataSql = `
        SELECT * FROM water_samples 
        ${whereClause} 
        ORDER BY ${validSort} ${validOrder}, sample_time DESC, id DESC
        LIMIT ? OFFSET ?
      `;

      const samples = sqliteDb.prepare(dataSql).all(...params, limitNum, offset);
      const locations = await this.getLocations();

      return {
        samples,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
        locations
      };
    }
  }

  async getSampleById(idOrSampleId) {
    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      let query = client.from('water_samples').select('*');
      if (!isNaN(parseInt(idOrSampleId, 10)) && !idOrSampleId.toString().startsWith('WQ-')) {
        query = query.eq('id', parseInt(idOrSampleId, 10));
      } else {
        query = query.eq('sample_id', idOrSampleId);
      }
      const { data, error } = await query.single();
      if (error && error.code !== 'PGRST116') throw error;
      return data || null;
    } else {
      await sqliteDb.ready();
      if (!isNaN(parseInt(idOrSampleId, 10)) && !idOrSampleId.toString().startsWith('WQ-')) {
        return sqliteDb.prepare('SELECT * FROM water_samples WHERE id = ?').get(parseInt(idOrSampleId, 10));
      } else {
        return sqliteDb.prepare('SELECT * FROM water_samples WHERE sample_id = ?').get(idOrSampleId);
      }
    }
  }

  async createSample(sampleData) {
    const evaluation = calculateWaterHealthIndex(sampleData);
    const fullRecord = {
      sample_id: sampleData.sample_id.trim().toUpperCase(),
      location: sampleData.location.trim(),
      ph: parseFloat(sampleData.ph),
      tds: parseFloat(sampleData.tds),
      temperature: parseFloat(sampleData.temperature),
      turbidity: parseFloat(sampleData.turbidity),
      status: evaluation.status,
      health_index: evaluation.score,
      sample_date: sampleData.sample_date || new Date().toISOString().split('T')[0],
      sample_time: sampleData.sample_time || new Date().toTimeString().slice(0, 5),
      notes: sampleData.notes ? sampleData.notes.trim() : ''
    };

    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      const { data, error } = await client
        .from('water_samples')
        .insert([fullRecord])
        .select()
        .single();
      if (error) throw error;

      // Handle alerts
      const alerts = evaluateSampleAlerts(fullRecord);
      if (alerts.length > 0) {
        await client.from('alerts').delete().eq('sample_id', fullRecord.sample_id).eq('status', 'ACTIVE');
        await client.from('alerts').insert(alerts);
      }

      return { sample: data, evaluation, alertsTriggered: alerts.length };
    } else {
      await sqliteDb.ready();
      const insertStmt = sqliteDb.prepare(`
        INSERT INTO water_samples (
          sample_id, location, ph, tds, temperature, turbidity,
          status, health_index, sample_date, sample_time, notes,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      `);

      const result = insertStmt.run(
        fullRecord.sample_id, fullRecord.location, fullRecord.ph, fullRecord.tds,
        fullRecord.temperature, fullRecord.turbidity, fullRecord.status, fullRecord.health_index,
        fullRecord.sample_date, fullRecord.sample_time, fullRecord.notes
      );

      const alerts = evaluateSampleAlerts(fullRecord);
      sqliteDb.prepare('DELETE FROM alerts WHERE sample_id = ? AND status = "ACTIVE"').run(fullRecord.sample_id);
      
      const insertAlert = sqliteDb.prepare(`
        INSERT INTO alerts (sample_id, parameter, value, threshold, severity, message, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', datetime('now'))
      `);
      alerts.forEach(a => {
        insertAlert.run(a.sample_id, a.parameter, a.value, a.threshold, a.severity, a.message);
      });

      const created = sqliteDb.prepare('SELECT * FROM water_samples WHERE id = ?').get(result.lastInsertRowid);
      return { sample: created, evaluation, alertsTriggered: alerts.length };
    }
  }

  async updateSample(idOrSampleId, updateData) {
    const existing = await this.getSampleById(idOrSampleId);
    if (!existing) throw new Error('Water sample record not found to update');

    const merged = {
      sample_id: existing.sample_id,
      location: updateData.location !== undefined ? updateData.location.trim() : existing.location,
      ph: updateData.ph !== undefined ? parseFloat(updateData.ph) : existing.ph,
      tds: updateData.tds !== undefined ? parseFloat(updateData.tds) : existing.tds,
      temperature: updateData.temperature !== undefined ? parseFloat(updateData.temperature) : existing.temperature,
      turbidity: updateData.turbidity !== undefined ? parseFloat(updateData.turbidity) : existing.turbidity,
      sample_date: updateData.sample_date || existing.sample_date,
      sample_time: updateData.sample_time || existing.sample_time,
      notes: updateData.notes !== undefined ? updateData.notes : existing.notes
    };

    const evaluation = calculateWaterHealthIndex(merged);
    merged.status = evaluation.status;
    merged.health_index = evaluation.score;

    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      const { data, error } = await client
        .from('water_samples')
        .update({
          location: merged.location,
          ph: merged.ph,
          tds: merged.tds,
          temperature: merged.temperature,
          turbidity: merged.turbidity,
          status: merged.status,
          health_index: merged.health_index,
          sample_date: merged.sample_date,
          sample_time: merged.sample_time,
          notes: merged.notes,
          updated_at: new Date().toISOString()
        })
        .eq('sample_id', existing.sample_id)
        .select()
        .single();
      if (error) throw error;

      // Re-evaluate alerts
      const alerts = evaluateSampleAlerts(merged);
      await client.from('alerts').delete().eq('sample_id', existing.sample_id).eq('status', 'ACTIVE');
      if (alerts.length > 0) {
        await client.from('alerts').insert(alerts);
      }

      return { sample: data, evaluation, alertsTriggered: alerts.length };
    } else {
      await sqliteDb.ready();
      sqliteDb.prepare(`
        UPDATE water_samples SET
          location = ?, ph = ?, tds = ?, temperature = ?, turbidity = ?,
          status = ?, health_index = ?, sample_date = ?, sample_time = ?,
          notes = ?, updated_at = datetime('now')
        WHERE sample_id = ?
      `).run(
        merged.location, merged.ph, merged.tds, merged.temperature, merged.turbidity,
        merged.status, merged.health_index, merged.sample_date, merged.sample_time,
        merged.notes, existing.sample_id
      );

      const alerts = evaluateSampleAlerts(merged);
      sqliteDb.prepare('DELETE FROM alerts WHERE sample_id = ? AND status = "ACTIVE"').run(existing.sample_id);
      const insertAlert = sqliteDb.prepare(`
        INSERT INTO alerts (sample_id, parameter, value, threshold, severity, message, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', datetime('now'))
      `);
      alerts.forEach(a => {
        insertAlert.run(a.sample_id, a.parameter, a.value, a.threshold, a.severity, a.message);
      });

      const updated = sqliteDb.prepare('SELECT * FROM water_samples WHERE sample_id = ?').get(existing.sample_id);
      return { sample: updated, evaluation, alertsTriggered: alerts.length };
    }
  }

  async deleteSample(idOrSampleId) {
    const existing = await this.getSampleById(idOrSampleId);
    if (!existing) throw new Error('Water sample record not found to delete');

    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      await client.from('alerts').delete().eq('sample_id', existing.sample_id);
      const { error } = await client.from('water_samples').delete().eq('sample_id', existing.sample_id);
      if (error) throw error;
      return true;
    } else {
      await sqliteDb.ready();
      sqliteDb.prepare('DELETE FROM alerts WHERE sample_id = ?').run(existing.sample_id);
      sqliteDb.prepare('DELETE FROM water_samples WHERE sample_id = ?').run(existing.sample_id);
      return true;
    }
  }

  async getAllSamplesForExport() {
    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      const { data } = await client
        .from('water_samples')
        .select('*')
        .order('sample_date', { ascending: false });
      return data || [];
    } else {
      await sqliteDb.ready();
      return sqliteDb.prepare('SELECT * FROM water_samples ORDER BY sample_date DESC, sample_time DESC').all();
    }
  }

  // ==========================================================================
  // ALERTS OPERATIONS
  // ==========================================================================
  async getAlerts(options = {}) {
    const { status = 'ALL', severity = 'ALL' } = options;

    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      let query = client.from('alerts').select('*');

      if (status !== 'ALL') query = query.eq('status', status.toUpperCase());
      if (severity !== 'ALL') query = query.eq('severity', severity.toUpperCase());

      query = query.order('created_at', { ascending: false });
      const { data, error } = await query;
      if (error) throw error;

      const activeCountRes = await client.from('alerts').select('id', { count: 'exact' }).eq('status', 'ACTIVE');
      const criticalCountRes = await client.from('alerts').select('id', { count: 'exact' }).eq('status', 'ACTIVE').eq('severity', 'CRITICAL');

      return {
        alerts: data || [],
        activeCount: activeCountRes.count || 0,
        criticalCount: criticalCountRes.count || 0,
        totalCount: (data || []).length
      };
    } else {
      await sqliteDb.ready();
      let sql = `
        SELECT a.*, s.location, s.sample_date, s.sample_time
        FROM alerts a
        LEFT JOIN water_samples s ON a.sample_id = s.sample_id
      `;
      const conditions = [];
      const params = [];

      if (status !== 'ALL') {
        conditions.push('a.status = ?');
        params.push(status.toUpperCase());
      }
      if (severity !== 'ALL') {
        conditions.push('a.severity = ?');
        params.push(severity.toUpperCase());
      }
      if (conditions.length > 0) sql += ` WHERE ${conditions.join(' AND ')}`;

      sql += ' ORDER BY CASE WHEN a.status = "ACTIVE" THEN 0 ELSE 1 END, a.id DESC';
      const alerts = sqliteDb.prepare(sql).all(...params);

      const activeCount = sqliteDb.prepare("SELECT COUNT(*) as c FROM alerts WHERE status = 'ACTIVE'").get()?.c || 0;
      const criticalCount = sqliteDb.prepare("SELECT COUNT(*) as c FROM alerts WHERE status = 'ACTIVE' AND severity = 'CRITICAL'").get()?.c || 0;

      return {
        alerts,
        activeCount,
        criticalCount,
        totalCount: alerts.length
      };
    }
  }

  async resolveAlert(alertId, resolvedBy = 'Environmental Officer') {
    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      const { data, error } = await client
        .from('alerts')
        .update({
          status: 'RESOLVED',
          resolved_at: new Date().toISOString(),
          resolved_by: resolvedBy
        })
        .eq('id', alertId)
        .select()
        .single();
      if (error) throw error;
      return data;
    } else {
      await sqliteDb.ready();
      sqliteDb.prepare(`
        UPDATE alerts 
        SET status = 'RESOLVED', resolved_at = datetime('now'), resolved_by = ?
        WHERE id = ?
      `).run(resolvedBy, alertId);
      return sqliteDb.prepare('SELECT * FROM alerts WHERE id = ?').get(alertId);
    }
  }

  // ==========================================================================
  // ANALYTICS OPERATIONS
  // ==========================================================================
  async getOverview() {
    const allSamples = await this.getAllSamplesForExport();
    const alertsSummary = await this.getAlerts({ status: 'ALL' });

    const totalSamples = allSamples.length;
    const activeAlerts = alertsSummary.activeCount;

    let sumPh = 0, sumTds = 0, sumTemp = 0, sumTurb = 0, sumHealth = 0;
    const distribution = { GOOD: 0, MODERATE: 0, POOR: 0 };

    allSamples.forEach(s => {
      sumPh += parseFloat(s.ph) || 0;
      sumTds += parseFloat(s.tds) || 0;
      sumTemp += parseFloat(s.temperature) || 0;
      sumTurb += parseFloat(s.turbidity) || 0;
      sumHealth += parseInt(s.health_index, 10) || 90;
      if (distribution[s.status] !== undefined) {
        distribution[s.status]++;
      }
    });

    const averages = {
      avgPh: totalSamples > 0 ? (sumPh / totalSamples).toFixed(2) : '7.20',
      avgTds: totalSamples > 0 ? (sumTds / totalSamples).toFixed(1) : '220.0',
      avgTemp: totalSamples > 0 ? (sumTemp / totalSamples).toFixed(1) : '23.5',
      avgTurbidity: totalSamples > 0 ? (sumTurb / totalSamples).toFixed(2) : '1.10',
      avgHealthIndex: totalSamples > 0 ? Math.round(sumHealth / totalSamples) : 90
    };

    const latestSample = allSamples[0] || null;
    const prevSample = allSamples[1] || null;

    let overallHealth = {
      score: averages.avgHealthIndex,
      status: 'GOOD',
      description: 'Based on the currently stored water-quality parameters.'
    };

    let currentMetrics = {
      ph: { value: 7.2, unit: 'pH', status: 'GOOD', label: 'Normal', diff: '0.00' },
      tds: { value: 185, unit: 'mg/L', status: 'GOOD', label: 'Normal', diff: '0' },
      temperature: { value: 24.5, unit: '°C', status: 'GOOD', label: 'Normal', diff: '0.0' },
      turbidity: { value: 1.2, unit: 'NTU', status: 'GOOD', label: 'Normal', diff: '0.00' }
    };

    if (latestSample) {
      const evaluation = calculateWaterHealthIndex(latestSample);
      overallHealth = {
        score: evaluation.score,
        status: evaluation.status,
        description: evaluation.description,
        latestSampleId: latestSample.sample_id,
        latestLocation: latestSample.location,
        latestDate: latestSample.sample_date
      };

      currentMetrics = {
        ph: {
          value: latestSample.ph,
          unit: 'pH',
          status: evaluation.parameters.ph.status,
          label: evaluation.parameters.ph.label,
          diff: prevSample ? (latestSample.ph - prevSample.ph).toFixed(2) : '0.00'
        },
        tds: {
          value: latestSample.tds,
          unit: 'mg/L',
          status: evaluation.parameters.tds.status,
          label: evaluation.parameters.tds.label,
          diff: prevSample ? (latestSample.tds - prevSample.tds).toFixed(0) : '0'
        },
        temperature: {
          value: latestSample.temperature,
          unit: '°C',
          status: evaluation.parameters.temperature.status,
          label: evaluation.parameters.temperature.label,
          diff: prevSample ? (latestSample.temperature - prevSample.temperature).toFixed(1) : '0.0'
        },
        turbidity: {
          value: latestSample.turbidity,
          unit: 'NTU',
          status: evaluation.parameters.turbidity.status,
          label: evaluation.parameters.turbidity.label,
          diff: prevSample ? (latestSample.turbidity - prevSample.turbidity).toFixed(2) : '0.00'
        }
      };
    }

    return {
      totalSamples,
      activeAlerts,
      averages,
      distribution,
      overallHealth,
      currentMetrics,
      dbEngine: this.getEngineName()
    };
  }

  async getTrends(location = '', limit = 20) {
    if (this.isUsingSupabase()) {
      const client = supabaseManager.getClient();
      let query = client
        .from('water_samples')
        .select('sample_id, location, ph, tds, temperature, turbidity, health_index, sample_date, sample_time')
        .order('sample_date', { ascending: true })
        .order('sample_time', { ascending: true })
        .limit(parseInt(limit, 10) || 20);

      if (location && location !== 'ALL') {
        query = query.eq('location', location);
      }

      const { data } = await query;
      return data || [];
    } else {
      await sqliteDb.ready();
      let sql = 'SELECT sample_id, location, ph, tds, temperature, turbidity, health_index, sample_date, sample_time FROM water_samples ';
      const params = [];
      if (location && location !== 'ALL') {
        sql += 'WHERE location = ? ';
        params.push(location);
      }
      sql += 'ORDER BY sample_date ASC, sample_time ASC, id ASC LIMIT ?';
      params.push(parseInt(limit, 10) || 20);
      return sqliteDb.prepare(sql).all(...params);
    }
  }

  async getLocationStats() {
    const all = await this.getAllSamplesForExport();
    const map = {};

    all.forEach(s => {
      if (!map[s.location]) {
        map[s.location] = { location: s.location, count: 0, sumHealth: 0, sumPh: 0, sumTds: 0, sumTurb: 0 };
      }
      map[s.location].count++;
      map[s.location].sumHealth += parseInt(s.health_index, 10) || 90;
      map[s.location].sumPh += parseFloat(s.ph) || 0;
      map[s.location].sumTds += parseFloat(s.tds) || 0;
      map[s.location].sumTurb += parseFloat(s.turbidity) || 0;
    });

    const list = Object.values(map).map(loc => ({
      location: loc.location,
      sampleCount: loc.count,
      avgHealth: Math.round(loc.sumHealth / loc.count),
      avgPh: (loc.sumPh / loc.count).toFixed(2),
      avgTds: (loc.sumTds / loc.count).toFixed(1),
      avgTurbidity: (loc.sumTurb / loc.count).toFixed(2)
    }));

    list.sort((a, b) => b.avgHealth - a.avgHealth);
    return list;
  }

  // ==========================================================================
  // SYNC / MIGRATION (Local -> Supabase)
  // ==========================================================================
  async syncLocalToSupabase() {
    if (!this.isUsingSupabase()) {
      throw new Error('Supabase is not configured yet. Please configure your Supabase URL & API key first.');
    }

    const client = supabaseManager.getClient();
    await sqliteDb.ready();

    // 1. Fetch all local samples
    const localSamples = sqliteDb.prepare('SELECT sample_id, location, ph, tds, temperature, turbidity, status, health_index, sample_date, sample_time, notes FROM water_samples').all();
    const localAlerts = sqliteDb.prepare('SELECT sample_id, parameter, value, threshold, severity, message, status FROM alerts').all();

    if (localSamples.length > 0) {
      const { error: sampleErr } = await client
        .from('water_samples')
        .upsert(localSamples, { onConflict: 'sample_id' });
      if (sampleErr) throw sampleErr;
    }

    if (localAlerts.length > 0) {
      const { error: alertErr } = await client
        .from('alerts')
        .insert(localAlerts);
      if (alertErr) console.warn('Alerts sync warning:', alertErr);
    }

    return {
      syncedSamples: localSamples.length,
      syncedAlerts: localAlerts.length
    };
  }
}

const dbAdapter = new DatabaseAdapter();
module.exports = dbAdapter;
