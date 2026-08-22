import { LitElement, html, css, CSSResultGroup, TemplateResult, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { HomeAssistant, LovelaceCardEditor, fireEvent } from 'custom-card-helpers';
import { AIDigestCardConfig, Insight, DEFAULT_CONFIG } from './types';
import { computeInsights } from './insight-engine';

const CARD_NAME = 'ha-ai-digest-card';
const VERSION = '1.1.0';

console.info(
  `%c 🧠 AI-DIGEST-CARD %c v${VERSION} `,
  'color: #fff; background: #8b5cf6; font-weight: 700; border-radius: 4px 0 0 4px; padding: 2px 6px;',
  'color: #fff; background: #6b7280; font-weight: 700; border-radius: 0 4px 4px 0; padding: 2px 6px;',
);

@customElement(CARD_NAME)
export class AIDigestCard extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public config!: AIDigestCardConfig;

  @state() private _insights: Insight[] = [];
  @state() private _loading = true;
  @state() private _lastRefresh = 0;
  @state() private _monitoredCount = 0;

  private _interval: ReturnType<typeof setInterval> | null = null;

  public static async getConfigElement(): Promise<LovelaceCardEditor> {
    await import('./editor/ha-ai-digest-editor');
    return document.createElement('ha-ai-digest-editor') as LovelaceCardEditor;
  }

  public static getStubConfig(): AIDigestCardConfig {
    return { ...DEFAULT_CONFIG };
  }

  setConfig(config: AIDigestCardConfig): void {
    if (!config || config.show_error) throw new Error('Invalid configuration');
    this.config = { ...DEFAULT_CONFIG, ...config, type: CARD_NAME };
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._startRefresh();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this._interval) clearInterval(this._interval);
  }

  updated(changedProps: Map<string, unknown>): void {
    super.updated(changedProps);
    if (changedProps.has('config')) this._startRefresh();
    if (changedProps.has('hass') && this.hass) this._compute();
  }

  private _startRefresh(): void {
    if (this._interval) clearInterval(this._interval);
    const ms = (this.config?.refresh_minutes ?? 5) * 60 * 1000;
    this._interval = setInterval(() => this._compute(), ms);
  }

  private _compute(): void {
    if (!this.hass) return;
    const now = Date.now();
    const refreshMs = Math.max(60000, (this.config?.refresh_minutes ?? 5) * 60 * 1000);
    if (now - this._lastRefresh < refreshMs) return;
    this._lastRefresh = now;
    this._insights = computeInsights(this.hass.states as never, this.config);
    const excluded = new Set(this.config?.exclude_entities ?? []);
    this._monitoredCount = Object.keys(this.hass.states).filter((id) => !excluded.has(id)).length;
    this._loading = false;
  }

  private _refreshNow(): void {
    this._lastRefresh = 0;
    this._compute();
  }

  private _handleAction(insight: Insight): void {
    if (insight.entity_id) {
      fireEvent(this, 'hass-more-info', { entityId: insight.entity_id });
    }
  }

  getCardSize(): number { return 3; }
  getGridOptions() { return { min: 2, max: 6, default: 3 }; }

  protected render(): TemplateResult | typeof nothing {
    if (!this.config || !this.hass) return nothing;
    if (this._loading) {
      return html`<ha-card><div class="loading">Se încarcă...</div></ha-card>`;
    }

    const severity = this._getSeverity();

    return html`
      <ha-card>
        ${this.config.show_header !== false ? html`
          <div class="header severity-${severity}">
            <div class="header-icon">🧠</div>
            <div class="header-text">
              <div class="header-title">${this.config.title || 'AI Home Digest'}</div>
              <div class="header-subtitle">${this._insights.length} insight-uri</div>
            </div>
            <button class="refresh-btn" @click=${this._refreshNow}>↻</button>
          </div>
        ` : nothing}
        ${this.config.show_quick_stats !== false ? html`
          <div class="quick-stats">
            <span>⚡ ${this._insights.length} insight${this._insights.length === 1 ? '' : '-uri'}</span>
            <span>👁️ ${this._monitoredCount} entități monitorizate</span>
          </div>
        ` : nothing}
        <div class="content">
          ${this._insights.length === 0
            ? html`<div class="empty">Totul pare OK! 🎉</div>`
            : this._insights.map((i) => this._renderInsight(i))}
        </div>
        <div class="footer">
          <span>${new Date(this._lastRefresh).toLocaleTimeString('ro-RO')}</span>
        </div>
      </ha-card>
    `;
  }

  private _renderInsight(insight: Insight): TemplateResult {
    return html`
      <div class="insight" style="--color: ${insight.color}" @click=${() => this._handleAction(insight)}>
        <div class="insight-icon">${insight.icon}</div>
        <div class="insight-body">
          <div class="insight-cat">${insight.category}</div>
          <div class="insight-title">${insight.title}</div>
          <div class="insight-detail">${insight.detail}</div>
        </div>
      </div>
    `;
  }

  private _getSeverity(): string {
    if (this._insights.some((i) => i.priority <= 2)) return 'critical';
    if (this._insights.some((i) => i.priority <= 4)) return 'warning';
    return 'ok';
  }

  static get styles(): CSSResultGroup {
    return css`
      :host { display: block; }
      ha-card { border-radius: 16px; overflow: hidden; }
      .loading { padding: 32px; text-align: center; color: var(--secondary-text-color); }
      .header { display: flex; align-items: center; gap: 12px; padding: 18px 20px; border-bottom: 1px solid rgba(255,255,255,0.06); }
      .header-icon { font-size: 28px; }
      .header-text { flex: 1; }
      .header-title { font-size: 16px; font-weight: 600; color: var(--primary-text-color); }
      .header-subtitle { font-size: 12px; color: var(--secondary-text-color); }
      .header.severity-critical .header-icon { filter: hue-rotate(0deg); }
      .header.severity-warning .header-icon { filter: hue-rotate(30deg); }
      .refresh-btn { background: none; border: 1px solid rgba(255,255,255,0.15); color: var(--secondary-text-color); padding: 4px 10px; border-radius: 6px; cursor: pointer; font-size: 14px; }
      .refresh-btn:hover { background: rgba(255,255,255,0.08); }
      .quick-stats { display: flex; gap: 16px; padding: 10px 20px; border-bottom: 1px solid rgba(255,255,255,0.06); font-size: 12px; color: var(--secondary-text-color); }
      .content { padding: 8px 0; }
      .empty { padding: 32px; text-align: center; color: var(--secondary-text-color); }
      .insight { display: flex; gap: 12px; padding: 12px 16px; margin: 4px 12px; border-radius: 10px; background: rgba(255,255,255,0.03); border-left: 4px solid var(--color, #6b7280); cursor: pointer; transition: background 0.2s; }
      .insight:hover { background: rgba(255,255,255,0.07); }
      .insight-icon { font-size: 20px; flex-shrink: 0; margin-top: 2px; }
      .insight-body { flex: 1; min-width: 0; }
      .insight-cat { font-size: 10px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: var(--color, #6b7280); margin-bottom: 2px; }
      .insight-title { font-size: 14px; font-weight: 500; color: var(--primary-text-color); }
      .insight-detail { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .footer { display: flex; justify-content: flex-end; padding: 8px 16px; border-top: 1px solid rgba(255,255,255,0.06); font-size: 11px; color: var(--secondary-text-color); }
    `;
  }
}

declare global { interface HTMLElementTagNameMap { 'ha-ai-digest-card': AIDigestCard; } }
