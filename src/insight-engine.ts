import { AIDigestCardConfig, Insight, InsightAction, DEFAULT_CONFIG } from './types';

interface HassEntities {
  [entity_id: string]: {
    entity_id: string;
    state: string;
    attributes: Record<string, unknown>;
    last_changed: string;
    last_updated: string;
  };
}

/**
 * AI Digest Engine — generates prioritized insights from HA state.
 * Auto-discovers entities and generates actionable insights.
 */
export function computeInsights(entities: HassEntities, config: AIDigestCardConfig): Insight[] {
  const insights: Insight[] = [];
  const maxInsights = config.max_insights ?? 8;
  const excludeEntities = new Set(config.exclude_entities ?? []);
  const enabledSources = new Set(
    (config.sources ?? DEFAULT_CONFIG.sources ?? [])
      .filter((s) => s.enabled)
      .map((s) => s.id)
  );

  const isSourceEnabled = (id: string) => enabledSources.has(id);
  const now = Date.now();

  // === SECURITY ===
  if (isSourceEnabled('security')) {
    // Poarta / Garage door
    const poarta = findEntity(entities, ['poarta', 'garage_door', 'garage'], 'binary_sensor', excludeEntities);
    if (poarta && poarta.state === 'on') {
      const mins = Math.floor((now - new Date(poarta.last_changed).getTime()) / 60000);
      insights.push({
        id: 'security-gate',
        priority: 1,
        icon: '🚨',
        category: 'SECURITATE',
        title: 'Poarta deschisă',
        detail: `Deschisă de ${mins} min`,
        color: '#ef4444',
        entity_id: poarta.entity_id,
        actions: [{ label: 'Detalii', action: 'more-info', entity_id: poarta.entity_id }],
      });
    }

    // Alarm
    const alarm = findEntity(entities, ['alarmo', 'home_alarm', 'alarm'], 'alarm_control_panel', excludeEntities);
    if (alarm && alarm.state !== 'disarmed') {
      const labels: Record<string, string> = {
        armed_away: 'Armată (plecat)',
        armed_home: 'Armată (acasă)',
        armed_night: 'Armată (noapte)',
        triggered: 'TRIGGERATĂ!',
        arming: 'Se armează...',
      };
      insights.push({
        id: 'security-alarm',
        priority: alarm.state === 'triggered' ? 0 : 2,
        icon: alarm.state === 'triggered' ? '🔔' : '🛡️',
        category: 'SECURITATE',
        title: `Alarmă: ${labels[alarm.state] || alarm.state}`,
        detail: `Changed by: ${(alarm.attributes as Record<string, unknown>)?.changed_by || 'unknown'}`,
        color: alarm.state === 'triggered' ? '#dc2626' : '#f59e0b',
        entity_id: alarm.entity_id,
      });
    }

    // Motion sensors active
    const motionSensors = findEntities(entities, ['motion', 'pir', 'occupancy'], 'binary_sensor', excludeEntities)
      .filter((e) => e.state === 'on');
    if (motionSensors.length > 0) {
      insights.push({
        id: 'security-motion',
        priority: 3,
        icon: '👁️',
        category: 'SECURITATE',
        title: `${motionSensors.length} senzori de mișcare activi`,
        detail: motionSensors.slice(0, 3).map((e) => friendlyName(e)).join(', '),
        color: '#f59e0b',
      });
    }
  }

  // === CAMERAS / FRIGATE ===
  if (isSourceEnabled('cameras')) {
    // Active detections via Frigate *_active_count sensors (intrare/terasa naming)
    const objLabels: Record<string, string> = {
      person: 'persoană', car: 'mașină', dog: 'câine', cat: 'pisică', all: 'obiect',
    };
    const objLabelsPlural: Record<string, string> = {
      person: 'persoane', car: 'mașini', dog: 'câini', cat: 'pisici', all: 'obiecte',
    };
    const objLabel = (obj: string, n?: number) =>
      n === 1 ? (objLabels[obj] || obj) : (objLabelsPlural[obj] || objLabels[obj] || obj);
    const activeDetections = findEntities(entities, ['_active_count$'], 'sensor', excludeEntities)
      .filter((e) => !['unknown', 'unavailable'].includes(e.state.toLowerCase()))
      .map((e) => ({ ent: e, count: parseFloat(e.state) }))
      .filter((d) => !isNaN(d.count) && d.count > 0);
    for (const det of activeDetections) {
      const m = det.ent.entity_id.match(/^sensor\.(.+?)_([a-z]+)_active_count$/i);
      const cam = m ? m[1] : 'Cameră';
      const obj = m ? m[2].toLowerCase() : 'all';
      insights.push({
        id: 'cameras-active-' + det.ent.entity_id,
        priority: 2,
        icon: '📷',
        category: 'CAMERĂ',
        title: `${cam.charAt(0).toUpperCase() + cam.slice(1)}: ${objLabel(obj, Math.round(det.count))} detectată`,
        detail: `${Math.round(det.count)} activ(e) chiar acum`,
        color: '#ef4444',
        entity_id: det.ent.entity_id,
        actions: [{ label: 'Vezi camera', action: 'more-info', entity_id: det.ent.entity_id }],
      });
    }

    // Fallback: ultima detecție (senzori *_last_camera cu stare validă)
    const frigateCameras = findEntities(entities, ['frigate'], 'sensor', excludeEntities)
      .filter((e) => e.entity_id.includes('last_camera') && !['unknown', 'unavailable'].includes(e.state.toLowerCase()));
    if (activeDetections.length === 0 && frigateCameras.length > 0) {
      const lastCamera = frigateCameras[0];
      const mins = Math.floor((now - new Date(lastCamera.last_changed).getTime()) / 60000);
      insights.push({
        id: 'cameras-frigate',
        priority: 3,
        icon: '📷',
        category: 'CAMERĂ',
        title: `Frigate: detecție pe ${lastCamera.state}`,
        detail: `Acum ${mins} min`,
        color: '#3b82f6',
        entity_id: lastCamera.entity_id,
      });
    }

    // Insight permanent când nu sunt detecții active: status + sumar de azi
    if (activeDetections.length === 0 && frigateCameras.length === 0) {
      const coral = findEntity(entities, ['coral.*inference'], 'sensor', excludeEntities);
      const coralMs = coral ? parseFloat(coral.state) : NaN;
      const todayCounts = findEntities(entities, ['_(person|car|dog|cat)_count$'], 'sensor', excludeEntities)
        .map((e) => ({ obj: (e.entity_id.match(/_([a-z]+)_count$/i)?.[1] || '').toLowerCase(), n: parseFloat(e.state) }))
        .filter((c) => !isNaN(c.n) && c.n > 0);
      const sums: Record<string, number> = {};
      for (const c of todayCounts) sums[c.obj] = (sums[c.obj] || 0) + c.n;
      const todayParts = Object.entries(sums).map(([obj, n]) => `${n} ${objLabel(obj, n)}`);
      const detailBits = [`Frigate ${findEntity(entities, ['^sensor\.frigate_status$'], 'sensor', excludeEntities)?.state || 'ok'}`];
      if (!isNaN(coralMs)) detailBits.push(`Coral ${Math.round(coralMs)}ms`);
      if (todayParts.length) detailBits.push(`azi: ${todayParts.join(', ')}`);
      insights.push({
        id: 'cameras-quiet',
        priority: 9,
        icon: '📷',
        category: 'CAMERĂ',
        title: 'Camere: totul liniștit',
        detail: detailBits.join(' · '),
        color: '#22c55e',
      });
    }
  }

  // === UTILITIES ===
  if (isSourceEnabled('utilities')) {
    // Digi
    const digiAchitata = findEntity(entities, ['digi_factura_achitata', 'digi.*achitata'], 'sensor', excludeEntities);
    const digiRest = findEntity(entities, ['digi_are_rest', 'digi.*rest'], 'sensor', excludeEntities);
    if (digiRest && digiRest.state === 'True') {
      insights.push({
        id: 'utilities-digi-unpaid',
        priority: 2,
        icon: '💳',
        category: 'UTILITĂȚI',
        title: 'Digi: rest de plată!',
        detail: 'Verifică și achită factura',
        color: '#ef4444',
        entity_id: digiRest.entity_id,
      });
    } else if (digiAchitata && digiAchitata.state === 'True') {
      const dataFactura = findEntity(entities, ['digi_data_ultimei', 'digi.*data'], 'sensor', excludeEntities);
      insights.push({
        id: 'utilities-digi-ok',
        priority: 8,
        icon: '✅',
        category: 'UTILITĂȚI',
        title: 'Digi: factură achitată',
        detail: dataFactura ? `Ultima: ${dataFactura.state}` : 'OK',
        color: '#22c55e',
        entity_id: digiAchitata.entity_id,
      });
    }

    // Hidroelectrica
    const hidroRestanta = findEntity(entities, ['hidroelectrica.*factura_restanta', 'hidro.*restanta'], 'sensor', excludeEntities);
    if (hidroRestanta) {
      if (hidroRestanta.state === 'Da') {
        const total = (hidroRestanta.attributes as Record<string, unknown>)?.['Total neachitat'] || '';
        insights.push({
          id: 'utilities-hidro-unpaid',
          priority: 2,
          icon: '⚡',
          category: 'UTILITĂȚI',
          title: `Hidroelectrica: restanță ${total}`,
          detail: 'Verifică și achită',
          color: '#ef4444',
          entity_id: hidroRestanta.entity_id,
        });
      } else {
        const ultima = (hidroRestanta.attributes as Record<string, unknown>)?.['Ultima factură emisă'] || '';
        const scadenta = (hidroRestanta.attributes as Record<string, unknown>)?.['Scadentă'] || '';
        insights.push({
          id: 'utilities-hidro-ok',
          priority: 8,
          icon: '⚡',
          category: 'UTILITĂȚI',
          title: 'Hidroelectrica: la zi',
          detail: `${ultima}${scadenta ? ` | Scad: ${scadenta}` : ''}`,
          color: '#22c55e',
          entity_id: hidroRestanta.entity_id,
        });
      }
    }

    // Carburant
    const carburant = findEntity(entities, ['carburant', 'fuel', 'benzina', 'motorina'], 'sensor', excludeEntities);
    if (carburant) {
      insights.push({
        id: 'utilities-fuel',
        priority: 7,
        icon: '⛽',
        category: 'UTILITĂȚI',
        title: `Carburant: ${carburant.state}`,
        detail: friendlyName(carburant),
        color: '#f97316',
        entity_id: carburant.entity_id,
      });
    }
  }

  // === CLIMATE ===
  if (isSourceEnabled('climate')) {
    const thermostats = Object.values(entities)
      .filter((e) => e.entity_id.startsWith('climate.') && !excludeEntities.has(e.entity_id) && e.state !== 'off' && e.state !== 'unavailable');
    if (thermostats.length > 0) {
      const details = thermostats
        .slice(0, 4)
        .map((e) => {
          const temp = (e.attributes as Record<string, unknown>)?.current_temperature;
          return `${friendlyName(e)}: ${temp || '?'}°C`;
        })
        .join(' | ');
      insights.push({
        id: 'climate-active',
        priority: 7,
        icon: '🌡️',
        category: 'CLIMĂ',
        title: `${thermostats.length} termostate active`,
        detail: details,
        color: '#f97316',
      });
    }
  }

  // === HEAT PUMP ===
  if (isSourceEnabled('heat_pump')) {
    const pompa = findEntity(entities, ['pompa_caldura', 'heat_pump'], 'switch', excludeEntities);
    if (pompa && pompa.state === 'on') {
      const dhw = findEntity(entities, ['chofu.*dhw', 'temperatura_dhw'], 'sensor', excludeEntities);
      const tur = findEntity(entities, ['chofu.*tur', 'temperatura_tur'], 'sensor', excludeEntities);
      const retur = findEntity(entities, ['chofu.*retur', 'temperatura_retur'], 'sensor', excludeEntities);
      const exterior = findEntity(entities, ['chofu.*exterior', 'temperatura_exterior'], 'sensor', excludeEntities);

      if (dhw || tur) {
        const parts = [];
        if (dhw) parts.push(`DHW: ${dhw.state}°C`);
        if (tur) parts.push(`Tur: ${tur.state}°C`);
        if (retur) parts.push(`Retur: ${retur.state}°C`);
        if (exterior) parts.push(`Ext: ${exterior.state}°C`);

        insights.push({
          id: 'heatpump-active',
          priority: 7,
          icon: '🔥',
          category: 'POMPĂ CĂLDURĂ',
          title: `Chofu: ${parts.slice(0, 2).join(' | ')}`,
          detail: parts.slice(2).join(' | ') || 'Funcționează normal',
          color: '#06b6d4',
          entity_id: pompa.entity_id,
        });
      }
    }
  }

  // === SOLAR ===
  if (isSourceEnabled('solar')) {
    const pvPower = findEntity(entities, ['pv_power', 'solar_power', 'pv.*power'], 'sensor', excludeEntities);
    const housePower = findEntity(entities, ['house_consumption', 'consum.*casa', 'load_power'], 'sensor', excludeEntities);
    const pvVal = pvPower ? parseFloat(pvPower.state) : NaN;
    const houseVal = housePower ? parseFloat(housePower.state) : NaN;

    if (!isNaN(pvVal) || !isNaN(houseVal)) {
      const pvUnit = String((pvPower?.attributes as Record<string, unknown>)?.unit_of_measurement ?? '').toLowerCase();
      const pvW = isNaN(pvVal) ? 0 : Math.round(pvUnit === 'kw' ? pvVal * 1000 : pvVal);
      const houseW = isNaN(houseVal) ? 0 : Math.round(houseVal);
      const net = houseW - pvW;
      const status = net > 0 ? `Import ${net}W` : pvW > 0 ? `Export ${Math.abs(net)}W` : 'Fără producție';

      const goodweErrors = findEntity(entities, ['goodwe.*error', 'inverter.*error'], 'sensor', excludeEntities);
      const hasErrors = goodweErrors && goodweErrors.state !== '0';

      insights.push({
        id: 'solar-status',
        priority: hasErrors ? 3 : 7,
        icon: '☀️',
        category: 'SOLAR',
        title: `PV: ${pvW}W | Casă: ${houseW}W`,
        detail: `${status}${hasErrors ? ` | ⚠️ Eroare inverter: ${goodweErrors.state}` : ''}`,
        color: hasErrors ? '#ef4444' : '#eab308',
        entity_id: pvPower?.entity_id,
      });
    }
  }

  // === WEATHER ===
  if (isSourceEnabled('weather')) {
    const weatherAlerts = findEntity(entities, ['pirateweather_alerts', 'weather.*alert'], 'sensor', excludeEntities);
    const alertCount = weatherAlerts ? parseInt(weatherAlerts.state) : 0;
    const weatherIcon = findEntity(entities, ['met_weather_icon', 'weather.*icon'], 'sensor', excludeEntities);

    if (alertCount > 0) {
      insights.push({
        id: 'weather-alerts',
        priority: 2,
        icon: '🌪️',
        category: 'METEO',
        title: `${alertCount} alerte meteo active!`,
        detail: 'Verifică detalii',
        color: '#ef4444',
        entity_id: weatherAlerts?.entity_id,
      });
    } else {
      insights.push({
        id: 'weather-ok',
        priority: 9,
        icon: weatherIcon?.state || '🌤️',
        category: 'METEO',
        title: 'Fără alerte meteo',
        detail: 'Vreme OK',
        color: '#6b7280',
      });
    }
  }

  // === VACUUM ===
  if (isSourceEnabled('vacuum')) {
    const vacuum = findEntity(entities, ['vacuum', 'roborock', 'noci'], 'vacuum', excludeEntities);
    if (vacuum && vacuum.state !== 'docked' && vacuum.state !== 'unavailable') {
      const labels: Record<string, string> = {
        cleaning: '🧹 Curăță acum',
        returning: '🔙 Se întoarce la bază',
        paused: '⏸️ Pauză',
        error: '❌ Eroare',
      };
      insights.push({
        id: 'vacuum-active',
        priority: vacuum.state === 'error' ? 2 : 6,
        icon: '🤖',
        category: 'VACUUM',
        title: labels[vacuum.state] || `Vacuum: ${vacuum.state}`,
        detail: friendlyName(vacuum),
        color: '#10b981',
        entity_id: vacuum.entity_id,
      });
    }
  }

  // === UPDATES ===
  if (isSourceEnabled('updates')) {
    const updates = Object.values(entities)
      .filter((e) => e.entity_id.startsWith('update.') && !excludeEntities.has(e.entity_id) && e.state === 'on');
    if (updates.length > 0) {
      const names = updates
        .slice(0, 3)
        .map((e) => friendlyName(e))
        .join(', ');
      insights.push({
        id: 'updates-available',
        priority: 5,
        icon: '📦',
        category: 'UPDATES',
        title: `${updates.length} updates disponibile`,
        detail: `${names}${updates.length > 3 ? '...' : ''}`,
        color: '#8b5cf6',
      });
    }
  }

  // === SYSTEM ===
  if (isSourceEnabled('system')) {
    const unavailableCount = Object.values(entities)
      .filter((e) => !excludeEntities.has(e.entity_id) && e.state === 'unavailable').length;
    if (unavailableCount > 0) {
      insights.push({
        id: 'system-unavailable',
        priority: unavailableCount > 50 ? 3 : 5,
        icon: '🔴',
        category: 'SISTEM',
        title: `${unavailableCount} entități unavailable`,
        detail: 'Verifică dispozitive și integrări',
        color: unavailableCount > 50 ? '#ef4444' : '#f59e0b',
      });
    }
  }

  // Sort by priority (lower = more urgent)
  insights.sort((a, b) => a.priority - b.priority);
  return insights.slice(0, maxInsights);
}

