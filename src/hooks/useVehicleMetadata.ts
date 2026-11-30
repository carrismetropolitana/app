/* * */

import { CARRIS_METROPOLITANA_NUMERIC_AGENCY_IDS } from '@/settings/agencies.settings';
import { getGoHubUrl, type GoHubResponse } from '@/utils/go-hub';
import type { HubV1ApiVehicleMetadata } from '@tmlmobilidade/go-types-hub';
import { useCallback, useMemo } from 'react';
import useSWR from 'swr';

/* * */

const VEHICLE_ID_WITH_AGENCY_REGEX = /^\[([^\]]+)\](.+)$/;

function getVehicleMetadataLookupId(vehicleId: string): string {
	const match = vehicleId.match(VEHICLE_ID_WITH_AGENCY_REGEX);
	if (!match) return vehicleId;

	const [, agencyId, vehicleNumber] = match;
	const metadataAgencyId = CARRIS_METROPOLITANA_NUMERIC_AGENCY_IDS[agencyId] ?? agencyId;
	return `${metadataAgencyId}-${vehicleNumber}`;
}

/* * */

export function useVehicleMetadata() {
	const { data: metadataResponse, isLoading } = useSWR<GoHubResponse<HubV1ApiVehicleMetadata[]>>(getGoHubUrl('vehicles', 'metadata'), { refreshInterval: 900_000 });

	const metadataByVehicleId = useMemo(() => {
		const entries = new Map<string, HubV1ApiVehicleMetadata>();
		for (const item of metadataResponse?.data ?? []) {
			entries.set(item.vehicle_id, item);
			entries.set(`[${item.agency_id}]${item.vehicle_id}`, item);
		}
		return entries;
	}, [metadataResponse]);

	const getMetadataForVehicleId = useCallback((vehicleId: null | string | undefined): HubV1ApiVehicleMetadata | undefined => {
		if (!vehicleId) return;
		return metadataByVehicleId.get(vehicleId) ?? metadataByVehicleId.get(getVehicleMetadataLookupId(vehicleId));
	}, [metadataByVehicleId]);

	return {
		actions: {
			getMetadataForVehicleId,
		},
		flags: {
			isLoading,
		},
	};
}
