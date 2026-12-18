export type MeasurementKind = 'environment' | 'watering';
export type RunoffMetric = {source: number; runoff: number; delta: number; level: number; label: string};
export type SharedMeasurement = {
  runoffAssessment?: {rows: {group: number; ec: RunoffMetric | null; ph: RunoffMetric | null}[]; warning: boolean};
  status?: 'HIGH' | 'LOW' | 'NORMAL' | 'UNCONFIGURED';
  target?: {minVpd: number; maxVpd: number; idealVpd: number} | null;
  id: string; roomId: string; roomName: string; batchId?: string | null; batchName?: string | null; recordedAt: string; actorName: string; source: 'MANUAL' | 'DEVICE';
  values: Record<string, number>; note?: string;
  chemistryGroups?: Record<string, number>[]; substratePhGroups?: Record<string, number>[]; vpdGroups?: Record<string, number>[];
  lightChannels?: {line: number; percent: number | null; state?: string | null}[];
  environmentSections?: Partial<Record<'vpd' | 'other', {note: string; photoIds: string[]}>>;
  photos?: {id: string; url: string}[];
};
export type MeasurementDetail = {measurementKind: MeasurementKind; record: SharedMeasurement; expiresAt: string | null};
export type MeasurementRooms = {title: string; measurementKind: MeasurementKind; rooms: {id: string; name: string; latest: SharedMeasurement | null}[]};
export type MeasurementHistory = {room: {id: string; name: string}; measurementKind: MeasurementKind; items: SharedMeasurement[]; hasMore: boolean; page: number};
export const measurementLabels: Record<string, [string, string]> = {
  nutrientEc: ['原液 EC', 'mS/cm'], nutrientPh: ['原液 pH', ''], substrateEc: ['Runoff EC', 'mS/cm'], substratePh: ['Runoff pH', ''],
  substrateDryEc: ['Dry EC', 'mS/cm'],
  substrateWetEc: ['Wet EC', 'mS/cm'],
  substrateMediumEc: ['Medium EC', 'mS/cm'],
  substrateDryPh: ['Dry pH', ''], substrateWetPh: ['Wet pH', ''], substrateMediumPh: ['Medium pH', ''],
  airTemp: ['空气温度', '°C'], airHumidity: ['空气湿度', '%'], leafTemp: ['叶温', '°C'], co2Ppm: ['CO₂', 'ppm'], vpd: ['VPD', 'kPa'],
  lightIntensity: ['PPFD', 'µmol/m²/s'], lightIntensityUpper: ['上层 PPFD', 'µmol/m²/s'], lightIntensityMiddle: ['中层 PPFD', 'µmol/m²/s'], lightIntensityLower: ['下层 PPFD', 'µmol/m²/s'],
  lightLine1Percent: ['灯光通道 1', '%'], lightLine2Percent: ['灯光通道 2', '%'],
};
export const kindLabel = (kind: MeasurementKind) => kind === 'watering' ? '肥水（EC/pH）' : '环境';
export function measurementMetrics(values: Record<string, number>) {
  return Object.entries(values).filter(([key, value]) => measurementLabels[key] && Number.isFinite(value)).map(([key, value]) => ({key, label: measurementLabels[key][0], unit: measurementLabels[key][1], value: Number(value.toFixed(2)).toString()}));
}
export type MeasurementView = {view: 'record' | 'rooms' | 'history'; kind?: MeasurementKind; id?: string; roomId?: string; page: number};
export function measurementView(search: string): MeasurementView {
  const params = new URLSearchParams(search), view = params.get('view'), kind = params.get('kind');
  return {view: view === 'rooms' || view === 'history' ? view : 'record', kind: kind === 'watering' || kind === 'environment' ? kind : undefined, id: params.get('id') || undefined, roomId: params.get('roomId') || undefined, page: Math.max(0, Number(params.get('page')) || 0)};
}

export type MeasurementTrendBatch = {id: string; name: string; startDate: string; lightsOnDate?: string | null};
export type MeasurementTrend = {room: {id: string; name: string}; measurementKind: MeasurementKind; batches: MeasurementTrendBatch[]; batchId: string | null; items: Pick<SharedMeasurement, 'id' | 'roomId' | 'batchId' | 'recordedAt' | 'values' | 'chemistryGroups' | 'substratePhGroups' | 'vpdGroups'>[]; truncated: boolean};