// === Helpers ===

function findEntity(
  entities: HassEntities,
  patterns: string[],
  domain?: string,
  exclude?: Set<string>
): HassEntities[string] | null {
  for (const pattern of patterns) {
    const regex = new RegExp(pattern, 'i');
    for (const [id, entity] of Object.entries(entities)) {
      if (domain && !id.startsWith(domain + '.')) continue;
      if (exclude && exclude.has(id)) continue;
      if (regex.test(id) || regex.test(friendlyName(entity))) {
        return entity;
      }
    }
  }
  return null;
}

function findEntities(
  entities: HassEntities,
  patterns: string[],
  domain?: string,
  exclude?: Set<string>
): HassEntities[string][] {
  const results: HassEntities[string][] = [];
  const seen = new Set<string>();
  for (const pattern of patterns) {
    const regex = new RegExp(pattern, 'i');
    for (const [id, entity] of Object.entries(entities)) {
      if (domain && !id.startsWith(domain + '.')) continue;
      if (exclude && exclude.has(id)) continue;
      if (seen.has(entity.entity_id)) continue;
      if (regex.test(id) || regex.test(friendlyName(entity))) {
        seen.add(entity.entity_id);
        results.push(entity);
      }
    }
  }
  return results;
}

function friendlyName(entity: HassEntities[string]): string {
  return (entity.attributes?.friendly_name as string) || entity.entity_id;
}
