/**
 * Supabase Database Client & Connection Manager
 */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

class SupabaseManager {
  constructor() {
    this.url = process.env.SUPABASE_URL || '';
    this.key = process.env.SUPABASE_KEY || '';
    this.client = null;
    this._initClient();
  }

  _initClient() {
    if (this.url && this.key && this.url.startsWith('http') && !this.url.includes('your-project')) {
      try {
        this.client = createClient(this.url, this.key, {
          auth: { persistSession: false }
        });
      } catch (err) {
        console.error('Failed to create Supabase client:', err);
        this.client = null;
      }
    } else {
      this.client = null;
    }
  }

  isConfigured() {
    return !!(this.client && this.url && this.key);
  }

  getClient() {
    return this.client;
  }

  async testConnection(customUrl = null, customKey = null) {
    const testUrl = customUrl || this.url;
    const testKey = customKey || this.key;

    if (!testUrl || !testKey || !testUrl.startsWith('http')) {
      return { connected: false, message: 'Invalid Supabase URL or API Key provided.' };
    }

    try {
      const testClient = createClient(testUrl, testKey, {
        auth: { persistSession: false }
      });

      // Query water_samples or system_settings to verify table access
      const { data, error } = await testClient
        .from('water_samples')
        .select('sample_id')
        .limit(1);

      if (error) {
        // If table doesn't exist yet, it's connected but needs schema migration
        if (error.code === '42P01') {
          return {
            connected: true,
            needsSchema: true,
            message: 'Connected to Supabase project, but tables are missing. Please execute db/supabase_schema.sql in the Supabase SQL Editor.'
          };
        }
        return { connected: false, error: error.message, message: `Supabase connection failed: ${error.message}` };
      }

      return {
        connected: true,
        needsSchema: false,
        message: 'Successfully connected to Supabase PostgreSQL database!'
      };
    } catch (err) {
      return { connected: false, error: err.message, message: `Network error connecting to Supabase: ${err.message}` };
    }
  }

  updateConfig(newUrl, newKey) {
    this.url = (newUrl || '').trim();
    this.key = (newKey || '').trim();
    this._initClient();

    // Persist to .env file
    try {
      const envPath = path.join(__dirname, '..', '.env');
      const envContent = `PORT=${process.env.PORT || 3000}\nSUPABASE_URL=${this.url}\nSUPABASE_KEY=${this.key}\nDATABASE_MODE=auto\n`;
      fs.writeFileSync(envPath, envContent);
    } catch (err) {
      console.warn('Could not write to .env file:', err.message);
    }

    return this.isConfigured();
  }
}

const supabaseManager = new SupabaseManager();
module.exports = supabaseManager;
