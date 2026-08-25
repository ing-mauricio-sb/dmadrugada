import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { buildSystemPrompt } from "../lib/voice/prompt.es-PE";
import { toolDefinitions } from "../lib/voice/schemas";

/**
 * Pushes the versioned agent configuration to ElevenLabs.
 *
 *   npm run voice:tools          → print tool JSON + prompt, touch nothing
 *   npm run voice:agent          → create the agent (prints the id) or PATCH
 *                                  the one in ELEVENLABS_AGENT_ID
 *   npm run voice:agent -- --dev → same, but caps calls at 3 min to protect
 *                                  the free-plan minute budget while testing
 *
 * Tool names are CONTRACTS: if the name registered here and the handler name
 * in lib/voice/schemas.ts ever diverge, the tool fails silently mid-call.
 * That is why this script derives everything from schemas.ts and why editing
 * tools by hand in the dashboard is forbidden. Scope note: this is the
 * minimal contractual sync — the full multi-tenant onboarding automation is
 * phase 6, deliberately not built yet.
 */

const API = "https://api.elevenlabs.io";

// ---------------------------------------------------------------------------
// Env: load .env.local / .env without adding a dotenv dependency.
// ---------------------------------------------------------------------------
function loadEnv(): void {
  for (const file of [".env.local", ".env"]) {
    const path = join(process.cwd(), file);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (!match) continue;
      const [, key, raw] = match;
      if (process.env[key] !== undefined) continue;
      process.env[key] = raw.replace(/^["']|["']$/g, "");
    }
  }
}

// Doc 04 §4.1 — measured voice settings, not vibes. Style stays 0 (adds
// latency) and speaker boost stays off; both are dashboard-only knobs here.
const VOICE_CONFIG = {
  model_id: "eleven_flash_v2_5",
  stability: 0.4,
  similarity_boost: 0.75,
  speed: 1.05,
  optimize_streaming_latency: 3,
};

// The ASR lever nobody uses: at 2 AM with street noise, boosting the local
// vocabulary matters more than any TTS setting.
const ASR_KEYWORDS = [
  "chaufa",
  "aeropuerto",
  "salchipapa",
  "mollejitas",
  "acevichada",
  "broaster",
  "maracuyá",
  "Pimentel",
  "José Leonardo Ortiz",
  "Santa Victoria",
  "Yape",
  "Plin",
];

/** Placeholders so the agent validates the prompt's dynamic variables. */
const DYNAMIC_VARIABLE_PLACEHOLDERS: Record<string, string> = {
  hora_lima: "23:00",
  estado_local: "abierto",
  detalle_horario: "Cierra en 5 h.",
  pagina_actual: "la carta",
  items_carrito: "nada todavía",
  subtotal_hablado: "cero soles",
  contexto_extra: "",
  primer_mensaje: "¿Qué se te antoja?",
};

type Json = Record<string, unknown>;

async function api(
  apiKey: string,
  method: "GET" | "POST" | "PATCH",
  path: string,
  body?: Json,
): Promise<Json> {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      "xi-api-key": apiKey,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${path} → ${response.status}\n${text}`);
  }
  return text ? (JSON.parse(text) as Json) : {};
}

/** Create-or-update each client tool by NAME; returns their ids. */
async function syncTools(apiKey: string): Promise<string[]> {
  const listing = (await api(apiKey, "GET", "/v1/convai/tools")) as {
    tools?: Array<{ id: string; tool_config?: { name?: string } }>;
  };
  const existing = new Map(
    (listing.tools ?? [])
      .filter((t) => t.tool_config?.name)
      .map((t) => [t.tool_config!.name as string, t.id]),
  );

  const ids: string[] = [];
  for (const def of toolDefinitions()) {
    const toolConfig = {
      type: "client",
      name: def.name,
      description: def.description,
      parameters: def.parameters,
      // Client tools resolve locally in <20 ms; the agent always waits for
      // the result so it narrates what HAPPENED, never what it will do.
      expects_response: true,
      response_timeout_secs: 5,
    };

    const foundId = existing.get(def.name);
    if (foundId) {
      await api(apiKey, "PATCH", `/v1/convai/tools/${foundId}`, {
        tool_config: toolConfig,
      });
      console.log(`  tool ~ ${def.name} (${foundId})`);
      ids.push(foundId);
    } else {
      const created = (await api(apiKey, "POST", "/v1/convai/tools", {
        tool_config: toolConfig,
      })) as { id?: string };
      if (!created.id) throw new Error(`No id returned for tool ${def.name}`);
      console.log(`  tool + ${def.name} (${created.id})`);
      ids.push(created.id);
    }
  }
  return ids;
}

function agentPayload(toolIds: string[], dev: boolean): Json {
  return {
    name: "D'Madrugada — asistente de voz",
    conversation_config: {
      agent: {
        language: "es",
        // The greeting is computed per session by /api/voice/session and
        // travels as a dynamic variable — zero latency, zero tokens.
        first_message: "{{primer_mensaje}}",
        dynamic_variables: {
          dynamic_variable_placeholders: DYNAMIC_VARIABLE_PLACEHOLDERS,
        },
        prompt: {
          prompt: buildSystemPrompt(),
          // Fast + reliable tool calling beats prose quality here. Upgrade
          // the model only if tool selection degrades, never for style.
          llm: "gemini-2.0-flash-001",
          temperature: 0.3,
          max_tokens: 110,
          tool_ids: toolIds,
        },
      },
      tts: {
        ...VOICE_CONFIG,
        ...(process.env.ELEVENLABS_VOICE_ID
          ? { voice_id: process.env.ELEVENLABS_VOICE_ID }
          : {}),
      },
      turn: {
        // 9 s, not 7: people read the menu while thinking. A shorter timeout
        // makes the agent nag and sound anxious.
        turn_timeout: 9,
        silence_end_call_timeout: 30,
      },
      asr: { keywords: ASR_KEYWORDS },
      conversation: {
        max_duration_seconds: dev ? 180 : 600,
        client_events: ["audio", "interruption", "user_transcript", "agent_response"],
      },
    },
  };
}

async function main(): Promise<void> {
  loadEnv();
  const args = process.argv.slice(2);

  if (args.includes("--print")) {
    console.log("=== TOOL DEFINITIONS (source of truth: lib/voice/schemas.ts) ===\n");
    console.log(JSON.stringify(toolDefinitions(), null, 2));
    console.log("\n=== SYSTEM PROMPT (lib/voice/prompt.es-PE.ts) ===\n");
    console.log(buildSystemPrompt());
    return;
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    console.error(
      "Falta ELEVENLABS_API_KEY. Cópiala de perfil → API keys en el dashboard " +
        "de ElevenLabs a tu .env.local (ver .env.example).",
    );
    process.exit(1);
  }

  const dev = args.includes("--dev");
  const agentId = process.env.ELEVENLABS_AGENT_ID;

  console.log("Sincronizando client tools…");
  const toolIds = await syncTools(apiKey);

  const payload = agentPayload(toolIds, dev);

  if (agentId) {
    console.log(`Actualizando agente ${agentId}…`);
    await api(apiKey, "PATCH", `/v1/convai/agents/${agentId}`, payload);
    console.log("Agente actualizado.");
  } else {
    console.log("Creando agente…");
    const created = (await api(apiKey, "POST", "/v1/convai/agents/create", payload)) as {
      agent_id?: string;
    };
    console.log(`\nAgente creado: ${created.agent_id}`);
    console.log("→ Copia esto a tu .env.local:");
    console.log(`   ELEVENLABS_AGENT_ID=${created.agent_id}`);
  }

  if (dev) console.log("Modo --dev: llamadas limitadas a 3 minutos.");
  if (!process.env.ELEVENLABS_VOICE_ID) {
    console.log(
      "\n⚠ Sin ELEVENLABS_VOICE_ID: el agente usa la voz por defecto. Elige una " +
        "voz es-PE/LatAm en el dashboard, PRUÉBALA con nombres de platos reales, " +
        "y ponla en .env.local + vuelve a correr voice:agent.",
    );
  }
  console.log(
    "\nRecordatorios del checklist:\n" +
      "  · post_call_audio debe quedar DESACTIVADO (no se graba audio — Ley 29733).\n" +
      "  · Configura un límite de gasto en el dashboard de ElevenLabs.",
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
