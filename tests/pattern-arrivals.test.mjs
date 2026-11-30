import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getPatternArrivals } from '../src/utils/pattern-arrivals.ts';

test('merges ETA by qualified trip ID and stop sequence, preserving scheduled fallback', () => {
	const date = '20261130';
	const tripId = '[PLAN][AGENCY]TRIP';
	const pattern = {
		_id: '[AGENCY]PATTERN',
		agency_id: 'AGENCY',
		headsign: 'Destination',
		line_id: '[AGENCY]1001',
		path: [{ stop_sequence: 1 }, { stop_sequence: 2 }, { stop_sequence: 3 }],
		route_id: '[AGENCY]ROUTE',
		trips: [{
			schedule: [
				{ arrival_time: '25:00:00', stop_id: '123', stop_sequence: 1 },
				{ arrival_time: '25:15:00', stop_id: '123', stop_sequence: 2 },
				{ arrival_time: '25:30:00', stop_id: '123', stop_sequence: 3 },
			],
			trip_ids: [tripId],
			valid_on: [Number(date)],
		}],
		valid_on: [Number(date)],
	};
	const etaAt = Date.parse('2026-12-01T01:17:00Z');
	const etas = [
		{ eta_at: etaAt, stop_id: '123', stop_sequence: 1, trip_id: '[OTHER][AGENCY]TRIP' },
		{ eta_at: etaAt, stop_id: '123', stop_sequence: 2, trip_id: tripId, vehicle_id: '808' },
	];

	const [firstVisit, secondVisit, terminal] = getPatternArrivals(pattern, '123', date, etas);
	assert.equal(firstVisit.status, 'scheduled');
	assert.equal(firstVisit.scheduled_arrival_unix, Date.parse('2026-12-01T01:00:00Z') / 1000);
	assert.equal(secondVisit.status, 'realtime');
	assert.equal(secondVisit.estimated_arrival_unix, etaAt / 1000);
	assert.equal(secondVisit.vehicle_id, '[AGENCY]808');
	assert.equal(terminal, undefined);
	assert.deepEqual(getPatternArrivals(pattern, '123', '20261201', etas), []);
});
