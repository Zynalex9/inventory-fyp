import { pool } from '../config/db';
import { AppError } from '../utils/AppError';
import { Location } from '@inventory/shared';

export interface Building {
  id: string;
  name: string;
  code: string;
  roomCount: number;
  createdAt: string;
}

export interface CreateBuildingDto {
  name: string;
  code: string;
}

export interface CreateLocationDto {
  roomNumber: string;
  roomName?: string;
  floor?: number;
}

export interface UpdateLocationDto {
  roomNumber?: string;
  roomName?: string;
  floor?: number;
}

export async function findAllBuildings(): Promise<Building[]> {
  const result = await pool.query(
    `SELECT
       b.id, b.name, b.code, b.created_at AS "createdAt",
       COUNT(l.id) AS "roomCount"
     FROM buildings b
     LEFT JOIN locations l ON l.building_id = b.id
     GROUP BY b.id
     ORDER BY b.name ASC`
  );
  return result.rows.map((r) => ({ ...r, roomCount: parseInt(r.roomCount) }));
}

export async function findLocationsByBuilding(buildingId: string): Promise<Location[]> {
  const result = await pool.query(
    `SELECT
       l.id,
       l.building_id AS "buildingId",
       b.name AS "buildingName",
       l.room_number AS "roomNumber",
       l.room_name AS "roomName",
       l.floor,
       COUNT(i.id) FILTER (WHERE i.deleted_at IS NULL) AS "itemCount"
     FROM locations l
     JOIN buildings b ON l.building_id = b.id
     LEFT JOIN items i ON i.location_id = l.id
     WHERE l.building_id = $1
     GROUP BY l.id, b.name
     ORDER BY l.room_number ASC`,
    [buildingId]
  );
  return result.rows;
}

export async function findLocationById(id: string): Promise<Location | null> {
  const result = await pool.query(
    `SELECT
       l.id,
       l.building_id AS "buildingId",
       b.name AS "buildingName",
       l.room_number AS "roomNumber",
       l.room_name AS "roomName",
       l.floor
     FROM locations l
     JOIN buildings b ON l.building_id = b.id
     WHERE l.id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function createBuilding(data: CreateBuildingDto): Promise<Building> {
  const result = await pool.query(
    `INSERT INTO buildings (name, code) VALUES ($1, $2) RETURNING id`,
    [data.name, data.code.toUpperCase()]
  );
  const buildings = await findAllBuildings();
  const created = buildings.find((b) => b.id === result.rows[0].id);
  if (!created) throw new AppError(500, 'Failed to retrieve created building');
  return created;
}

export async function createLocation(
  buildingId: string,
  data: CreateLocationDto
): Promise<Location> {
  const result = await pool.query(
    `INSERT INTO locations (building_id, room_number, room_name, floor)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [buildingId, data.roomNumber, data.roomName ?? null, data.floor ?? null]
  );
  const loc = await findLocationById(result.rows[0].id);
  if (!loc) throw new AppError(500, 'Failed to retrieve created location');
  return loc;
}

export async function updateLocation(id: string, data: UpdateLocationDto): Promise<Location> {
  const fields: string[] = [];
  const params: unknown[] = [];

  if (data.roomNumber !== undefined) { params.push(data.roomNumber); fields.push(`room_number = $${params.length}`); }
  if (data.roomName !== undefined) { params.push(data.roomName); fields.push(`room_name = $${params.length}`); }
  if (data.floor !== undefined) { params.push(data.floor); fields.push(`floor = $${params.length}`); }

  if (fields.length === 0) throw new AppError(400, 'No fields to update');

  params.push(id);
  await pool.query(
    `UPDATE locations SET ${fields.join(', ')} WHERE id = $${params.length}`,
    params
  );
  const loc = await findLocationById(id);
  if (!loc) throw new AppError(404, 'Location not found');
  return loc;
}
