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
    hostCue: "AI is evaluating every submitted plan. Retry if it stalls.",
    nextActionLabel: "Retry AI Judging",
  },
  {
    phase: "reveal",
    stepNumber: 4,
    shortLabel: "Reveal",
    hostCue: "Spotlight entries on the big screen for the crowd.",
    nextActionLabel: "Open Voting",
  },
  {
    phase: "voting",
    stepNumber: 5,
    shortLabel: "Vote",
    hostCue: "Players tap their favorite survival plan on their phones.",
    nextActionLabel: "Reveal Winner",
  },
  {
    phase: "results",
    stepNumber: 6,
    shortLabel: "Winner",
    hostCue: "Celebrate the round winner or launch the next round.",
    nextActionLabel: null,
  },
];

export function getPartyPhaseStep(phase: PartyRoundPhase): PartyPhaseStep {
  return PARTY_PHASE_FLOW.find((s) => s.phase === phase) ?? PARTY_PHASE_FLOW[0];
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
