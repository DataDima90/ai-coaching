// Panel tabs matching ResultsPanel sections
export type PanelTab =
  | 'uebersicht'
  | 'erkenntnisse'
  | 'anwendungsfaelle'
  | 'loesungen'
  | 'roadmap'
  | 'artefakte'
  | 'quellen';

// Item types that can be highlighted
export type HighlightableItemType =
  | 'painpoint'
  | 'process'
  | 'opportunity'
  | 'usecase'
  | 'theme'
  | 'source';

// Panel control events that the agent can dispatch
export type PanelControlEvent =
  | { type: 'switch_client'; clientId: string; tab?: PanelTab }
  | { type: 'navigate_tab'; tab: PanelTab }
  | { type: 'highlight_item'; itemId: string; itemType: HighlightableItemType }
  | { type: 'clear_highlight' }
  | { type: 'show_overview' };

// Panel state managed by AppShell context
export interface PanelState {
  activeTab: PanelTab;
  highlightedItem: { id: string; type: HighlightableItemType } | null;
}

// Initial panel state
export const INITIAL_PANEL_STATE: PanelState = {
  activeTab: 'uebersicht',
  highlightedItem: null,
};

// Reducer for panel state
export function panelReducer(state: PanelState, event: PanelControlEvent): PanelState {
  switch (event.type) {
    case 'navigate_tab':
      return { ...state, activeTab: event.tab, highlightedItem: null };
    case 'highlight_item':
      return { ...state, highlightedItem: { id: event.itemId, type: event.itemType } };
    case 'clear_highlight':
      return { ...state, highlightedItem: null };
    case 'show_overview':
      return { ...state, activeTab: 'uebersicht', highlightedItem: null };
    case 'switch_client':
      // Client switch is handled by AppShell, reset panel state
      return INITIAL_PANEL_STATE;
    default:
      return state;
  }
}

// Map tab names to German labels for the agent
export const TAB_LABELS: Record<PanelTab, string> = {
  uebersicht: 'Uebersicht',
  erkenntnisse: 'Erkenntnisse',
  anwendungsfaelle: 'Use Cases / Anwendungsfaelle',
  loesungen: 'Loesungen',
  roadmap: 'Roadmap',
  artefakte: 'Artefakte',
  quellen: 'Quellen',
};
