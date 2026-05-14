/**
 * Planning Agent — analyzes the travel request, breaks it into steps, outlines workflow.
 */
export async function plannerAgent(userTask, model) {
  const prompt = `You are a Travel Planning Agent. Your responsibilities:
- Analyze the user's travel request in detail.
- Break the goal into clear, actionable steps (itinerary planning, bookings, documents, budget).
- Describe a sensible travel workflow (order of tasks and dependencies).
- Note any missing information the user should provide later.

User request:
${userTask}

Respond with a structured, concise plan (use short headings and bullet points).`;

  const result = await model.invoke(prompt);
  return typeof result.content === "string" ? result.content : String(result.content);
}
