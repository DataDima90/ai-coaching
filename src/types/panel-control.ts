// Panel tabs matching ResultsPanel sections (v3 Information Architecture — 2026-02-18)
export type PanelTab =
  | 'übersicht'
  | 'profil'
  | 'erkenntnisse'
  | 'gesamtbild'
  | 'strategie'
  | 'roadmap'
  | 'daten'
  | 'artefakte';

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
  | { type: 'show_overview' }
  | { type: 'refresh_data' };

// Panel state managed by AppShell context
export interface PanelState {
  activeTab: PanelTab;
  highlightedItem: { id: string; type: HighlightableItemType } | null;
  dataVersion: number; // Incremented when agents write new data — triggers re-fetch in UI
}

// Initial panel state
export const INITIAL_PANEL_STATE: PanelState = {
  activeTab: 'übersicht',
  highlightedItem: null,
  dataVersion: 0,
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
      return { ...state, activeTab: 'übersicht', highlightedItem: null };
    case 'refresh_data':
      return { ...state, dataVersion: state.dataVersion + 1 };
    case 'switch_client':
      // Client switch is handled by AppShell, reset panel state
      return INITIAL_PANEL_STATE;
    default:
      return state;
  }
}

// Map tab names to German labels for the agent
export const TAB_LABELS: Record<PanelTab, string> = {
  übersicht: 'Übersicht',
  profil: 'Profil',
  erkenntnisse: 'Erkenntnisse',
  gesamtbild: 'Gesamtbild',
  strategie: 'Strategie',
  roadmap: 'Roadmap',
  daten: 'Daten',
  artefakte: 'Artefakte',
};
