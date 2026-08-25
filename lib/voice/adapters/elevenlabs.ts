"use client";

import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { createElement, useCallback, useMemo, type ReactNode } from "react";

import { invoke } from "../bridge";
import { TOOL_NAMES, type ToolName } from "../schemas";

/**
 * The ONLY file that imports @elevenlabs/*. Everything above this line of the
 * stack (provider, handlers, bridge, prompt) is provider-neutral: migrating to
 * Vapi or OpenAI Realtime means writing a sibling adapter with this same
 * surface and touching nothing else.
 *
 * SDK v1.12 requires its own <ConversationProvider> above any component that
 * calls useConversation — VoiceSessionProvider wraps exactly that and nothing
 * else, so the requirement never leaks outside this file.
 */

export type VoiceStatus = "idle" | "connecting" | "listening" | "speaking";

export type TranscriptEntry = {
  source: "user" | "agent";
  text: string;
};

export type StartConfig = {
  signedUrl: string;
  dynamicVariables: Record<string, string>;
};

export type VoiceSession = {
  status: VoiceStatus;
  start: (cfg: StartConfig) => void;
  stop: () => void;
  sendContextualUpdate: (text: string) => void;
};

export function VoiceSessionProvider({ children }: { children: ReactNode }) {
  return createElement(ConversationProvider, null, children);
}

/**
 * Stable wrappers, one per tool, created once per mount. The SDK holds these
 * forever; they close over nothing React — `invoke` looks the fresh handler
 * up at call time. Results go back as a JSON string (ClientToolResult allows
 * string): models read structured strings reliably.
 */
function buildClientTools() {
  const tools: Record<string, (params: Record<string, unknown>) => Promise<string>> =
    {};
  for (const name of TOOL_NAMES) {
    tools[name] = async (params) => JSON.stringify(await invoke(name as ToolName, params));
  }
  return tools;
}

export function useElevenLabsSession(callbacks: {
  onTranscript?: (entry: TranscriptEntry) => void;
  onDisconnect?: () => void;
  onError?: (message: string) => void;
}): VoiceSession {
  const clientTools = useMemo(() => buildClientTools(), []);

  const conversation = useConversation({
    clientTools,
    onMessage: ({ message, source }) => {
      callbacks.onTranscript?.({
        source: source === "user" ? "user" : "agent",
        text: message,
      });
    },
    onDisconnect: () => callbacks.onDisconnect?.(),
    onError: (message: string) => callbacks.onError?.(message),
  });

  const start = useCallback(
    (cfg: StartConfig) => {
      conversation.startSession({
        signedUrl: cfg.signedUrl,
        // WebSocket, not WebRTC: it is the transport the signed-URL flow uses.
        connectionType: "websocket",
        dynamicVariables: cfg.dynamicVariables,
      });
    },
    [conversation],
  );

  const stop = useCallback(() => {
    conversation.endSession();
  }, [conversation]);

  const sendContextualUpdate = useCallback(
    (text: string) => {
      conversation.sendContextualUpdate(text);
    },
    [conversation],
  );

  const status: VoiceStatus =
    conversation.status === "connected"
      ? conversation.isSpeaking
        ? "speaking"
        : "listening"
      : conversation.status === "connecting"
        ? "connecting"
        : "idle";

  return { status, start, stop, sendContextualUpdate };
}
