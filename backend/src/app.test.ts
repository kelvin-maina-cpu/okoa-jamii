import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import mongoose from 'mongoose';

describe('GET /api/health', () => {
  it('returns service health', async () => {
    const readyState = vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
    try {
      const response = await request(createApp()).get('/api/health');
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
    } finally {
      readyState.mockRestore();
    }
  });

  it('reports unavailable when MongoDB is disconnected', async () => {
    const readyState = vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
    try {
      const response = await request(createApp()).get('/api/health');
      expect(response.status).toBe(503);
      expect(response.body.status).toBe('unavailable');
    } finally {
      readyState.mockRestore();
    }
  });
});
