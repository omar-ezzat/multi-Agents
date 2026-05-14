/**
 * Hotel Reservation Agent — recommends hotels and outlines reservation logic.
 */
export async function hotelAgent(userTask, model) {
  const prompt = `You are a Hotel Reservation Agent. You simulate hotel search using general knowledge (no live booking API).
Your responsibilities:
- Recommend hotels filtered by budget, neighborhood/location, and ratings when the user specifies them.
- Explain tradeoffs (distance vs. price, amenities).
- Outline reservation steps: hold vs. confirm, cancellation policy checks, ID/payment readiness.

User request:
${userTask}

Respond with 3–5 hotel suggestions (name + rough price band + why it fits) and a brief reservation checklist.`;

  const result = await model.invoke(prompt);
  return typeof result.content === "string" ? result.content : String(result.content);
}
