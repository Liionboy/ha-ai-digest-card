import { LovelaceCardConfig } from 'custom-card-helpers';

export interface AIDigestCardConfig extends LovelaceCardConfig {
  type: string;
  title?: string;
  max_insights?: number;
  refresh_minutes?: number;
  show_header?: boolean;
  show_quick_stats?: boolean;
  sources?: SourceConfig[];
  exclude_entities?: string[];
}

export interface SourceConfig {
  id: string;
  enabled: boolean;
  entity_ids?: string[];
  priority?: number;
  title?: string;
  icon?: string;
}

export interface Insight {
  id: string;
  priority: number;
  icon: string;
  category: string;
  title: string;
  detail: string;
  color: string;
  entity_id?: string;
  actions?: InsightAction[];
  timestamp?: string;
}

export interface InsightAction {
  label: string;
  action: string;
  entity_id?: string;
  service?: string;
}

export const DEFAULT_CONFIG: AIDigestCardConfig = {
  type: 'custom:ha-ai-digest-card',
  title: 'AI Home Digest',
  max_insights: 8,
  refresh_minutes: 5,
  show_header: true,
  show_quick_stats: true,
  sources: [
    { id: 'security', enabled: true, priority: 1 },
    { id: 'cameras', enabled: true, priority: 2 },
    { id: 'utilities', enabled: true, priority: 3 },
    { id: 'climate', enabled: true, priority: 4 },
    { id: 'heat_pump', enabled: true, priority: 5 },
    { id: 'solar', enabled: true, priority: 6 },
    { id: 'weather', enabled: true, priority: 7 },
    { id: 'vacuum', enabled: true, priority: 8 },
    { id: 'updates', enabled: true, priority: 9 },
    { id: 'system', enabled: true, priority: 10 },
  ],
  exclude_entities: [],
};
