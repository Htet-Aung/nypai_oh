import type { PublicSessionDTO } from "@/types/api";
import type {
  ActivePartyGameSummaryDTO,
  PartyEntryDTO,
  PartyRoundPhase,
} from "@/types/party-game";

export interface PartyPhaseStep {
  phase: PartyRoundPhase;
  stepNumber: number;
  shortLabel: string;
  hostCue: string;
  nextActionLabel: string | null;
}

export const PARTY_PHASE_FLOW: readonly PartyPhaseStep[] = [
  {
    phase: "prompting",
    stepNumber: 1,
    shortLabel: "Brief",
    hostCue: "Read the crisis on the big screen so everyone gets ready.",
    nextActionLabel: "Open Submissions",
  },
  {
    phase: "submitting",
    stepNumber: 2,
    shortLabel: "Write",
    hostCue: "Players type survival plans on /play/party before time runs out.",
    nextActionLabel: "Close & Judge with AI",
  },
  {
    phase: "judging",
    stepNumber: 3,
    shortLabel: "Judge",
    hostCue: "AI is evaluating every submitted plan for creativity & PG safety. Retry if it stalls.",
    nextActionLabel: "Retry AI Judging",
  },
  {
    phase: "reveal",
    stepNumber: 4,
    shortLabel: "Reveal",
    hostCue: "Spotlight entries one by one — phones stay spoiler-free until their turn.",
    nextActionLabel: "Open Voting",
  },
  {
    phase: "voting",
    stepNumber: 5,
    shortLabel: "Vote",
    hostCue: "Everyone in the room (including spectators) votes for their favorite plan.",
    nextActionLabel: "Reveal Winner",
  },
  {
    phase: "results",
    stepNumber: 6,
    shortLabel: "Winner",
    hostCue: "Celebrate the round champion & survival standings, or start the next round.",
    nextActionLabel: null,
  },
];

export const HUMAN_OR_AI_PHASE_FLOW: readonly PartyPhaseStep[] = [
  {
    phase: "prompting",
    stepNumber: 1,
    shortLabel: "Brief",
    hostCue: "Read the prompt aloud so everyone gets ready to bluff like a human.",
    nextActionLabel: "Open Submissions",
  },
  {
    phase: "submitting",
    stepNumber: 2,
    shortLabel: "Write",
    hostCue: "Players type witty 1-liners on /play/party. No raw answers show on TV yet.",
    nextActionLabel: "Close, Screen & Plant AI",
  },
  {
    phase: "judging",
    stepNumber: 3,
    shortLabel: "Screen",
    hostCue: "AI is screening answers for PG safety and secretly writing its impostor bluff.",
    nextActionLabel: "Retry Screening & Bluff",
  },
  {
    phase: "reveal",
    stepNumber: 4,
    shortLabel: "Safety",
    hostCue: "Check cards A-F privately here first, hide anything edgy, then approve for TV voting.",
    nextActionLabel: "Approve & Open Voting",
  },
  {
    phase: "voting",
    stepNumber: 5,
    shortLabel: "Vote",
    hostCue: "The crowd votes which anonymous card is the AI Impostor!",
    nextActionLabel: "Unmask the AI!",
  },
  {
    phase: "results",
    stepNumber: 6,
    shortLabel: "Unmask",
    hostCue: "Reveal the AI card, celebrate sharp detectives & top bluffers, or start the next round.",
    nextActionLabel: null,
  },
];

export function getPartyPhaseFlow(gameSlug: string): readonly PartyPhaseStep[] {
  if (gameSlug === "human_or_ai") {
    return HUMAN_OR_AI_PHASE_FLOW;
  }
  return PARTY_PHASE_FLOW;
}

export function getPartyPhaseStep(phase: PartyRoundPhase): PartyPhaseStep {
  return PARTY_PHASE_FLOW.find((s) => s.phase === phase) ?? PARTY_PHASE_FLOW[0];
}

export function getPartyPhaseStepForGame(
  gameSlug: string,
  phase: PartyRoundPhase
): PartyPhaseStep {
  const flow = getPartyPhaseFlow(gameSlug);
  return flow.find((s) => s.phase === phase) ?? flow[0];
}

export interface WaitingRoomPlayerDTO {
  id: string;
  playerCode: string;
  nickname: string;
}

export interface AdminPartyPayloadDTO {
  serverNow: number;
  session: PublicSessionDTO | null;
  sessions: PublicSessionDTO[];
  waitingCount: number;
  waitingPlayers: WaitingRoomPlayerDTO[];
  usedPromptIds: string[];
  activeGame: ActivePartyGameSummaryDTO | null;
  entries: PartyEntryDTO[];
}
