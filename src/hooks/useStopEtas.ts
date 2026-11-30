/* * */

import type { HubV1ApiTripStopEta } from '@tmlmobilidade/go-types-hub';

import { getGoHubUrl, type GoHubResponse } from '@/utils/go-hub';
import useSWR from 'swr';

/* * */

export function useStopEtas(stopId?: string) {
	const url = stopId ? getGoHubUrl('eta', 'by-stop', stopId) : null;
	return useSWR<GoHubResponse<HubV1ApiTripStopEta[]>>(url, { refreshInterval: 30_000 });
}
