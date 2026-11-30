/* * */

import { getServiceUrl } from '@/settings/service-urls';

/* * */

export interface GoHubResponse<T> {
	data: T
}

export function getGoHubUrl(...segments: string[]): string {
	return `${getServiceUrl('go_api_url')}/hub/api/v1/LA3SO/${segments.map(encodeURIComponent).join('/')}`;
}
