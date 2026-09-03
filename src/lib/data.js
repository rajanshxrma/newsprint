// Static imports of the committed, real, processed APD data. These become
// part of the build output — the deployed site has no runtime dependency on
// the ArcGIS endpoint staying up. Regenerate with `npm run process-data`
// after `npm run fetch-data`.

import yearlyByCategory from '../../data/processed/yearly_by_category.json';
import monthlyTotal from '../../data/processed/monthly_total.json';
import monthlyByCategory from '../../data/processed/monthly_by_category.json';
import monthlyAllOtherOffenses from '../../data/processed/monthly_all_other_offenses.json';
import societyOffenses2021_2024 from '../../data/processed/society_offenses_2021_2024.json';
import societyOffenses2025 from '../../data/processed/society_offenses_2025.json';
import neighborhoodAllOtherTop from '../../data/processed/neighborhood_all_other_top.json';
import watchBreakdown from '../../data/processed/watch_breakdown.json';
import neighborhood2025 from '../../data/processed/neighborhood_2025.json';
import mapPoints from '../../data/processed/map_points.json';
import report from '../../data/processed/report.json';

export {
	yearlyByCategory,
	monthlyTotal,
	monthlyByCategory,
	monthlyAllOtherOffenses,
	societyOffenses2021_2024,
	societyOffenses2025,
	neighborhoodAllOtherTop,
	watchBreakdown,
	neighborhood2025,
	mapPoints,
	report
};
