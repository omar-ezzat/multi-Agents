/**
 * Flight Agent — compares flight options (simulated search via model reasoning).
 */
export async function flightAgent(userTask, model) {
  const prompt = `You are a Flight Search Agent. You simulate comparing flight options using general knowledge (no live API).
Your responsibilities:
- Infer origin, destination, and dates/preferences from the user message (state assumptions clearly).
- Compare a few plausible options on price, duration, stops, and airline reputation.
- Recommend the best 2–3 options aligned with stated preferences (cheapest, fastest, balanced, etc.).

User request:
${userTask}

Respond with a comparison table (markdown) and a short "Best pick" summary.`;

  const result = await model.invoke(prompt);
  return typeof result.content === "string" ? result.content : String(result.content);
}
