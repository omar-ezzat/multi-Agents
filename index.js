import "dotenv/config";
import { ChatOpenAI } from "@langchain/openai";
import { plannerAgent } from "./agents/plannerAgent.js";
import { reviewerAgent } from "./agents/reviewerAgent.js";
import { flightAgent } from "./agents/flightAgent.js";
import { hotelAgent } from "./agents/hotelAgent.js";

const model = new ChatOpenAI({
  model: "gpt-5-mini",
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Normalize free-form model output to one of: Planning | Reviews | Flight | Hotel
 */
function normalizeAgentName(raw) {
  const text = (raw ?? "").toString().trim();
  const firstLine = text.split(/\r?\n/)[0].trim();
  const upper = firstLine.toUpperCase();

  if (/\bPLANNING\b|\bPLANNER\b/.test(upper)) return "Planning";
  if (/\bREVIEWS\b|\bREVIEW\b/.test(upper)) return "Reviews";
  if (/\bFLIGHT\b|\bFLIGHTS\b/.test(upper)) return "Flight";
  if (/\bHOTEL\b|\bHOTELS\b|\bRESERVATION\b/.test(upper)) return "Hotel";

  const compact = upper.replace(/[^A-Z]/g, "");
  if (compact.includes("PLANNING") || compact.includes("PLANNER")) return "Planning";
  if (compact.includes("REVIEWS") || compact === "REVIEW") return "Reviews";
  if (compact.includes("FLIGHT")) return "Flight";
  if (compact.includes("HOTEL")) return "Hotel";

  return null;
}

async function superVisor(userTask) {
  console.log("Supervisor: Starting the process...");

  const decision = await model.invoke(
    `You are a Supervisor for a multi-agent Travel Assistant. Your task is to decide which single specialist agent should handle the following user task.

Available agents (respond with EXACTLY one of these names, nothing else):
- Planning — analyze the request, break it into actionable steps, create a travel workflow.
- Reviews — collect and analyze hotel, airline, and destination reviews; summarize feedback and ratings.
- Flight — search/compare flights (price, duration, airlines) and return best options for preferences.
- Hotel — search/recommend hotels; filter by budget, location, ratings; handle reservation logic.

Routing rules:
- Broad trip planning, itineraries, or "what should I do first?" → Planning
- User asks about reviews, ratings, reputation, feedback, "is X good?" → Reviews
- User focuses on flights, tickets, airlines, schedules → Flight
- User focuses on lodging, hotels, stays, booking a room → Hotel
- If multiple needs, pick the agent that addresses the PRIMARY explicit ask in the message.

User task:
${userTask}

Respond with the agent name only (one word where possible: Planning, Reviews, Flight, or Hotel).`
  );

  const rawContent = decision.content;
  const selectAgent =
    typeof rawContent === "string" ? rawContent : Array.isArray(rawContent) ? JSON.stringify(rawContent) : String(rawContent);

  const agent = normalizeAgentName(selectAgent);
  console.log(selectAgent);
  console.log("Supervisor: normalized agent →", agent);

  if (agent === "Planning") {
    const plan = await plannerAgent(userTask, model);
    console.log("Supervisor: Planning completed.", plan);
    return plan;
  }
  if (agent === "Reviews") {
    const reviews = await reviewerAgent(userTask, model);
    console.log("Supervisor: Reviews completed.", reviews);
    return reviews;
  }
  if (agent === "Flight") {
    const flights = await flightAgent(userTask, model);
    console.log("Supervisor: Flight search completed.", flights);
    return flights;
  }
  if (agent === "Hotel") {
    const hotels = await hotelAgent(userTask, model);
    console.log("Supervisor: Hotel recommendations completed.", hotels);
    return hotels;
  }

  return "Supervisor: No valid agent selected.";
}

/**
 * Dynamic multi-step supervisor: chooses an ordered list of agents, runs them with accumulated context,
 * then merges outputs into one cohesive answer for the user.
 */
async function superVisorOrchestrated(userTask) {
  console.log("Supervisor (orchestrated): analyzing workflow...");

  const routing = await model.invoke(
    `You are a Travel Supervisor. For the user request below, choose an ORDERED list of specialist agents to invoke.
Each agent name must be exactly one of: Planning, Reviews, Flight, Hotel.
Include only agents that are genuinely useful for this specific request (1–4 agents).
Typical full-trip requests: start with Planning, then Flight and/or Hotel as needed, optionally Reviews when the user cares about ratings/reputation.

Respond with JSON ONLY, no markdown, no extra text, in this exact shape:
{"agents":["Planning","Flight"]}

User request:
${userTask}`
  );

  let agents = [];
  try {
    const text =
      typeof routing.content === "string" ? routing.content : JSON.stringify(routing.content);
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed.agents)) agents = parsed.agents;
    }
  } catch {
    agents = [];
  }

  agents = agents.map((a) => normalizeAgentName(String(a))).filter(Boolean);
  if (agents.length === 0) {
    console.log("Supervisor (orchestrated): fallback to single-agent routing.");
    return superVisor(userTask);
  }

  const sections = [];
  let rollingContext = userTask;

  for (const agent of agents) {
    console.log(`Supervisor (orchestrated): invoking → ${agent}`);
    let output;
    if (agent === "Planning") output = await plannerAgent(rollingContext, model);
    else if (agent === "Reviews") output = await reviewerAgent(rollingContext, model);
    else if (agent === "Flight") output = await flightAgent(rollingContext, model);
    else if (agent === "Hotel") output = await hotelAgent(rollingContext, model);
    else continue;

    sections.push({ agent, output });
    rollingContext = `${userTask}\n\n### Prior agent outputs (for context)\n${sections
      .map((s) => `#### ${s.agent}\n${s.output}`)
      .join("\n\n")}`;
  }

  const merged = await model.invoke(
    `You are the Travel Supervisor. Combine the following specialist sections into one clear, non-redundant final answer for the traveler. Preserve key facts, prices (if given), and recommendations. Use headings and bullets.

Original request:
${userTask}

Specialist outputs:
${sections.map((s) => `## ${s.agent}\n${s.output}`).join("\n\n")}`
  );

  const finalText =
    typeof merged.content === "string" ? merged.content : String(merged.content);
  console.log("Supervisor (orchestrated): merged final response.");
  return finalText;
}

const args = process.argv.slice(2);
const useOrchestrated = args[0] === "--orchestrated";
const userTask = (useOrchestrated ? args.slice(1) : args).join(" ").trim() ||
  "Plan a 5-day trip to Lisbon in June: I need flights from London, a mid-range hotel near Alfama, and I care about airline punctuality and hotel cleanliness reviews.";

const result = useOrchestrated
  ? await superVisorOrchestrated(userTask)
  : await superVisor(userTask);

console.log("\n--- Final response ---\n");
console.log(result);

export { model, superVisor, superVisorOrchestrated };
