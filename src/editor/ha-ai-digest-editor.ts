import { LitElement, html, css, TemplateResult, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { HomeAssistant, fireEvent } from 'custom-card-helpers';
import { AIDigestCardConfig, DEFAULT_CONFIG } from '../types';

@customElement('ha-ai-digest-editor')
export class AIDigestEditor extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public config!: AIDigestCardConfig;
  @state() private _config!: AIDigestCardConfig;

  public setConfig(config: AIDigestCardConfig): void {
    this._config = { ...DEFAULT_CONFIG, ...config };
  }

  private _update(key: string, value: unknown): void {
    if (!this._config) return;
    this._config = { ...this._config, [key]: value };
    fireEvent(this, 'config-changed', { config: this._config });
  }

  private _updateSource(id: string, key: string, value: unknown): void {
    if (!this._config?.sources) return;
    const sources = this._config.sources.map((s) => s.id === id ? { ...s, [key]: value } : s);
    this._update('sources', sources);
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this.hass || !this._config) return nothing;
    return html`
      <div class="config">
        <div class="section">General</div>
        <ha-textfield label="Title" .value=${this._config.title || 'AI Home Digest'} @input=${(e: Event) => this._update('title', (e.target as HTMLInputElement).value)}></ha-textfield>
        <ha-textfield label="Max insights" type="number" min="3" max="20" .value=${String(this._config.max_insights ?? 8)} @input=${(e: Event) => this._update('max_insights', parseInt((e.target as HTMLInputElement).value) || 8)}></ha-textfield>
        <ha-textfield label="Refresh (minutes)" type="number" min="1" max="60" .value=${String(this._config.refresh_minutes ?? 5)} @input=${(e: Event) => this._update('refresh_minutes', parseInt((e.target as HTMLInputElement).value) || 5)}></ha-textfield>
        <div class="row"><ha-switch .checked=${this._config.show_header !== false} @change=${(e: Event) => this._update('show_header', (e.target as HTMLInputElement).checked)}></ha-switch><span>Show Header</span></div>
        <div class="row"><ha-switch .checked=${this._config.show_quick_stats !== false} @change=${(e: Event) => this._update('show_quick_stats', (e.target as HTMLInputElement).checked)}></ha-switch><span>Show Quick Stats</span></div>
        <div class="section">Sources</div>
        ${(this._config.sources ?? []).map(s => html`
          <div class="source">
            <ha-switch .checked=${s.enabled} @change=${(e: Event) => this._updateSource(s.id, 'enabled', (e.target as HTMLInputElement).checked)}></ha-switch>
            <span>${s.title || s.id}</span>
          </div>
        `)}
        <div class="section">Exclusions</div>
        <ha-textfield label="Exclude entities (comma-separated)" .value=${(this._config.exclude_entities ?? []).join(', ')} @input=${(e: Event) => this._update('exclude_entities', (e.target as HTMLInputElement).value.split(',').map(s => s.trim()).filter(Boolean))}></ha-textfield>
      </div>
    `;
  }

  static get styles() { return css`
    .config { display: flex; flex-direction: column; gap: 12px; padding: 4px 0; }
    .section { font-size: 14px; font-weight: 600; color: var(--primary-text-color); margin-top: 8px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 4px; }
    .row { display: flex; align-items: center; gap: 12px; }
    .row span { font-size: 14px; color: var(--primary-text-color); }
    .source { display: flex; align-items: center; gap: 10px; padding: 4px 0; }
    .source span { font-size: 13px; color: var(--primary-text-color); }
    ha-textfield { width: 100%; }
  `; }
}

declare global { interface HTMLElementTagNameMap { 'ha-ai-digest-editor': AIDigestEditor; } }
