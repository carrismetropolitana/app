/* * */

import type { HubV1ApiStop } from '@tmlmobilidade/go-types-hub';

/* * */

export interface StopWithDistance extends HubV1ApiStop {
	distance?: number
};
