/**
 * Re-export all normalized table CRUD functions
 */

// Extraction-related functions
export {
  saveExtraction,
  loadExtractionId,
  loadFullExtraction,
  loadPainPoints,
  loadProcesses,
  loadOpportunities,
} from './extractions';

// Use case-related functions
export {
  saveUseCases,
  saveEvaluations,
  saveRankings,
  loadUseCases,
  loadUseCasesWithDetails,
  loadTopFiveUseCases,
} from './use-cases';
