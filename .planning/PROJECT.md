# AI Use Case Generator

## What This Is

Ein selbst-orchestrierendes Multi-Agenten-System für Beratungsprojekte. Nutzer kopieren Interview-Transkripte hinein, und autonome Agenten extrahieren daraus hochwertige AI/GenAI Use Cases für das Kundenunternehmen — inklusive Bewertung, Ranking und Lösungsideen.

## Core Value

**Aus Interviews werden in Minuten AI Use Cases, die sonst 2 Stunden Handarbeit kosten — bei gleicher oder besserer Qualität.**

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Nutzer kann Interview-Transkripte per Copy-Paste eingeben
- [ ] Agenten extrahieren Key Insights aus Transkripten (Pain Points, Prozesse, Chancen)
- [ ] Agenten leiten AI/GenAI Use Cases aus den Insights ab
- [ ] Use Cases werden bewertet (Machbarkeit, Business Impact, Offene Fragen, etc.)
- [ ] System rankt Use Cases und identifiziert Top 5
- [ ] Für Top 5 Use Cases werden Lösungsideen entwickelt
- [ ] Ergebnisse werden in einem Dashboard visualisiert
- [ ] Agenten orchestrieren sich selbst (kein starres Skript)
- [ ] System verarbeitet 1-5 Transkripte pro Projekt
- [ ] Verarbeitung läuft vollautomatisch ohne Nutzereingriff

### Out of Scope

- Datei-Upload (v1 nur Copy-Paste) — Einfachheit für MVP
- Nutzer-Feedback während Verarbeitung — Fokus auf Vollautomatik
- Mobile App — Web-first
- Multi-User / Team-Features — Einzelnutzer für v1

## Context

**Beratungskontext:**
Das System wird in Beratungsprojekten eingesetzt. Berater führen Interviews mit Kunden/Stakeholdern, um deren Pain Points, Prozesse und Chancen zu verstehen. Daraus sollen konkrete Vorschläge entstehen, wo und wie Generative KI im Kundenunternehmen eingesetzt werden könnte.

**Bestehender Workflow:**
Es existiert bereits ein automatisierter Workflow für diese Aufgabe, der jedoch zu langsam ist. Das neue System soll die Arbeit an autonome Agenten delegieren, die parallel und selbstständig arbeiten.

**Use Case Definition:**
AI Use Cases = Konkrete Anwendungsfälle für Künstliche Intelligenz, insbesondere Generative KI, im Unternehmenskontext. Nicht generische Use Cases, sondern spezifische AI-Implementierungsvorschläge.

**Bewertungskriterien für Use Cases:**
- Machbarkeit (technisch, organisatorisch)
- Business Impact
- Offene Fragen / Risiken
- (Weitere Kriterien durch Research zu definieren)

## Constraints

- **Tech Stack**: Claude/Anthropic API als LLM-Basis
- **Deployment**: Noch offen (lokal oder Cloud)
- **Input-Format**: Text via Copy-Paste (kein Datei-Upload in v1)
- **Output-Format**: Web-Dashboard mit visualisierten Ergebnissen

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Selbst-orchestrierende Agenten | Flexibilität statt starrem Workflow, bessere Anpassung an unterschiedliche Interviews | — Pending |
| Vollautomatisch ohne Zwischenfeedback | Geschwindigkeit ist Hauptziel, Nutzer will Ergebnis, nicht Prozess steuern | — Pending |
| Claude/Anthropic als Basis | Präferenz des Nutzers | — Pending |
| Dashboard statt Dokument-Export | Visuelle Aufbereitung für schnelle Erfassung der Ergebnisse | — Pending |

---
*Last updated: 2025-02-09 after initialization*
