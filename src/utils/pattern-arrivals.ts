/* * */

import type { Arrival } from '@/schemas/realtime-arrival';
import type { HubV1ApiPattern, HubV1ApiTripStopEta } from '@tmlmobilidade/go-types-hub';
import type { OperationalDate } from '@tmlmobilidade/types';

import { convertGTFSTimeStringAndOperationalDateToUnixTimestamp } from '@tmlmobilidade/utils';

/* * */

export function getPatternArrivals(pattern: HubV1ApiPattern, stopId: string, date: OperationalDate, etas: HubV1ApiTripStopEta[] = []): Arrival[] {
	const dateInt = Number(date);
	if (!pattern.valid_on.some(validDate => validDate === dateInt)) return [];

	const etaByTripAndSequence = new Map(etas.filter(eta => eta.stop_id === stopId).map(eta => [`${eta.trip_id}:${eta.stop_sequence}`, eta]));
	const lastStopSequence = pattern.path[pattern.path.length - 1]?.stop_sequence;

	return pattern.trips.flatMap((trip) => {
		if (!trip.valid_on.some(validDate => validDate === dateInt)) return [];
		return trip.schedule.filter(stopTime => stopTime.stop_id === stopId && stopTime.stop_sequence !== lastStopSequence).map((stopTime) => {
			const eta = trip.trip_ids
				.map(id => etaByTripAndSequence.get(`${id}:${stopTime.stop_sequence}`))
				.find(item => item && Number.isFinite(item.eta_at) && item.eta_at > 0);
			const vehicleId = eta?.vehicle_id;
			const qualifiedVehicleId = vehicleId && !vehicleId.startsWith('[') ? `[${pattern.agency_id}]${vehicleId}` : vehicleId;
			return {
				estimated_arrival: null,
				estimated_arrival_unix: eta ? Math.floor(eta.eta_at / 1000) : null,
				headsign: pattern.headsign,
				line_id: pattern.line_id,
				observed_arrival: null,
				observed_arrival_unix: null,
				pattern_id: pattern._id,
				route_id: pattern.route_id,
				scheduled_arrival: stopTime.arrival_time,
				scheduled_arrival_unix: Math.floor(convertGTFSTimeStringAndOperationalDateToUnixTimestamp(stopTime.arrival_time, date) / 1000),
				status: eta ? 'realtime' : 'scheduled',
				stop_sequence: stopTime.stop_sequence,
				trip_id: eta?.trip_id ?? trip.trip_ids[0] ?? '',
				vehicle_id: qualifiedVehicleId ?? null,
			};
		});
	});
}
