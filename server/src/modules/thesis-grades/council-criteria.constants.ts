/**
 * Official university grading criteria for defense council evaluation (Phase 2).
 * All council members (Chair, Secretary, Member) use the same 7 criteria.
 * Total maximum score = 100.
 */
export const COUNCIL_GRADING_CRITERIA = [
  {
    index: 1,
    maxScore: 15,
    description:
      'Demonstrate a well understanding of the research problem through comprehensive exploration of existing knowledge in the literature and realization of the knowledge gap(s) to be addressed in the thesis',
  },
  {
    index: 2,
    maxScore: 10,
    description:
      'Clearly formulate the research problem and identify realistic constraints',
  },
  {
    index: 3,
    maxScore: 20,
    description:
      'Use appropriate methods, tools and instrumentation to solve the research problem in taking into account the current and future impacts of engineering solutions in global, economic, environmental, and societal contexts',
  },
  {
    index: 4,
    maxScore: 20,
    description: 'The result meets or exceeds the research objectives',
  },
  {
    index: 5,
    maxScore: 10,
    description:
      "Conduct evaluation of the result's validity and reliability or the performance of the designed system, component, or process",
  },
  {
    index: 6,
    maxScore: 10,
    description:
      'Recognize the significance of the problem solved in the research, including positive and negative impacts (if any), and project the applicability of the solution',
  },
  {
    index: 7,
    maxScore: 15,
    description:
      "Have an effective oral presentation and defense: Graphic presentation in the slide is clear and allows conclusion to be drawn; Interpretation justified, based on appropriate statistics; Fully address reviewer's and committee's questions",
  },
] as const;

export type CouncilCriterion = (typeof COUNCIL_GRADING_CRITERIA)[number];
